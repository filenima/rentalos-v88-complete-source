import { NextRequest, NextResponse } from "next/server";
import { stat } from "fs/promises";
import { createReadStream } from "fs";
import { Readable } from "stream";
import path from "path";
import { isSourceAuthorized, isSourceExpired } from "@/lib/source-zip";

/* ============================================================
 * GET /api/download-source/[file] — دانلود مستقیم بستهٔ نسخه‌دار (v82 / DL-2)
 * ============================================================
 *  • نمونه: /api/download-source/rentalos-v82-complete-source.zip
 *            /api/download-source/rental-source-latest.zip
 *  • فقط نام‌های مجاز (whitelist): rentalos-v*-complete-source.zip،
 *    rental-v*-complete-source.zip، rental-source-latest.zip — بدون هیچ
 *    مسیر/پیمایش پوشه (path traversal مسدود است).
 *  • جستجو در download/ و سپس upload/
 *  • پشتیبانی کامل Range (Accept-Ranges: bytes + 206 Partial Content)
 *    → دانلود منیجرها (IDM/aria2) و مرورگرها می‌توانند بعد از قطعی
 *    اینترنت از «همان بایت» ادامه دهند.
 *  • ETag قوی (sha256 از کش مانیفست اگر موجود بود، وگرنه size-mtime)
 *    + Content-Length دقیق + Cache-Control بلند برای نسخه‌های تثبیت‌شده.
 *  • HEAD برای pre-flight دانلودرها (بررسی حجم/قابلیت ادامه).
 *  • احراز/انقضا: مثل مسیر اصلی (سوپرادمین یا کلید مالک ?key=)
 * ============================================================ */

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** نام‌های مجاز — whitelist سخت‌گیرانه */
const ALLOWED_NAME = /^(rental-source-latest|rentalos-v\d+-complete-source|rental-v\d+-complete-source)\.zip$/i;

async function fileExists(p: string): Promise<boolean> {
  try {
    const st = await stat(p);
    return st.isFile();
  } catch {
    return false;
  }
}

/** ETag قوی در صورت وجود sha256 کش‌شده (سازگار با اسکریپت بسته‌بندی) */
async function etagFor(file: string, st: { size: number; mtimeMs: number }): Promise<string> {
  try {
    const { readFile } = await import("fs/promises");
    const raw = JSON.parse(
      (await readFile(path.join(process.cwd(), "download", ".source-sha256"), "utf8")).trim()
    ) as { file?: string; size?: number; sha256?: string };
    if (
      raw?.sha256 &&
      /^[a-f0-9]{64}$/.test(raw.sha256) &&
      raw.file === path.basename(file) &&
      raw.size === st.size
    ) {
      return `"${raw.sha256}"`;
    }
  } catch {
    /* کش نبود — etag ضعیف */
  }
  return `W/"${st.size}-${Math.floor(st.mtimeMs)}"`;
}

function parseRange(range: string | null, total: number): { start: number; end: number } | "invalid" | null {
  if (!range) return null;
  const m = range.match(/^bytes=(\d*)-(\d*)$/);
  if (!m) return "invalid";
  const start = m[1] ? Number(m[1]) : 0;
  const end = m[2] !== "" ? Math.min(Number(m[2]), total - 1) : total - 1;
  if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= total) return "invalid";
  return { start, end };
}

async function serve(req: NextRequest, name: string, method: "GET" | "HEAD"): Promise<NextResponse> {
  // محافظت production
  if (process.env.NODE_ENV === "production" && process.env.ENABLE_SOURCE_DOWNLOAD !== "1") {
    return NextResponse.json(
      { available: false, error: "این قابلیت در محیط production غیرفعال است" },
      { status: 404 }
    );
  }

  if (!ALLOWED_NAME.test(name) || name.includes("/") || name.includes("\\") || name.includes("..")) {
    return NextResponse.json(
      { success: false, error: "نام فایل مجاز نیست — فقط بسته‌های رسمی سورس سرو می‌شوند" },
      { status: 400 }
    );
  }

  const candidates = [
    path.join(process.cwd(), "download", name),
    path.join(process.cwd(), "upload", name),
  ];
  let file: string | null = null;
  for (const c of candidates) {
    if (await fileExists(c)) {
      file = c;
      break;
    }
  }
  if (!file) {
    return NextResponse.json(
      { success: false, error: "فایل یافت نشد — نام بسته را بررسی کنید (مثلاً rentalos-v82-complete-source.zip)" },
      { status: 404 }
    );
  }

  if (await isSourceExpired()) {
    return NextResponse.json(
      { success: false, error: "دانلود سورس منقضی شده است", expired: true },
      { status: 410 }
    );
  }

  if (!(await isSourceAuthorized(req))) {
    return NextResponse.json(
      { success: false, error: "دسترسی مجاز نیست — با کلید یا حساب کاربری وارد شوید" },
      { status: 403 }
    );
  }

  const st = await stat(file);
  const total = st.size;
  const etag = await etagFor(file, st);
  const versioned = /-v\d+-/.test(name);
  const baseHeaders: Record<string, string> = {
    "Content-Type": "application/zip",
    "Accept-Ranges": "bytes",
    ETag: etag,
    // نسخه‌دار: محتوا هرگز عوض نمی‌شود → کش بلند؛ latest ممکن است عوض شود → کوتاه
    "Cache-Control": versioned
      ? "private, max-age=86400, immutable"
      : "private, max-age=300",
    "Content-Disposition": `attachment; filename="${name}"`,
    "X-Content-Type-Options": "nosniff",
  };

  // If-None-Match → 304 (کاهش ترافیک تکراری)
  const inm = req.headers.get("if-none-match");
  if (inm && inm === etag) {
    return new NextResponse(null, { status: 304, headers: baseHeaders });
  }

  const range = parseRange(req.headers.get("range"), total);
  if (range === "invalid") {
    return new NextResponse(null, {
      status: 416,
      headers: { ...baseHeaders, "Content-Range": `bytes */${total}` },
    });
  }

  if (range) {
    const { start, end } = range;
    const headers: Record<string, string> = {
      ...baseHeaders,
      "Content-Length": String(end - start + 1),
      "Content-Range": `bytes ${start}-${end}/${total}`,
    };
    if (method === "HEAD") {
      return new NextResponse(null, { status: 206, headers });
    }
    const stream = createReadStream(file, { start, end });
    return new NextResponse(Readable.toWeb(stream) as unknown as ReadableStream, {
      status: 206,
      headers,
    });
  }

  const headers: Record<string, string> = {
    ...baseHeaders,
    "Content-Length": String(total),
  };
  if (method === "HEAD") {
    return new NextResponse(null, { status: 200, headers });
  }
  const stream = createReadStream(file);
  return new NextResponse(Readable.toWeb(stream) as unknown as ReadableStream, {
    status: 200,
    headers,
  });
}

interface RouteContext {
  params: Promise<{ file: string }>;
}

export async function GET(req: NextRequest, ctx: RouteContext): Promise<NextResponse> {
  try {
    const { file } = await ctx.params;
    return await serve(req, decodeURIComponent(file), "GET");
  } catch (error) {
    console.error("Download [file] error:", error);
    return NextResponse.json({ success: false, error: "خطا در دانلود فایل" }, { status: 500 });
  }
}

export async function HEAD(req: NextRequest, ctx: RouteContext): Promise<NextResponse> {
  try {
    const { file } = await ctx.params;
    return await serve(req, decodeURIComponent(file), "HEAD");
  } catch (error) {
    console.error("Download [file] HEAD error:", error);
    return new NextResponse(null, { status: 500 });
  }
}
