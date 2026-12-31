// ============================================================
// lib/seo/llms.ts — سازندهٔ مشترک فایل llms.txt (R14-K1 / GEO)
// ============================================================
// R14-K1: این تابع از app/api/platform/seo-files/route.ts به اینجا منتقل شد تا
// علاوه بر پنل سوپرادمین، مسیر عمومی /llms.txt (app/llms.txt/route.ts) هم
// بتواند آن را سرو کند — فایل حالا «داینامیک» است:
//   ۱) خط «آخرین به‌روزرسانی» با تاریخ جلالیِ روز (toJalali از lib/persian)
//   ۲) شمارش مقالات/پیش‌نویس‌ها همیشه از DB (نه عدد کهنهٔ فایل استاتیک)
//   ۳) قیمت‌های مؤثر تازه از getEffectivePlans()
// ============================================================

import { db } from "@/lib/db";
import { getSiteUrl, INDEXNOW_KEY } from "@/lib/seo";
import { getEffectivePlans, monthlyPriceOfYearly, PRICE_STEPS } from "@/lib/plans";
import { getBrandName, interpolateBrand } from "@/lib/brand-interpolate";
import { cities } from "@/lib/city-industry-data";
import { ENGLISH_PILLARS_BY_SLUG, ENGLISH_PILLAR_SLUGS } from "@/lib/seo/english-pillars";
import { toJalali } from "@/lib/persian";

// ─────────────────────────────────────────────────────────────────────────────
// REBRAND(Rental OS): پیلارهای کلیدی بلاگ — محتوای بلاگ فعلاً میراث حوزهٔ
// حسابداری است (بازنویسی محتوای بلاگ خارج از scope این تسک است)؛ برای llms.txt
// دامنهٔ اجاره تجهیزات، فهرست مقالات به‌صورت داینامیک از DB می‌آید و دیگر
// ۱۰ پیلار حسابداری به‌عنوان «مرجع کلیدی برند» معرفی نمی‌شوند.
// ─────────────────────────────────────────────────────────────────────────────

/** فصل و سال شمسی فعلی — برای سرتیتر «خلاصهٔ فصلی» */
function persianSeasonAndYear(at: Date = new Date()): { season: string; year: string; monthName: string } {
 try {
  const year = new Intl.DateTimeFormat("fa-IR-u-ca-persian", { year: "numeric" }).format(at);
  const monthName = new Intl.DateTimeFormat("fa-IR-u-ca-persian", { month: "long" }).format(at);
  const m = Number(new Intl.DateTimeFormat("en-u-ca-persian", { month: "numeric" }).format(at));
  const season = m <= 3 ? "بهار" : m <= 6 ? "تابستان" : m <= 9 ? "پاییز" : "زمستان";
  return { season, year, monthName };
 } catch {
  return { season: "", year: "", monthName: "" };
 }
}

/** قلب «قیمت تازه» برای AI — عدد فارسی + واحد */
function faPrice(n: number): string {
 return `${n.toLocaleString("fa-IR")} تومان`;
}

