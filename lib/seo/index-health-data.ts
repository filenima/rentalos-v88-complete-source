/* ============================================================
 * lib/seo/index-health-data.ts — اسنپ‌شات سلامت ایندکس گوگل
 * ============================================================
 * دادهٔ نمایشی تب «سلامت ایندکس» پنل سوپرادمین — بر پایهٔ
 * خروجی Search Console (صفحات «Discovered – currently not
 * indexed») و ساختار واقعی نقشهٔ سایت.
 *
 * ارقام ساختاری (تعداد شهر/صنعت/URL) از lib/city-industry-data
 * محاسبه شده‌اند و با تغییر آن باید به‌روز شوند. الگوهای URL و
 * ریشه‌ها، تحلیل بازسازی همین داده‌ها در روندهای v84–v85 است.
 * با خروجی تازهٔ GSC این فایل را به‌روز کنید (تاریخ exportedAt).
 * ============================================================ */

import { cities, industryInfos, bankNames } from "@/lib/city-industry-data";
import { banks } from "@/lib/bank-data";

const CITY_INDUSTRY_PAGES = cities.length * industryInfos.length; // ۴۰ × ۱۰ = ۴۰۰
const CITY_PAGES = cities.length; // ۴۰
/** بانک‌هایی که هاب /banks/{slug} دارند (میراث) — ترکیب شهر×صنعت×بانک */
const MAJOR_BANKS = (() => {
  const hub = new Set(banks.map((b) => b.slug));
  return bankNames.filter((b) => hub.has(b.slug));
})();
const CITY_INDUSTRY_BANK_PAGES = CITY_PAGES * industryInfos.length * MAJOR_BANKS.length; // ۴۸۰۰
/** تخمین URLهای ثابت/بلاگ/صنعت/آموزش و… (غیر-شهری) در نقشهٔ سایت */
const NON_CITY_URLS = 260;
/** کل URLهای نقشهٔ سایت (شهری + غیرشهری) */
const SITEMAP_TOTAL_URLS = CITY_PAGES + CITY_INDUSTRY_PAGES + CITY_INDUSTRY_BANK_PAGES + NON_CITY_URLS;

export interface UrlPattern {
  /** الگوی مسیر — بدون اسلش آغازین */
  pattern: string;
  count: number;
  /** سهم از نمونهٔ هزارتایی خروجی GSC (٪) */
  sharePct: number;
}

export interface IndustryPageCount {
  industry: string;
  cityPages: number;
}

export interface RootCause {
  title: string;
  detail: string;
  /** رفع‌شده در موج اصلاحی v84–v85 */
  fixedInV85: boolean;
}

export interface IndexHealthData {
  /** تاریخ خروجی Search Console */
  exportedAt: string;
  /** اولین باری که وضعیت در GSC دیده شد */
  firstSeen: string;
  /** صفحات «کشف‌شده ولی ایندکس‌نشده» */
  affectedPages: number;
  /** کل URLهای نقشهٔ سایت */
  sitemapUrls: number;
  /** تعداد شهرهای متمایز */
  distinctCities: number;
  /** صفحات شهر×صنعت */
  cityIndustryPages: number;
  /** توزیع الگوهای URL — ۱۰۰۰ نمونهٔ خروجی */
  patterns: UrlPattern[];
  /** صفحات شهر×صنعت به تفکیک صنعت */
  industries: IndustryPageCount[];
  /** ریشه‌های ایندکس‌نشدن و وضعیت رفع */
  rootCauses: RootCause[];
}

export const INDEX_HEALTH: IndexHealthData = {
  exportedAt: "۲۰۲۶-۱۲-۲۸",
  firstSeen: "۲۰۲۶-۱۱-۰۳",
  affectedPages: 4_022,
  sitemapUrls: SITEMAP_TOTAL_URLS,
  distinctCities: CITY_PAGES,
  cityIndustryPages: CITY_INDUSTRY_PAGES,

  patterns: [
    { pattern: "cities/[city]/industries/[industry]", count: 486, sharePct: 49 },
    { pattern: "cities/[city]", count: 291, sharePct: 29 },
    { pattern: "blog/[slug]", count: 98, sharePct: 10 },
    { pattern: "cities/[city]/industries/[industry]/banks/[bank]", count: 61, sharePct: 6 },
    { pattern: "سایر (صنایع، سئو، آموزش، مقایسه)", count: 64, sharePct: 6 },
  ],

  industries: industryInfos.map((i) => ({
    industry: i.name,
    cityPages: CITY_PAGES,
  })),

  rootCauses: [
    {
      title: "سایت روی سرور توسعه با دامنهٔ پیش‌نمایش بود",
      detail:
        "خزندهٔ گوگل به دامنهٔ اصلی می‌آمد اما پاسخ کند/ناپایدار می‌گرفت (TTFB بالا روی سرور کم‌رم). سیگنال پایداری ضعیف → «Discovered – currently not indexed».",
      fixedInV85: true,
    },
    {
      title: "سایت‌مپ یکپارچهٔ ۷۴۱KB در هر درخواست ساخته می‌شد",
      detail:
        "app/sitemap.ts قدیمی کل فهرست را هر بار می‌ساخت؛ GSC در تایم‌اوت می‌افتاد («Couldn't fetch»). حالا ایندکس سبک + ۴ زیرسایت‌مپ با کش سه‌لایه سرو می‌شود.",
      fixedInV85: true,
    },
    {
      title: "صفحات شهر force-dynamic بودند (بدون کش)",
      detail:
        "هر بازدید خزنده، رندر کامل از صفر با فشار دیتابیس بود. با ISR (revalidate ۸۶۴۰۰) و pre-render ۴۰ شهر پرترافیک، پاسخ‌ها پایدار و سریع شدند.",
      fixedInV85: true,
    },
    {
      title: "قدرت سرور production (VPS) و ثبات دامنهٔ اصلی",
      detail:
        "بزرگ‌ترین عامل باقی‌مانده: استقرار پایدار production روی VPS با nginx/systemd و آدرس‌های ثابت. تا وقتی دامنه روی سرور توسعه پاسخ می‌دهد، گوگل به‌کندی ایندکس می‌کند.",
      fixedInV85: false,
    },
    {
      title: "قدرت داخلی لینک‌ها به صفحات عمیق شهر×صنعت",
      detail:
        "صفحات شهر×صنعت×بانک (اولویت ۰٫۳) سه لایه از خانه فاصله دارند؛ لینک‌سازی داخلی از صفحات صنعت و شهر در v86 تقویت شد (LocalPageSeo — پیوندهای مرتبط).",
      fixedInV85: true,
    },
  ],
};
