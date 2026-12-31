import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cities, industryInfos, bankNames, getCityBySlug, getIndustryInfoBySlug } from "@/lib/city-industry-data";
import { banks } from "@/lib/bank-data";
import { getIndustryBySlug } from "@/lib/industry-data";
import { generateCityIndustryLongform } from "@/lib/seo-longform";
import { generateFaqSchema, getSiteUrl, type FaqItem } from "@/lib/seo";
import { getBrandName, interpolateBrand } from "@/lib/brand-interpolate";
import { LocalPageSeo } from "@/components/seo/local-page-seo";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  ArrowLeft,
  BadgeCheck,
  Building2,
  CheckCircle2,
  ChevronLeft,
  Factory,
  Landmark,
  MapPin,
  Sparkles,
  Wrench,
  CalendarRange,
  FileSignature,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";

/**
 * PERF/SEO(v86): این مسیر قبلاً force-dynamic بود → هر بازدید، رندر کامل
 * ۲۰۰۰+ کلمه + ۳۲۲۰ صفحه بدون کش. حالا ISR ۲۴ ساعته: اولین بازدید می‌سازد
 * و بعدی‌ها از کش می‌آیند (TTFB از ثانیه‌ها به میلی‌ثانیه).
 */
export const revalidate = 86400;
export const dynamicParams = true;

export async function generateStaticParams() {
  // v88: پیش‌ساخت «همهٔ ترکیب شهر×صنعت» — روی سرور واقعی با RAM کافی؛
  // در محیط کم‌رم همین سندباکس، صفحات با ISR (اولین بازدید) ساخته می‌شوند.
  return cities.flatMap((c) => industryInfos.map((i) => ({ city: c.slug, industry: i.slug })));
}

export async function generateMetadata({ params }: { params: Promise<{ city: string; industry: string }> }): Promise<Metadata> {
  const { city, industry } = await params;
  const cityData = getCityBySlug(city);
  const industryData = getIndustryInfoBySlug(industry);
  if (!cityData || !industryData) return { title: "صفحه یافت نشد", description: "صفحه موردنظر پیدا نشد." };
  const brand = await getBrandName();
  const siteUrl = await getSiteUrl();
  const title = interpolateBrand(`نرم‌افزار اجاره ${industryData.name} در ${cityData.name}`, brand);
  const description = interpolateBrand(
    `سیستم مدیریت اجاره ${industryData.name} در ${cityData.name} — رزرو و تقویم اجاره، قرارداد و ودیعه، تحویل و بازگشت، تعمیرات و بهره‌وری ناوگان با پشتیبانی فارسی و ۷ روز تست رایگان.`,
    brand
  );
  const url = `${siteUrl}/cities/${city}/industries/${industry}`;
  const ogImage = `${siteUrl}/api/og?title=${encodeURIComponent(title)}&type=local`;
  return {
    title,
    description,
    keywords: [
      `اجاره ${industryData.name}`,
      `نرم افزار اجاره تجهیزات ${cityData.name}`,
      `${industryData.name} ${cityData.name}`,
      `رزرو تجهیزات ${cityData.name}`,
      brand,
      "سیستم اجاره تجهیزات",
    ].map((k) => interpolateBrand(k, brand)),
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      type: "website",
      locale: "fa_IR",
      siteName: brand,
      images: [{ url: ogImage, width: 1200, height: 630, alt: title }],
    },
    twitter: { card: "summary_large_image", title, description, images: [ogImage] },
    robots: { index: true, follow: true },
    other: { "geo.region": "IR", "geo.placename": cityData.name },
  };
}

const MODULE_ICON: Record<string, typeof CalendarRange> = {
  Calendar: CalendarRange,
  Contract: FileSignature,
  Deposit: ShieldCheck,
  Maintenance: Wrench,
  Utilization: TrendingUp,
};

