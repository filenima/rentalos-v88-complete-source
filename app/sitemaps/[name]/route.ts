import {
  getSitemap,
  SITEMAP_CHILD_CACHE_CONTROL,
} from "@/lib/sitemap-xml";
import { SITEMAP_GROUP_NAMES, type SitemapGroupName } from "@/lib/sitemap-data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// ============================================================
// app/sitemaps/[name]/route.ts — زیرسایت‌مپ‌های نقشهٔ سایت (SEO-SITEMAP)
// ============================================================
// /sitemap.xml ایندکس است و به این چهار فایل اشاره می‌کند:
//   /sitemaps/static.xml  — صفحات ثابت، سرویس‌ها (fa/en) و ماشین‌حساب‌ها
//   /sitemaps/cities.xml  — صفحات شهری + ترکیب شهر×صنعت + شهرهای دیاسپورا (EN)
//   /sitemaps/blog.xml    — مقاله‌های منتشرشده + ستون‌های انگلیسی (hreflang)
//   /sitemaps/other.xml   — اکوسیستم، صنایع، بانک/مالیات (میراث)، مقایسه،
//                           نمونه‌های موفق، آموزش، صفحات تخصصی SEO، فروشگاه‌ها
//
// همه از کش سه‌لایهٔ lib/sitemap-xml.ts (حافظهٔ ۶ ساعته + دیسک
// .next-cache/sitemaps + ساخت تازه با single-flight) سرو می‌شوند؛ نام‌های
// دیگر ۴۰۴ می‌گیرند. ابطال: invalidateSitemapCache هنگام تغییر بلاگ.

const VALID_NAMES = new Set<string>(SITEMAP_GROUP_NAMES);

function parseGroupName(raw: string): SitemapGroupName | null {
  const name = raw.replace(/\.xml$/, "");
  return VALID_NAMES.has(name) ? (name as SitemapGroupName) : null;
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ name: string }> }
) {
  const { name } = await params;
  const group = parseGroupName(name);
  if (!group) {
    return new Response(
      `<?xml version="1.0" encoding="UTF-8"?>\n<error>زیرسایت‌مپ نامعتبر است — مقادیر مجاز: ${SITEMAP_GROUP_NAMES.join(", ")}</error>`,
      { status: 404, headers: { "Content-Type": "application/xml; charset=utf-8" } }
    );
  }

  try {
    const sitemap = await getSitemap(group);
    return new Response(sitemap.xml, {
      status: 200,
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": SITEMAP_CHILD_CACHE_CONTROL,
        "X-Sitemap-Source": sitemap.source,
      },
    });
  } catch (error) {
    // کش دیسکِ حتی کهنه هم نبود — بدنهٔ urlset معتبرِ خالی با ۵۰۳ تا GSC
    // خطای XML نگرفته و در بازخورد بعدی دوباره تلاش کند.
    console.error(`[sitemap] ساخت زیرسایت‌مپ ${group} شکست خورد:`, error);
    return new Response(
      '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>',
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
