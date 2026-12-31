import { NextResponse } from "next/server";
import { getSourceManifest } from "@/lib/source-zip";

/* ============================================================
 * GET /api/download-source/manifest — مانیفست بستهٔ سورس (v86 / DL-2)
 * ============================================================
 * فقط متادیتا (نام، حجم، sha256، تعداد قطعه) — خود فایل در
 * مسیرهای chunk/[file] با احراز دسترسی سرو می‌شود.
 * مانیفست عمداً بدون احراز است تا دانلودر بتواند وضعیت را
 * پیش از واردکردن کلید ببیند (نشت اطلاعاتی ندارد).
 * ============================================================ */

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  try {
    // محافظت production — مثل بقیهٔ مسیرهای دانلود سورس
    if (process.env.NODE_ENV === "production" && process.env.ENABLE_SOURCE_DOWNLOAD !== "1") {
      return NextResponse.json(
        { available: false, error: "این قابلیت در محیط production غیرفعال است" },
        { status: 404 }
      );
    }
    const manifest = await getSourceManifest();
    const status = manifest.expired ? 410 : manifest.available ? 200 : 404;
    return NextResponse.json(manifest, {
      status,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Manifest error:", error);
    return NextResponse.json(
      { available: false, error: "خطا در خواندن مانیفست بسته" },
      { status: 500 }
    );
  }
}