export default async function CityIndustryPage({ params }: { params: Promise<{ city: string; industry: string }> }) {
  const { city, industry } = await params;
  const cityData = getCityBySlug(city);
  const industryData = getIndustryInfoBySlug(industry);
  if (!cityData || !industryData) notFound();
  const brand = await getBrandName();
  const siteUrl = await getSiteUrl();
  const industryFull = getIndustryBySlug(industry);

  const longform = industryFull
    ? generateCityIndustryLongform(industryFull, {
        slug: cityData.slug,
        name: cityData.name,
        province: cityData.province,
        population: cityData.population,
        topIndustries: cityData.topIndustries,
      })
    : [];

  const pageUrl = `${siteUrl}/cities/${city}/industries/${industry}`;

  const faqs: FaqItem[] = [
    {
      question: interpolateBrand(`آیا ${brand} برای اجاره ${industryData.name} در ${cityData.name} مناسب است؟`, brand),
      answer: interpolateBrand(
        `بله؛ ${brand} سیستم‌عامل مدیریت شرکت‌های اجاره تجهیزات است و همهٔ چرخهٔ اجاره — تقویم تجهیز، رزرو، قرارداد، ودیعه، تحویل/بازگشت و تعمیرات — برای ${industryData.name} در ${cityData.name} پوشش می‌دهد. ۷ روز تست رایگان هم دارد.`,
        brand
      ),
    },
    {
      question: `جلوگیری از رزرو تکراری برای ${industryData.name} در ${cityData.name} چگونه است؟`,
      answer: `تقویم اجارهٔ ${brand} بازهٔ هر تجهیز را قفل می‌کند؛ اگر دستگاه در بازهٔ درخواستی مشغول باشد سیستم هشدار تعارض می‌دهد و اجازهٔ ثبت رزرو هم‌زمان روی همان تجهیز را نمی‌دهد.`,
    },
    {
      question: `قیمت نرم‌افزار اجاره تجهیزات برای ${industryData.name} چقدر است؟`,
      answer: `تریال ۷ روزهٔ رایگان بدون کارت بانکی فعال می‌شود؛ پس از آن پلن شروع ۱٫۹م، رشد ۳٫۹م، سازمانی ۷٫۹م و اختصاصی از ۱۴٫۹م تومان در ماه است.`,
    },
    {
      question: `مهاجرت داده‌های ${industryData.name} از اکسل چقدر طول می‌کشد؟`,
      answer: `فهرست تجهیزات، مشتریان و قیمت‌ها در روز اول بارگذاری می‌شود؛ تیم پشتیبانی مهاجرت را رایگان انجام می‌دهد و معمولاً کمتر از یک هفته تا راه‌اندازی کامل زمان می‌برد.`,
    },
  ];
  const faqSchema = generateFaqSchema(faqs);

  const keyFacts = [
    { label: "حوزه", value: industryData.name },
    { label: "شهر", value: `${cityData.name} — استان ${cityData.province}` },
    { label: "ماژول‌های پیشنهادی", value: (industryFull?.recommendedModules ?? []).slice(0, 4).join("، ") },
    { label: "شروع", value: "۷ روز رایگان، بدون کارت بانکی" },
    { label: "پشتیبانی", value: "تلفنی ۰۷۱-۳۲۶۲۲۴۹۳، تیکت و چت" },
    { label: "مهاجرت", value: "رایگان از اکسل" },
  ];

  const workflow = [
    { title: "ثبت تجهیز و قیمت", desc: "هر دستگاه با کد، گروه، قیمت روزانه/ماهانه و وضعیت ثبت می‌شود." },
    { title: "رزرو و قفل بازه", desc: "تقویم اجاره، بازه را قفل و تعارض را همان لحظه هشدار می‌دهد." },
    { title: "قرارداد و ودیعه", desc: "قرارداد چاپی، رسید ودیعه و سررسید چک تضمین خودکار پیگیری می‌شود." },
    { title: "تحویل و بازگشت", desc: "چک‌لیست وضعیت و عکس، مرجع روز بازگشت و کسر خسارت است." },
    { title: "تعمیرات و بهره‌وری", desc: "هزینهٔ سرویس روی همان دستگاه ثبت و سود واقعی دیده می‌شود." },
  ];

  const bankHubSlugs = new Set(banks.map((b) => b.slug));
  const majorBanks = bankNames.filter((b) => bankHubSlugs.has(b.slug));
  const cityIdx = Math.max(0, cities.findIndex((c) => c.slug === cityData.slug));
  const indIdx = Math.max(0, industryInfos.findIndex((i) => i.slug === industryData.slug));
  const bankOffset = (cityIdx * 5 + indIdx * 7) % Math.max(1, majorBanks.length);
  const shownBanks = [...majorBanks.slice(bankOffset), ...majorBanks.slice(0, bankOffset)].slice(0, 6);

  const relatedLinks = [
    { href: `${siteUrl}/cities/${cityData.slug}`, label: `نرم‌افزار اجاره تجهیزات ${cityData.name}`, hint: "صفحهٔ اصلی شهر" },
    { href: `${siteUrl}/industries/${industryData.slug}`, label: `راهنمای ${industryData.name}`, hint: "تمام شهرها" },
    { href: `${siteUrl}/compare-plans`, label: "مقایسهٔ پلن‌ها", hint: "قیمت و امکانات" },
    ...industryInfos
      .filter((i) => i.slug !== industryData.slug)
      .slice(0, 4)
      .map((i) => ({ href: `${siteUrl}/cities/${city}/industries/${i.slug}`, label: `اجاره ${i.name} در ${cityData.name}`, hint: "حوزهٔ دیگر همین شهر" })),
  ];

  return (
    <div className="flex min-h-screen flex-col bg-background" dir="rtl">
      <header className="sticky top-0 z-30 border-b border-border/70 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/" prefetch={false} className="inline-flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-glow">
              <Sparkles className="h-4 w-4" />
            </span>
            <span className="text-sm font-extrabold tracking-tight">{brand}</span>
          </Link>
          <nav className="flex items-center gap-1 text-xs font-medium text-muted-foreground sm:text-sm">
            <Link href="/cities" prefetch={false} className="hidden rounded-lg px-3 py-2 transition-colors hover:bg-primary/5 hover:text-foreground sm:inline-flex">
              شهرها
            </Link>
            <Link href="/industries" prefetch={false} className="hidden rounded-lg px-3 py-2 transition-colors hover:bg-primary/5 hover:text-foreground sm:inline-flex">
              صنایع
            </Link>
            <Link href="/#pricing" prefetch={false} className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-primary-foreground shadow-md transition-all hover:-translate-y-0.5">
              شروع رایگان
              <ChevronLeft className="h-3.5 w-3.5" />
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="v86-mesh relative overflow-hidden border-b border-border/60">
          <div className="v86-grid-bg absolute inset-0" aria-hidden />
          <div className="relative mx-auto w-full max-w-6xl px-4 pb-12 pt-10 sm:px-6 sm:pb-16 sm:pt-14">
            <nav aria-label="مسیر" className="mb-6 flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
              <Link href="/" prefetch={false} className="transition-colors hover:text-foreground">خانه</Link>
              <ChevronLeft className="h-3 w-3" />
              <Link href="/cities" prefetch={false} className="transition-colors hover:text-foreground">شهرها</Link>
              <ChevronLeft className="h-3 w-3" />
              <Link href={`${siteUrl}/cities/${city}`} prefetch={false} className="transition-colors hover:text-foreground">
                {cityData.name}
              </Link>
              <ChevronLeft className="h-3 w-3" />
              <span className="font-medium text-foreground">{industryData.name}</span>
            </nav>

            <div className="grid items-center gap-8 lg:grid-cols-[1.1fr_0.9fr]">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="v86-pill"><MapPin className="h-3.5 w-3.5" />{cityData.name} — {cityData.province}</span>
                  <span className="v86-pill"><Factory className="h-3.5 w-3.5" />{industryData.name}</span>
                </div>
                <h1 className="mt-4 text-3xl font-black leading-[1.2] tracking-tight text-foreground sm:text-4xl">
                  نرم‌افزار اجاره <span className="v86-gradient-text">{industryData.name}</span> در {cityData.name}
                </h1>
                <p className="mt-4 max-w-2xl text-[15px] leading-8 text-muted-foreground sm:text-lg sm:leading-9">
                  {interpolateBrand(
                    `${brand} سیستم‌عامل مدیریت اجاره تجهیزات برای ${industryData.name} در ${cityData.name} است — رزرو و تقویم اجاره، قرارداد و ودیعه، تحویل و بازگشت، تعمیرات و بهره‌وری ناوگان، با پشتیبانی فارسی و مهاجرت رایگان از اکسل.`,
                    brand
                  )}
                </p>
                <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                  <Link href="/#trial" prefetch={false} className="inline-flex items-center justify-center gap-2 rounded-2xl bg-primary px-6 py-3.5 text-sm font-bold text-primary-foreground shadow-lg transition-all hover:-translate-y-0.5">
                    ۷ روز تست رایگان
                    <ArrowLeft className="h-4 w-4" />
                  </Link>
                  <Link href={`${siteUrl}/cities/${city}/industries/${industry}/#faq`} prefetch={false} className="inline-flex items-center justify-center gap-2 rounded-2xl border border-border bg-card/70 px-6 py-3.5 text-sm font-bold text-foreground backdrop-blur transition-all hover:-translate-y-0.5 hover:border-primary/40">
                    پرسش‌های متداول
                  </Link>
                </div>
              </div>

              <aside className="v86-glass-strong rounded-3xl p-5 sm:p-6">
                <p className="text-sm font-extrabold text-foreground">خلاصهٔ سریع</p>
                <dl className="mt-3 grid grid-cols-1 gap-2.5">
                  {keyFacts.slice(0, 4).map((f) => (
                    <div key={f.label} className="rounded-xl border border-border/60 bg-background/50 p-3">
                      <dt className="text-[11px] font-bold text-muted-foreground">{f.label}</dt>
                      <dd className="mt-1 text-[13px] font-semibold leading-6 text-foreground">{f.value}</dd>
                    </div>
                  ))}
                </dl>
                <ul className="mt-4 space-y-1.5">
                  {["بدون نصب و سرور", "مهاجرت رایگان از اکسل", "لغو هر زمان"].map((t) => (
                    <li key={t} className="flex items-center gap-2 text-[12px] text-muted-foreground">
                      <CheckCircle2 className="h-3.5 w-3.5 text-primary" /> {t}
                    </li>
                  ))}
                </ul>
              </aside>
            </div>
          </div>
        </section>

        <div className="mx-auto w-full max-w-6xl px-4 pt-10 sm:px-6">
          <LocalPageSeo
            path={`/cities/${city}/industries/${industry}`}
            title={`نرم‌افزار اجاره ${industryData.name} در ${cityData.name}`}
            description={`سیستم مدیریت اجاره ${industryData.name} در ${cityData.name} با رزرو، قرارداد، ودیعه و تعمیرات.`}
            cityName={cityData.name}
            province={cityData.province}
            industryName={industryData.name}
            faqs={faqs}
            keyFacts={keyFacts}
            relatedLinks={relatedLinks}
          />
        </div>

        {/* ماژول‌های پیشنهادی */}
        <section className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 sm:py-16" aria-labelledby="ci-modules">
          <span className="v86-pill">ماژول‌های این حوزه</span>
          <h2 id="ci-modules" className="mt-3 text-2xl font-black tracking-tight text-foreground sm:text-3xl">
            برای {industryData.name} چه ماژول‌هایی لازم است؟
          </h2>
          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {(industryFull?.recommendedModules ?? []).map((m, i) => {
              const Icon = Object.values(MODULE_ICON)[i % Object.values(MODULE_ICON).length];
              return (
                <div key={m} className="flex items-start gap-3 rounded-2xl border border-border/70 bg-card p-4 shadow-sm">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Icon className="h-4.5 w-4.5" />
                  </span>
                  <span className="text-sm font-semibold leading-6 text-foreground">{m}</span>
                </div>
              );
            })}
          </div>
        </section>

        {/* محتوای بلند */}
        {longform.length > 0 && (
          <section className="mx-auto w-full max-w-4xl px-4 pb-14 sm:px-6">
            <article className="space-y-10">
              {longform.map((section, si) => (
                <section key={si} aria-labelledby={`ci-sec-${si}`}>
                  <h2 id={`ci-sec-${si}`} className="mb-4 text-xl font-extrabold leading-snug text-foreground sm:text-2xl">
                    {interpolateBrand(section.heading, brand)}
                  </h2>
                  <div className="space-y-3">
                    {section.paragraphs?.map((p, pi) => (
                      <p key={pi} className="text-sm leading-8 text-foreground/80 sm:text-base sm:leading-9">
                        {interpolateBrand(p, brand)}
                      </p>
                    ))}
                  </div>
                  {section.bullets && (
                    <ul className="mt-4 space-y-2.5 rounded-2xl border border-border/60 bg-muted/25 p-4 sm:p-5">
                      {section.bullets.map((b, bi) => (
                        <li key={bi} className="flex gap-2 text-sm leading-7 text-foreground/85">
                          <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-primary" />
                          <span>{interpolateBrand(b, brand)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {section.html && (
                    <div
                      className="blog-content mt-4 text-[15px] leading-8 text-foreground/90 sm:text-base sm:leading-9"
                      dangerouslySetInnerHTML={{ __html: interpolateBrand(section.html, brand) }}
                    />
                  )}
                </section>
              ))}
            </article>
          </section>
        )}

        {/* چرخهٔ کار */}
        <section className="border-y border-border/60 bg-muted/25" aria-labelledby="ci-flow">
          <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
            <h2 id="ci-flow" className="text-2xl font-black tracking-tight text-foreground sm:text-3xl">
              از رزرو تا بازگشت ودیعه، در پنج قدم
            </h2>
            <ol className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {workflow.map((w, i) => (
                <li key={w.title} className="relative rounded-2xl border border-border/70 bg-card p-4 shadow-sm">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-sm font-black text-primary">
                    {i + 1}
                  </span>
                  <h3 className="mt-3 text-sm font-extrabold text-foreground">{w.title}</h3>
                  <p className="mt-1 text-[12px] leading-5 text-muted-foreground">{w.desc}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* بانک‌ها */}
        <section className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6" aria-labelledby="ci-banks">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Landmark className="h-4.5 w-4.5" />
            </span>
            <div>
              <h2 id="ci-banks" className="text-lg font-extrabold text-foreground">
                بانک‌های رایج {industryData.name} در {cityData.name}
              </h2>
              <p className="text-[12px] text-muted-foreground">
                وصول اجاره‌بها، بازگشت ودیعه و تسویه‌ها در گردش مالی ثبت می‌شود.
              </p>
            </div>
          </div>
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {shownBanks.map((bank) => (
              <Link
                key={bank.slug}
                href={`${siteUrl}/cities/${city}/industries/${industry}/banks/${bank.slug}`}
                prefetch={false}
                className="group flex items-start gap-3 rounded-2xl border border-border/70 bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                  <Landmark className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold text-foreground">{bank.name}</span>
                  <span className="mt-1 block text-[11px] leading-5 text-muted-foreground">
                    مدیریت مالی {industryData.name} با اتصال به {bank.name} در {cityData.name}
                  </span>
                </span>
                <ChevronLeft className="mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:-translate-x-0.5 group-hover:text-primary" />
              </Link>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="mx-auto w-full max-w-4xl scroll-mt-24 px-4 pb-14 sm:px-6" aria-labelledby="ci-faq">
          <span className="v86-pill">پرسش‌های متداول</span>
          <h2 id="ci-faq" className="mt-3 text-2xl font-black tracking-tight text-foreground sm:text-3xl">
            پرسش‌های مدیران {industryData.name} در {cityData.name}
          </h2>
          <Accordion type="single" collapsible className="mt-6">
            {faqs.map((faq, i) => (
              <AccordionItem key={i} value={`ci-faq-${i}`}>
                <AccordionTrigger className="text-right text-sm font-semibold sm:text-[15px]">{faq.question}</AccordionTrigger>
                <AccordionContent className="text-sm leading-7 text-muted-foreground">{faq.answer}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>

        {/* CTA */}
        <section className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6">
          <div className="v86-gradient-border v86-glass-strong rounded-3xl p-6 text-center sm:p-10">
            <h2 className="text-2xl font-black tracking-tight text-foreground sm:text-3xl">
              {interpolateBrand(`${brand} را برای ${industryData.name} در ${cityData.name} رایگان تست کنید`, brand)}
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-muted-foreground">
              ۷ روز رایگان، مهاجرت رایگان از اکسل و پشتیبانی فارسی. بدون کارت بانکی.
            </p>
            <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
              <Link href="/#trial" prefetch={false} className="inline-flex items-center justify-center gap-2 rounded-2xl bg-primary px-7 py-3.5 text-sm font-bold text-primary-foreground shadow-lg transition-all hover:-translate-y-0.5">
                شروع رایگان
                <ArrowLeft className="h-4 w-4" />
              </Link>
              <Link href={`${siteUrl}/cities/${city}`} prefetch={false} className="inline-flex items-center justify-center gap-2 rounded-2xl border border-border bg-background/60 px-7 py-3.5 text-sm font-bold text-foreground transition-all hover:-translate-y-0.5">
                بازگشت به {cityData.name}
              </Link>
            </div>
          </div>
        </section>

        {/* لینک‌های داخلی */}
        <section className="border-t border-border/60 bg-muted/20">
          <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
            <h2 className="text-lg font-extrabold text-foreground">{industryData.name} در سایر شهرها</h2>
            <div className="mt-4 flex flex-wrap gap-2">
              {cities
                .filter((c) => c.slug !== cityData.slug)
                .slice(0, 10)
                .map((c) => (
                  <Link
                    key={c.slug}
                    href={`${siteUrl}/cities/${c.slug}/industries/${industry}`}
                    prefetch={false}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-border/70 bg-card px-3 py-2 text-xs font-semibold text-foreground transition-all hover:-translate-y-0.5 hover:border-primary/30"
                  >
                    <Building2 className="h-3.5 w-3.5 text-primary" />
                    {c.name}
                  </Link>
                ))}
            </div>
            <h3 className="mt-8 text-base font-extrabold text-foreground">سایر حوزه‌ها در {cityData.name}</h3>
            <div className="mt-3 flex flex-wrap gap-2">
              {industryInfos
                .filter((ind) => ind.slug !== industryData.slug)
                .map((ind) => (
                  <Link
                    key={ind.slug}
                    href={`${siteUrl}/cities/${city}/industries/${ind.slug}`}
                    prefetch={false}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-border/70 bg-card px-3 py-2 text-xs font-semibold text-foreground transition-all hover:-translate-y-0.5 hover:border-primary/30"
                  >
                    <Factory className="h-3.5 w-3.5 text-primary" />
                    {ind.name}
                  </Link>
                ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border/60 bg-card/60">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-muted-foreground sm:flex-row sm:px-6">
          <p>{brand} — سیستم مدیریت اجاره تجهیزات</p>
          <div className="flex items-center gap-4">
            <Link href={`${siteUrl}/cities/${city}`} prefetch={false} className="font-semibold text-primary hover:text-primary/80">{cityData.name}</Link>
            <Link href="/" prefetch={false} className="font-semibold text-primary hover:text-primary/80">صفحه اصلی</Link>
          </div>
        </div>
      </footer>

    </div>
  );
}
