import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/lib/platform-middleware";
import { getHeroMedia, saveHeroMedia, type HeroMediaConfig } from "@/lib/system-settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/platform/hero-media — پیکربندی فعلی پس‌زمینهٔ هیرو (سوپرادمین)
 */
export async function GET(req: NextRequest) {
  const auth = await requireSuperAdmin(req);
  if ("error" in auth) return auth.error;
  try {
    const cfg = await getHeroMedia();
    return NextResponse.json({ success: true, data: cfg });
  } catch (e) {
    console.error("[hero-media] GET error:", e);
    return NextResponse.json({ success: false, error: "خطای خواندن تنظیمات هیرو" }, { status: 500 });
  }
}

/**
 * POST /api/platform/hero-media — ذخیرهٔ پیکربندی هیرو (سوپرادمین)
 * body: { mode, items: [{url, posterUrl?, alt?}], overlayOpacity,
 *         intervalSec, transitionSec, muted, loop }
 */
export async function POST(req: NextRequest) {
  const auth = await requireSuperAdmin(req);
  if ("error" in auth) return auth.error;
  try {
    const body = (await req.json().catch(() => ({}))) as Partial<HeroMediaConfig>;
    const clean = await saveHeroMedia(body);
    // FIX(v80): بازتولید فوری لندینگ تا تغییر پس‌زمینه بدون انتظار برای ISR دیده شود
    try { revalidatePath("/"); revalidatePath("/en"); } catch { /* non-build context */ }
    return NextResponse.json({ success: true, data: clean });
  } catch (e) {
    console.error("[hero-media] POST error:", e);
    return NextResponse.json({ success: false, error: "خطای ذخیرهٔ تنظیمات هیرو" }, { status: 500 });
  }
}
