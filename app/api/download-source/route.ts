import { NextRequest, NextResponse } from "next/server";
import { readFile } from "fs/promises";
import { getSourceManifest, findSourceZip, isSourceAuthorized } from "@/lib/source-zip";

/* ============================================================
 * GET /api/download-source — نقاط اتصال دانلود سورس (v86)
 * ============================================================
 *  • ?meta=1 → مانیفست JSON (حجم/sha256/تعداد قطعه) — مثل مسیر
 *    manifest؛ دانلودر قدیمی برای سازگاری از این مسیر می‌خواند.
 *  • بدون پارامتر → دانلود کامل بسته (فقط سوپرادمین).
 *  • یافتن بسته با lib/source-zip (rentalos-v* / rental-v* /
 *    rental-source-latest / hooshhesab-*) — قبلاً فقط hooshhesab-*
 *    جستجو می‌شد و ۴۰۴ می‌داد.
 * ============================================================ */

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  try {
    // ─── PRODUCTION GUARD: در محیط production این اندپوینت به‌کلی غیرفعال است ───
    // سورس‌کد محصول تجاری است — فقط برای dev/testing در دسترس است.
    if (process.env.NODE_ENV === "production" && process.env.ENABLE_SOURCE_DOWNLOAD !== "1") {
      return NextResponse.json(
        { success: false, error: "این قابلیت در محیط production غیرفعال است" },
        { status: 404 }
      );
    }

    // ─── ?meta=1 → مانیفست (بدون احراز؛ فقط متادیتا) ───
    if (req.nextUrl.searchParams.get("meta") === "1") {
      const manifest = await getSourceManifest();
      const status = manifest.expired ? 410 : manifest.available ? 200 : 404;
      return NextResponse.json(manifest, {
        status,
        headers: { "Cache-Control": "no-store" },
      });
    }

    // ─── SECURITY: سوپرادمین (Bearer) یا کلید مالک (?key= / X-Owner-Key) ───
    // FIX(v87): قبلاً فقط Bearer پذیرفته می‌شد و «دانلود عادی» با کلید مالک
    // ۴۰۳ می‌گرفت؛ حالا همان منطق مشترک مسیرهای قطعه/فایل اعمال می‌شود.
    if (!isSourceAuthorized(req)) {
      return NextResponse.json(
        { success: false, error: "دسترسی مجاز نیست — با حساب سوپرادمین یا کلید مالک وارد شوید" },
        { status: 403 }
      );
    }

    const info = await findSourceZip();
    if (!info) {
      return NextResponse.json(
        { success: false, error: "فایل ZIP یافت نشد. لطفاً دوباره تلاش کنید." },
        { status: 404 }
      );
    }

    const fileBuffer = await readFile(info.filePath);
    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${info.fileName}"`,
        "Content-Length": fileBuffer.byteLength.toString(),
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    });
  } catch (error) {
    console.error("Download error:", error);
    return NextResponse.json(
      { success: false, error: "خطا در دانلود فایل" },
      { status: 500 }
    );
  }
}
