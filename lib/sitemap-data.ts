import { db } from "@/lib/db";
import { nobatimeTools } from "@/lib/nobatime-ecosystem-data";
import { industries } from "@/lib/industry-data";
import { banks } from "@/lib/bank-data";
import { taxTypes } from "@/lib/tax-data";
import { cities, industryInfos, bankNames } from "@/lib/city-industry-data";
import { caseStudies } from "@/lib/case-study-data";
import { seoPages } from "@/lib/seo-pages-data";
import { tutorials } from "@/lib/tutorial-data";
import { competitorAnalysis } from "@/lib/competitor-deep-analysis";
import { getSiteUrl } from "@/lib/seo";
import { ENGLISH_PILLAR_SLUGS } from "@/lib/seo/english-pillars";
import { SERVICES } from "@/lib/services-content";

/* ============================================================
 * lib/sitemap-data.ts — منبع واحد فهرست URLهای نقشهٔ سایت (SEO-SITEMAP)
 * ============================================================
 * تبدیل app/sitemap.ts قدیمی (۷۴۱KB در هر درخواست) به لایهٔ دادهٔ
 * گروه‌بندی‌شده که lib/sitemap-xml.ts با کش سه‌لایه مصرف می‌کند.
 *
 * گروه‌ها:
 *  • static — صفحات ثابت، هاب‌های fa/en و ماشین‌حساب‌ها
 *  • cities — صفحات شهری + ترکیب شهر×صنعت (+ شهر×صنعت×بانک میراث)
 *  • blog   — مقاله‌های منتشرشده + ستون‌های انگلیسی (hreflang)
 *  • other  — اکوسیستم، صنایع، بانک/مالیات، مقایسه، نمونه‌های موفق،
 *             آموزش، صفحات تخصصی SEO و فروشگاه‌ها
 *
 * نکتهٔ سئو: lastModified صفحات غیر-بلاگ ثابت است (RELEASE_DATE) —
 * تاریخ «همیشه امروز» سیگنال نامعتبر برای گوگل است.
 * ============================================================ */

// REBRAND(Rental OS): تاریخ به‌روزرسانی عمومی سئو
const RELEASE_DATE = new Date("2026-11-05");

export const SITEMAP_GROUP_NAMES = ["static", "cities", "blog", "other"] as const;
export type SitemapGroupName = (typeof SITEMAP_GROUP_NAMES)[number];

export interface SitemapUrlAlternate {
  languages: Record<string, string>;
}

export interface SitemapUrl {
  url: string;
  lastModified: Date;
  changeFrequency?: "daily" | "weekly" | "monthly" | "yearly";
  priority?: number;
  alternates?: SitemapUrlAlternate;
}

/** صفحات ثابت + هاب‌های زبانی + ماشین‌حساب‌ها (بدون دیتابیس) */
async function buildStaticUrls(siteUrl: string): Promise<SitemapUrl[]> {
  const defs: Array<[string, SitemapUrl["changeFrequency"], number]> = [
    ["", "daily", 1.0],
    ["/blog", "daily", 0.9],
    ["/pricing", "weekly", 0.8],
    ["/features", "weekly", 0.8],
    ["/ecosystem", "weekly", 0.8],
    ["/industries", "weekly", 0.8],
    ["/banks", "monthly", 0.4], // میراث دامنهٔ قبلی
    ["/taxes", "monthly", 0.4],
    ["/calculators", "daily", 0.9],
    ["/moadian-invoice", "monthly", 0.5],
    ["/financial-health", "daily", 0.9],
    ["/roi-calculator", "daily", 0.9],
    ["/compare-plans", "daily", 0.9],
    ["/widgets", "weekly", 0.8],
    ["/partners", "weekly", 0.8],
    ["/glossary", "weekly", 0.8],
    ["/cities", "weekly", 0.8],
    ["/compare", "weekly", 0.8],
    ["/podcasts", "weekly", 0.8],
    ["/authors", "monthly", 0.7],
    ["/press", "weekly", 0.7],
    ["/downloads", "weekly", 0.8],
    ["/case-studies", "weekly", 0.7],
    ["/tutorials", "weekly", 0.7],
    ["/seo", "weekly", 0.7],
    ["/api-docs", "monthly", 0.5],
    ["/en", "weekly", 0.6], // هاب انگلیسی (دیاسپورا)
    ["/services", "weekly", 0.8], // خدمات رشد (فارسی)
    ["/en/services", "weekly", 0.7], // خدمات رشد (انگلیسی)
  ];
  return defs.map(([p, cf, pr]) => ({
    url: p === "" ? siteUrl : `${siteUrl}${p}`,
    lastModified: RELEASE_DATE,
    changeFrequency: cf,
    priority: pr,
  }));
}

