import {
  getSitemap,
  SITEMAP_INDEX_CACHE_CONTROL,
} from "@/lib/sitemap-xml";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// ============================================================
// app/sitemap.xml/route.ts — /sitemap.xml = «ایندکس» نقشهٔ سایت (SEO-SITEMAP)
// ============================================================
// FIX(GSC «Couldn't fetch»): قبلاً app/sitemap.ts نسخهٔ واحدِ ۷۴۱KB را در
// «هر درخواست» می‌ساخت (≈۷ ثانیه روی سرور کم‌رمی که مکرر OOM-ری‌استارت
// می‌شود) → گوگل به تایم‌اوت/اتصالِ قطع‌شده می‌خورد.
// حالا: این مسیر فقط یک sitemap index سبک (~۱KB) سرو می‌کند که به
// /sitemaps/{static,cities,blog,other}.xml اشاره می‌کند؛ همه از کش
// سه‌لایهٔ lib/sitemap-xml.ts (حافظه + دیسک .next-cache + ساخت تازه با
// single-flight) می‌آیند — پاسخ پایدار و <100ms.
//
// نکتهٔ Next.js: مسیر /sitemap.xml برای قراردادِ metadata (app/sitemap.ts)
// رزرو است؛ برای تصاحب آن با route handler، آن فایل حذف و این پوشهٔ
// لفظی «sitemap.xml» ساخته شد (پشتیبانی‌شده در Next 15/16).
// فهرست کامل URLها همچنان از lib/sitemap-data.ts (getAllSitemapUrls)
// برای مصرف داخلی در دسترس است.
//
// robots.txt فقط همین آدرس را معرفی می‌کند (app/robots.ts):
//   Sitemap: https://ren.ofoghplus.ir/sitemap.xml

export async function GET() {
  try {
    const sitemap = await getSitemap("index");
    return new Response(sitemap.xml, {
      status: 200,
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": SITEMAP_INDEX_CACHE_CONTROL,
        "X-Sitemap-Source": sitemap.source,
      },
    });
  } catch (error) {
    // آخرین خط دفاع (کش دیسکِ حتی کهنه هم نبود) — بدنهٔ معتبرِ خالی با ۵۰۳؛
    // GSC در بازخورد بعدی دوباره تلاش می‌کند و خطای XML نمی‌گیرد.
    console.error("[sitemap] ساخت ایندکس نقشهٔ سایت شکست خورد:", error);
    return new Response(
      '<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></sitemapindex>',
      {
        status: 503,
        headers: {
          "Content-Type": "application/xml; charset=utf-8",
          "Cache-Control": "no-store",
          "Retry-After": "600",
        },
      }
    );
  }
}
