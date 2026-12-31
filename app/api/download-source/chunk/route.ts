import { NextRequest, NextResponse } from "next/server";
import { createReadStream } from "fs";
import { Readable } from "stream";
import { SOURCE_CHUNK_SIZE, findSourceZip, isSourceAuthorized, isSourceExpired } from "@/lib/source-zip";

/* ============================================================
 * GET /api/download-source/chunk?index=N — قطعهٔ ۲MB (v86 / DL-2)
 * ============================================================
 *  • قطعهٔ N (صفر-مبنا): بایت‌های [N*2MB, min((N+1)*2MB, size))
 *  • احراز: Bearer سوپرادمین یا ?key= مالک (۴۰۳ در غیر این صورت)
 *  • انقضا: ۴۱۰ وقتی SOURCE_DOWNLOAD_EXPIRED=1
 *  • Content-Length دقیقاً برابر طول قطعه — دانلودر سالم/ناقص را
 *    خودش صحت‌سنجی می‌کند و قطعهٔ ناقص هرگز ذخیره نمی‌شود.
 *  • index خارج از بازه → 416 با Content-Range کلی.
 * ============================================================ */

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  try {
    if (process.env.NODE_ENV === "production" && process.env.ENABLE_SOURCE_DOWNLOAD !== "1") {
      return NextResponse.json(
        { available: false, error: "این قابلیت در محیط production غیرفعال است" },
        { status: 404 }
      );
    }

    if (isSourceExpired()) {
      return NextResponse.json(
        { success: false, error: "دانلود سورس منقضی شده است", expired: true },
        { status: 410 }
      );
    }

    if (!isSourceAuthorized(req)) {
      return NextResponse.json(
        { success: false, error: "دسترسی مجاز نیست — کلید مالک یا ورود سوپرادمین لازم است" },
        { status: 403 }
      );
    }

    const indexStr = req.nextUrl.searchParams.get("index");
    const index = Number(indexStr);
    if (indexStr === null || !Number.isInteger(index) || index < 0) {
      return NextResponse.json(
        { success: false, error: "پارامتر index باید عدد صحیح نامنفی باشد" },
        { status: 400 }
      );
    }

    const info = await findSourceZip();
    if (!info) {
      return NextResponse.json(
        { success: false, error: "بستهٔ سورس روی سرور یافت نشد" },
        { status: 404 }
      );
    }

    const chunkCount = Math.max(1, Math.ceil(info.size / SOURCE_CHUNK_SIZE));
    if (index >= chunkCount) {
      return new NextResponse(null, {
        status: 416,
        headers: { "Content-Range": `bytes */${info.size}` },
      });
    }

    const start = index * SOURCE_CHUNK_SIZE;
    const end = Math.min(start + SOURCE_CHUNK_SIZE, info.size) - 1;
    const length = end - start + 1;

    const stream = createReadStream(info.filePath, { start, end });
    return new NextResponse(Readable.toWeb(stream) as unknown as ReadableStream, {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Length": String(length),
        "Content-Range": `bytes ${start}-${end}/${info.size}`,
        "Cache-Control": "no-store",
        "X-Source-Chunk": `${index}/${chunkCount}`,
      },
    });
  } catch (error) {
    console.error("Chunk error:", error);
    return NextResponse.json(
      { success: false, error: "خطا در سرو قطعهٔ دانلود" },
      { status: 500 }
    );
  }
}