/** صفحات شهری: شهر + شهر×صنعت + شهر×صنعت×بانک (میراث، اولویت ۰٫۳) */
function buildCityUrls(siteUrl: string): SitemapUrl[] {
  const cityPages: SitemapUrl[] = cities.map((city) => ({
    url: `${siteUrl}/cities/${city.slug}`,
    lastModified: RELEASE_DATE,
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  const cityIndustryPages: SitemapUrl[] = cities.flatMap((city) =>
    industryInfos.map((ind) => ({
      url: `${siteUrl}/cities/${city.slug}/industries/${ind.slug}`,
      lastModified: RELEASE_DATE,
      changeFrequency: "monthly" as const,
      priority: 0.5,
    }))
  );

  // فقط بانک‌هایی که هاب /banks/{slug} دارند — اکوسیستم لینک بسته شود.
  // HUNTER-2(v2): این بخش با ۳۲۲ شهر بزرگ می‌شود؛ اگر بودجهٔ خزش فشار
  // آمد، اولین کاندیدای حذف همین است (اولویت ۰٫۳).
  const bankHubSlugs = new Set(banks.map((b) => b.slug));
  const majorBanks = bankNames.filter((b) => bankHubSlugs.has(b.slug));
  const cityIndustryBankPages: SitemapUrl[] = cities.flatMap((city) =>
    industryInfos.flatMap((ind) =>
      majorBanks.map((bank) => ({
        url: `${siteUrl}/cities/${city.slug}/industries/${ind.slug}/banks/${bank.slug}`,
        lastModified: RELEASE_DATE,
        changeFrequency: "monthly" as const,
        priority: 0.3,
      }))
    )
  );

  return [...cityPages, ...cityIndustryPages, ...cityIndustryBankPages];
}

/** بلاگ: مقاله‌های فارسی + هاب و ستون‌های انگلیسی (hreflang دوسویه) */
async function buildBlogUrls(siteUrl: string): Promise<SitemapUrl[]> {
  const englishSlugSet = new Set(ENGLISH_PILLAR_SLUGS);
  const englishSourceDates = new Map<string, Date>();

  let blogPages: SitemapUrl[] = [];
  try {
    const posts = await db.blogPost.findMany({
      where: { status: "PUBLISHED" },
      select: { slug: true, updatedAt: true },
      orderBy: { publishedAt: "desc" },
    });
    blogPages = posts.map((post) => {
      const entry: SitemapUrl = {
        url: `${siteUrl}/blog/${post.slug}`,
        lastModified: post.updatedAt,
        changeFrequency: "weekly",
        priority: 0.7,
      };
      if (englishSlugSet.has(post.slug)) {
        entry.alternates = {
          languages: {
            fa: `${siteUrl}/blog/${post.slug}`,
            en: `${siteUrl}/en/blog/${post.slug}`,
            "x-default": `${siteUrl}/blog/${post.slug}`,
          },
        };
        englishSourceDates.set(post.slug, post.updatedAt);
      }
      return entry;
    });
  } catch {
    // دیتابیس در دسترس نبود — فقط هاب‌ها برگردند
  }

  const englishBlogHub: SitemapUrl[] = [
    {
      url: `${siteUrl}/en/blog`,
      lastModified: RELEASE_DATE,
      changeFrequency: "weekly",
      priority: 0.6,
    },
  ];

  const englishBlogPages: SitemapUrl[] = ENGLISH_PILLAR_SLUGS.map((slug) => ({
    url: `${siteUrl}/en/blog/${slug}`,
    lastModified: englishSourceDates.get(slug) ?? RELEASE_DATE,
    changeFrequency: "weekly" as const,
    priority: 0.7,
    alternates: {
      languages: {
        fa: `${siteUrl}/blog/${slug}`,
        en: `${siteUrl}/en/blog/${slug}`,
        "x-default": `${siteUrl}/blog/${slug}`,
      },
    },
  }));

  return [...blogPages, ...englishBlogHub, ...englishBlogPages];
}

/** سایر: اکوسیستم، صنایع (+FAQ)، بانک، مالیات، مقایسه، نمونهٔ موفق، آموزش، SEO، فروشگاه‌ها */
async function buildOtherUrls(siteUrl: string): Promise<SitemapUrl[]> {
  const ecosystemPages: SitemapUrl[] = nobatimeTools.map((tool) => ({
    url: `${siteUrl}/ecosystem/${tool.slug}`,
    lastModified: RELEASE_DATE,
    changeFrequency: "weekly" as const,
    priority: 0.7,
  }));

  const industryPages: SitemapUrl[] = industries.map((ind) => ({
    url: `${siteUrl}/industries/${ind.slug}`,
    lastModified: RELEASE_DATE,
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  const industryFaqPages: SitemapUrl[] = industries.map((ind) => ({
    url: `${siteUrl}/industries/${ind.slug}/faq`,
    lastModified: RELEASE_DATE,
    changeFrequency: "monthly" as const,
    priority: 0.6,
  }));

  const bankPages: SitemapUrl[] = banks.map((bank) => ({
    url: `${siteUrl}/banks/${bank.slug}`,
    lastModified: RELEASE_DATE,
    changeFrequency: "monthly" as const,
    priority: 0.4,
  }));

  const taxPages: SitemapUrl[] = taxTypes.map((tax) => ({
    url: `${siteUrl}/taxes/${tax.slug}`,
    lastModified: RELEASE_DATE,
    changeFrequency: "monthly" as const,
    priority: 0.4,
  }));

  const comparePages: SitemapUrl[] = competitorAnalysis.map((comp) => ({
    url: `${siteUrl}/compare/${comp.id}`,
    lastModified: RELEASE_DATE,
    changeFrequency: "monthly" as const,
    priority: 0.6,
  }));

  const caseStudyPages: SitemapUrl[] = caseStudies.map((cs) => ({
    url: `${siteUrl}/case-studies/${cs.slug}`,
    lastModified: RELEASE_DATE,
    changeFrequency: "monthly" as const,
    priority: 0.6,
  }));

  const tutorialPages: SitemapUrl[] = tutorials.map((tut) => ({
    url: `${siteUrl}/tutorials/${tut.slug}`,
    lastModified: RELEASE_DATE,
    changeFrequency: "monthly" as const,
    priority: 0.6,
  }));

  const seoPagesSitemap: SitemapUrl[] = seoPages.map((sp) => ({
    url: `${siteUrl}/seo/${sp.slug}`,
    lastModified: RELEASE_DATE,
    changeFrequency: "monthly" as const,
    priority: 0.6,
  }));

  // صفحات جزئیات خدمات رشد (fa + en) — v86
  const serviceDetailPages: SitemapUrl[] = (Object.keys(SERVICES) as Array<keyof typeof SERVICES>).flatMap(
    (slug) => [
      {
        url: `${siteUrl}/services/${slug}`,
        lastModified: RELEASE_DATE,
        changeFrequency: "monthly" as const,
        priority: 0.7,
      },
      {
        url: `${siteUrl}/en/services/${slug}`,
        lastModified: RELEASE_DATE,
        changeFrequency: "monthly" as const,
        priority: 0.6,
      },
    ]
  );

  // فروشگاه‌های فعال — غیرفعال‌ها 404/noindex هستند و URL مرده ممنوع
  let storefrontPages: SitemapUrl[] = [];
  try {
    const storefronts = await db.storefront.findMany({
      where: { isActive: true },
      select: { slug: true, updatedAt: true },
      orderBy: { updatedAt: "desc" },
    });
    storefrontPages = storefronts.map((sf) => ({
      url: `${siteUrl}/shop/${sf.slug}`,
      lastModified: sf.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.6,
    }));
  } catch {
    // مدل/جدول در دسترس نبود
  }

  return [
    ...ecosystemPages,
    ...industryPages,
    ...industryFaqPages,
    ...bankPages,
    ...taxPages,
    ...comparePages,
    ...caseStudyPages,
    ...tutorialPages,
    ...seoPagesSitemap,
    ...serviceDetailPages,
    ...storefrontPages,
  ];
}

/** URLهای یک گروه — مصرف‌شده توسط lib/sitemap-xml.ts */
export async function getSitemapGroupUrls(group: SitemapGroupName): Promise<SitemapUrl[]> {
  const siteUrl = await getSiteUrl();
  switch (group) {
    case "static":
      return buildStaticUrls(siteUrl);
    case "cities":
      return buildCityUrls(siteUrl);
    case "blog":
      return buildBlogUrls(siteUrl);
    case "other":
      return buildOtherUrls(siteUrl);
  }
}

/** فهرست کامل تخت همهٔ گروه‌ها — برای مصرف داخلی (مثل ابزارهای SEO) */
export async function getAllSitemapUrls(): Promise<SitemapUrl[]> {
  const groups = await Promise.all(SITEMAP_GROUP_NAMES.map((g) => getSitemapGroupUrls(g)));
  return groups.flat();
}