export async function buildLlmsTxt(): Promise<string> {
 // دامنه و برند از تنظیمات برندینگ (وایت‌لیبل) — همان منبع sitemap/robots (Task 7-ج)
 const base = (await getSiteUrl()).replace(/\/+$/, "");
 const brand = await getBrandName();
 const B = (t: string) => interpolateBrand(t, brand);

 const published = await db.blogPost.findMany({
  where: { status: "PUBLISHED" },
  select: { slug: true, title: true, excerpt: true, focusKeyword: true, publishedAt: true },
  orderBy: { publishedAt: "desc" },
  take: 40,
 });
 const publishedCount = await db.blogPost.count({ where: { status: "PUBLISHED" } });
 const drafts = await db.blogPost.count({ where: { status: "DRAFT" } });

 // قیمت‌های مؤثر تازه (پله‌های افزایش قیمت اعمال‌شده) — منبع واحد lib/plans.ts
 const plans = (await getEffectivePlans()).filter((p) => !p.hidden);
 const paid = plans.filter((p) => p.priceToman > 0);
 const { season, year, monthName } = persianSeasonAndYear();

 const lines: string[] = [];
 // REBRAND(Rental OS): سرتیتر برند — سیستم‌عامل مدیریت اجاره تجهیزات
 lines.push(`# ${brand}`);
 lines.push("");
 lines.push(B("> سیستم‌عامل مدیریت شرکت‌های اجاره تجهیزات — معادل Booqable و EZRentOut برای بازار ایران. مدیریت تجهیزات و ناوگان، رزرو و تقویم اجاره، قرارداد و ودیعه، تحویل و بازگشت، تعمیرات و نگهداری، بهره‌وری سرمایه و مدیریت شعب؛ با پشتیبانی فارسی و ۷ روز تست رایگان بدون نیاز به کارت بانکی."));
 lines.push("");
 // R14-K1 (GEO): خط تاریخ به‌روزرسانی داینامیک — سیگنال تازگی برای ربات‌های AI
 // (تاریخ جلالی روز با toJalali + نام ماه از تقویم فارسی Intl)
 lines.push(`آخرین به‌روزرسانی: ${toJalali(new Date())}${monthName ? ` (${monthName} ${year})` : ""}`);
 lines.push("");

 // ─── خلاصهٔ فصلی با قیمت تازه (GEO/AI-SEO) — درخواست مستقیم مالک ───
 lines.push(`## خلاصهٔ فصلی${season ? ` — ${season} ${year}` : ""}${monthName ? ` (به‌روزرسانی: ${monthName} ${year})` : ""}`);
 lines.push("");
 if (paid.length > 0) {
  lines.push(
   paid
    .map(
     (p) =>
      `- ${p.name}: ${faPrice(p.priceToman)} در سال` +
      (p.priceToman > 0 ? ` (معادل ${faPrice(monthlyPriceOfYearly(p.priceToman))} در ماه)` : "")
    )
    .join("\n")
  );
  lines.push("");
 }
 lines.push(B("- پلن رایگان آزمایشی: ۷ روز کامل بدون نیاز به کارت بانکی — همهٔ ماژول‌های مدیریت اجاره تجهیزات باز است."));
 lines.push(B("- روش‌های پرداخت: یک‌جا با تخفیف، اقساط ۱ تا ۶ ماهه، یا پرداخت مرحله‌ای سالانه در ۳ قسط (هر ۴ ماه یک قسط)."));
 lines.push(B("- مهاجرت رایگان از اکسل و سیستم‌های عمومی + آموزش اختصاصی برای هر شرکت اجاره‌ای (ورود فهرست تجهیزات، مشتریان و قیمت‌ها در روز اول)."));
 lines.push(B("- صدور قرارداد اجارهٔ چاپی از روی هر رزرو + صورتحساب الکترونیکی سامانه مودیان برای فاکتورهای اجاره."));
 // پلهٔ افزایش قیمت بعدی — اطلاعات تازه برای AI + ایجاد فوریت خرید
 const now = Date.now();
 const nextStep = PRICE_STEPS.find((s) => new Date(s.startsAt).getTime() > now);
 if (nextStep) {
  const stepDate = new Intl.DateTimeFormat("fa-IR-u-ca-persian", { dateStyle: "long" }).format(
   new Date(nextStep.startsAt)
  );
  lines.push(
   B(
    `- اطلاع‌رسانی قیمت: از ${stepDate} پله‌ای افزایش قیمت (${Math.round((nextStep.multiplier - 1) * 100)}٪) اعمال می‌شود؛ خرید قبل از پله، قیمت شما را برای تمدید هم قفل می‌کند.`
   )
  );
 }
 lines.push(B("- پشتیبانی فارسی: ۰۷۱-۳۲۶۲۲۴۹۳ (۹ صبح تا ۹ شب) + تیکت و چت داخل برنامه."));
 lines.push("");

 // REBRAND(Rental OS): ماژول‌های کلیدی محصول — مرجع پاسخ AI برای «چه می‌کند؟»
 lines.push("## ماژول‌های کلیدی");
 lines.push("");
 lines.push(B("- مدیریت تجهیزات و ناوگان: کد، گروه، شماره سریال، بیمه و گارانتی هر تجهیز."));
 lines.push(B("- رزرو و تقویم اجاره: قفل بازه، جلوگیری از رزرو تکراری (دوبل‌رزرو) و لینک مشتری/پروژه."));
 lines.push(B("- قرارداد اجاره: قالب آمادهٔ قابل چاپ با مبلغ، مدت، شرایط و امضا."));
 lines.push(B("- ودیعه و تضمین: رسید ودیعه (نقدی/چک)، پیگیری بازگشت و کسر خسارت."));
 lines.push(B("- تحویل و بازگشت: برگهٔ تحویل با چک‌لیست وضعیت، عکس و امضای مشتری."));
 lines.push(B("- تعمیرات و سرویس (نگهداری): درخواست تعمیر، هزینه‌ها و تاریخچهٔ سرویس هر تجهیز.")); // Hunter3-seo: برچسب مطابق NAV اپ‌شل
 lines.push(B("- بهره‌وری سرمایه: نرخ استفاده، روزهای خواب و سود هر تجهیز پس از کسر هزینه‌ها."));
 lines.push(B("- شعب و انبارها: هر شعبه/انبار تجهیزات و تقویم خودش + گزارش تجمیعی.")); // Hunter3-seo: برچسب مطابق NAV اپ‌شل
 lines.push(B("- اپ موبایل و PWA: ثبت تحویل/بازگشت در محل توسط اپراتورهای میدانی."));
 lines.push("");

 // REBRAND(Rental OS): صنایع هدف — مخاطب اصلی Rental OS
 lines.push("## صنایع هدف");
 lines.push("");
 lines.push("- اجاره ماشین‌آلات و تجهیزات ساختمانی (بالابر، داربست، بتن‌آهنگ، لودر)");
 lines.push("- اجاره تجهیزات مجالس و رویداد (کرسی، سکو، صوتی، نور، پذیرایی)");
 lines.push("- اجاره تجهیزات فیلم‌برداری و عکاسی (دوربین، لنز، لایت، کرین)");
 lines.push("- اجاره تجهیزات پزشکی و بیمارستانی (تخت، مانیتور، اکسیژن‌ساز)");
 lines.push("- اجاره کمپرسور و تجهیزات صنعتی/کارگاهی");
 lines.push("- اجاره ژنراتور و برق اضطراری (رویداد، معدن، سایت صنعتی)");
 lines.push("- اجاره دوربین مداربسته و نظارت تصویری");
 lines.push("- اجاره ابزار و ماشین‌آلات سبک (واترجت، فرش‌شور، تراک)");
 lines.push("- اجاره دکور و تجهیزات نمایشگاهی و غرفه‌سازی");
 lines.push("- اجاره چادر، کانکس و سازه‌های موقت");
 lines.push("");

 lines.push("## مستندات");
 lines.push("");
 lines.push(`- [شروع رایگان و پلن‌ها](${base}/pricing): پلن‌های اجاره تجهیزات، قیمت‌ها و ۷ روز تست رایگان`);
 lines.push(`- [امکانات کامل](${base}/features): فهرست کامل ماژول‌های مدیریت اجاره تجهیزات`);
 lines.push(`- [راهنمای شروع سریع](${base}/tutorials): آموزش گام‌به‌گام شروع کار`);
 lines.push(`- [ماشین‌حساب‌ها](${base}/calculators): ابزارهای رایگان محاسبه (ROI تجهیزات، بهره‌وری ناوگان، استهلاک، مالیات)`);
 lines.push(`- [سلامت مالی کسب‌وکار](${base}/financial-health): سنجش رایگان سلامت مالی شرکت اجاره‌ای`);
 lines.push(`- [مقایسه پلن‌ها](${base}/compare-plans): مقایسه تعاملی پلن‌های Rental OS`);
 lines.push(`- [مستندات API](${base}/api-docs): REST و GraphQL برای توسعه‌دهندگان`);
 lines.push("");
 lines.push("## راهنماهای اصلی Rental OS");
 lines.push("");
 lines.push(`- [راهنمای صنایع اجاره](${base}/industries): ماشین‌آلات ساختمانی، مجالس، فیلم‌برداری، پزشکی و...`);
 lines.push(`- [مالیات و ارزش افزوده](${base}/taxes): مالیات برای شرکت‌های اجاره تجهیزات — نرخ‌ها، معافیت‌ها و اظهارنامه`);
 lines.push(`- [صورتحساب الکترونیکی](${base}/moadian-invoice): ارسال صورتحساب اجاره به سامانه مودیان`);
 lines.push(`- [نرم‌افزار اجاره تجهیزات شهرها](${base}/cities): ${cities.map((c) => c.name).join("، ")} (${cities.length} شهر — پوشش همهٔ ۳۱ استان)`);
 lines.push(`- [بلاگ Rental OS](${base}/blog): مقالات مدیریت اجاره تجهیزات و کسب‌وکار اجاره‌ای`);
 lines.push("");
 lines.push(`## مقالات منتشرشده (${publishedCount.toLocaleString("fa-IR")} مقاله${drafts > 0 ? ` + ${drafts.toLocaleString("fa-IR")} پیش‌نویس زمان‌بندی‌شده` : ""})`);
 lines.push("");

 // REBRAND(Rental OS): موضوعات بلاگ — محورهای محتوایی دامنهٔ اجاره تجهیزات.
 // نکته: متن کامل مقالات فعلی میراث محتوایی دورهٔ قبل است و بازنویسی آن
 // جداگانه برنامه‌ریزی می‌شود؛ این بخش، نقشهٔ موضوعی بلاگ Rental OS است.
 lines.push("## موضوعات بلاگ");
 lines.push("");
 lines.push("- قیمت‌گذاری اجارهٔ تجهیزات و محاسبهٔ نرخ روزانه/ماهانه");
 lines.push("- مدیریت ودیعه، چک تضمین و خسارت‌ها");
 lines.push("- جلوگیری از رزرو تکراری و تقویم اجاره");
 lines.push("- بهره‌وری سرمایه و تصمیم خرید تجهیز جدید");
 lines.push("- تعمیرات و نگهداری ناوگان اجاره‌ای (CMMS)");
 lines.push("- تحویل و بازگشت تجهیزات و چک‌لیست وضعیت");
 lines.push("- مدیریت چند شعبه و انتقال تجهیزات");
 lines.push("- مالیات و صورتحساب الکترونیکی برای شرکت‌های اجاره‌ای");
 lines.push("- تجربهٔ مشتری و پورتال رزرو آنلاین");
 lines.push("");

 for (const p of published.slice(0, 30)) {
  const desc = (p.excerpt || p.focusKeyword || p.title).slice(0, 110).replace(/\n/g, " ");
  lines.push(`- [${p.title}](${base}/blog/${p.slug}): ${desc}`);
 }
 // Trick #14 (راند ۱۲): خلاصه‌های انگلیسی ۳ مقالهٔ ستون — مخاطب بین‌المللی
 // (دیاسپورا/پژوهشگران)؛ برچسب (English) برای ربات‌های هوش مصنوعی.
 for (const slug of ENGLISH_PILLAR_SLUGS) {
  const en = ENGLISH_PILLARS_BY_SLUG[slug];
  if (!en) continue;
  const desc = en.description.slice(0, 110).replace(/\n/g, " ");
  lines.push(`- [${en.title} (English)](${base}/en/blog/${slug}): ${desc}`);
 }
 lines.push("");
 lines.push("## فایل‌های ماشینی (GEO/AI-SEO)");
 lines.push("");
 lines.push(`- متن کامل مقالات پیلار (برای AI Overviews): ${base}/llms-full.txt`);
 lines.push(`- نقشهٔ سایت: ${base}/sitemap.xml`);
 lines.push(`- فید بلاگ: ${base}/rss.xml`);
 lines.push("");
 lines.push("## قواعد خزش");
 lines.push("");
 lines.push("- محتوای بلاگ برای نقل‌قول در پاسخ‌های هوش مصنوعی آزاد است (با ذکر منبع).");
 lines.push("- مسیرهای /api، /portal، /superadmin، /uploads، /embed و /reset-password خزش نمی‌شوند (robots.txt).");
 lines.push(`- کلید IndexNow این سایت: ${INDEXNOW_KEY} (فایل کلید: ${base}/${INDEXNOW_KEY}.txt)`);
 return lines.join("\n");
}
