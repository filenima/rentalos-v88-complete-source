import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  cities,
  industryInfos,
  getCityBySlug,
  type CityData,
  type IndustryInfo,
} from "@/lib/city-industry-data";
import { getBrandName, interpolateBrand, interpolateFaqs } from "@/lib/brand-interpolate";
import { generateFaqSchema, getSiteUrl, type FaqItem } from "@/lib/seo";
import { LocalPageSeo } from "@/components/seo/local-page-seo";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Building2,
  CheckCircle2,
  ChevronLeft,
  Clock3,
  Factory,
  Headset,
  MapPin,
  Sparkles,
  TrendingUp,
  Users,
  Wallet,
  Wrench,
  CalendarRange,
  FileSignature,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";

// PERF/SEO: ISR — اولین بازدید صفحه را می‌سازد و ۲۴ ساعت کش می‌شود.
// ۳۲۲ شهر در build به‌صورت کامل pre-render نمی‌شوند (سرور کم‌رم).
export const revalidate = 86400;
export const dynamicParams = true;

export async function generateStaticParams() {
  // v88: پیش‌ساخت «همهٔ شهرها» — روی سرور واقعی با RAM کافی؛ در محیط کم‌رم
  // همین سندباکس، صفحات با ISR (اولین بازدید) ساخته می‌شوند.
  return cities.map((c) => ({ city: c.slug }));
}

const INDUSTRY_ICON: Record<string, LucideIcon> = {
  construction: Building2,
  events: Sparkles,
  film: Factory,
  medical: ShieldCheck,
  industrial: Factory,
  power: Wrench,
  security: ShieldCheck,
  tools: Wrench,
  decoration: Factory,
  tents: Building2,
};

const INDUSTRY_HOOK: Record<string, string> = {
  construction: "تقویم پروژه‌ای، انتقال بین کارگاه‌ها و صورت‌وضعیت اجاره",
  events: "رزرو بسته‌ای، بارگیری/برگشت و ودیعهٔ هر شب",
  film: "چک‌لیست وضعیت تجهیز حساس و بیمهٔ اجاره",
  medical: "ردیابی دستگاه، سرویس دوره‌ای و قرارداد درمانی",
  industrial: "ساعت کارکرد، سرویس و هزینهٔ واقعی هر دستگاه",
  power: "سوخت، کارکرد و برنامهٔ تعمیرات ژنراتور",
  security: "رزرو بازه‌ای، نصب و جمع‌آوری مستند",
  tools: "ابزار کوچک، تحویل سریع و رسید امضاشده",
  decoration: "بستهٔ نمایشگاهی، حمل و بازگشت بدون خسارت",
  tents: "اجارهٔ بلندمدت، سررسید ودیعه و وضعیت سازه",
};

export async function generateMetadata({ params }: { params: Promise<{ city: string }> }): Promise<Metadata> {
  const siteUrl = await getSiteUrl();
  const { city } = await params;
  const cityData = getCityBySlug(city);
  if (!cityData) return { title: "شهر یافت نشد", description: "شهر موردنظر پیدا نشد." };
  const brand = await getBrandName();
  const title = interpolateBrand(`نرم‌افزار اجاره تجهیزات در ${cityData.name} | سیستم مدیریت اجاره`, brand);
  const description = interpolateBrand(
    `${brand} در ${cityData.name} — سیستم مدیریت اجاره تجهیزات با تقویم رزرو بدون دوبل‌رزرو، قرارداد و ودیعه، تحویل و بازگشت، تعمیرات و گزارش بهره‌وری ناوگان؛ ۷ روز رایگان، مهاجرت رایگان از اکسل و پشتیبانی محلی در ${cityData.name}.`,
    brand
  );
  const url = `${siteUrl}/cities/${cityData.slug}`;
  const ogImage = `${siteUrl}/api/og?title=${encodeURIComponent(title)}&type=city`;
  return {
    title,
    description,
    keywords: [
      `اجاره تجهیزات ${cityData.name}`,
      `نرم افزار اجاره تجهیزات ${cityData.name}`,
      `سیستم مدیریت اجاره ${cityData.name}`,
      `رزرو تجهیزات ${cityData.name}`,
      `مدیریت اجاره ${cityData.province}`,
      cityData.name,
      brand,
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

export default async function CityPage({ params }: { params: Promise<{ city: string }> }) {
  const siteUrl = await getSiteUrl();
  const { city } = await params;
  const cityData = getCityBySlug(city);
  if (!cityData) notFound();
  const brand = await getBrandName();

  const pageUrl = `${siteUrl}/cities/${cityData.slug}`;
  const faqSchema = generateFaqSchema(
    interpolateFaqs(
      [
        {
          question: `نرم‌افزار اجاره تجهیزات در ${cityData.name} چگونه پشتیبانی می‌شود؟`,
          answer: `Rental OS کاملاً ابری است و نیازی به نصب یا سرور محلی در ${cityData.name} ندارد؛ پشتیبانی تلفنی ۰۷۱-۳۲۶۲۲۴۹۳ (۹ صبح تا ۹ شب)، تیکت و چت داخل برنامه در دسترس است و مهاجرت فهرست تجهیزات، مشتریان و قیمت‌ها از اکسل رایگان انجام می‌شود.`,
        },
        {
          question: `آیا رزرو تکراری (دوبل‌رزرو) در ${cityData.name} هم جلوگیری می‌شود؟`,
          answer: `بله؛ تقویم اجارهٔ Rental OS بازهٔ هر تجهیز را قفل می‌کند و اگر دستگاهی در بازهٔ درخواستی مشغول باشد، سیستم هشدار تعارض می‌دهد — برای شرکت‌های اجاره‌ای ${cityData.name} همانند همهٔ شهرها، بدون تفاوت فنی.`,
        },
        {
          question: `قیمت و دورهٔ آزمایشی سیستم اجاره تجهیزات چقدر است؟`,
          answer: `تریال ۷ روزهٔ رایگان بدون نیاز به کارت بانکی در دسترس است و همهٔ ماژول‌ها (رزرو، قرارداد، ودیعه، تحویل و تعمیرات) باز است. پلن‌های شروع ۱٫۹م، رشد ۳٫۹م، سازمانی ۷٫۹م و اختصاصی از ۱۴٫۹م تومان در ماه است و پرداخت یک‌جا، اقساطی یا مرحله‌ای سالانه ممکن است.`,
        },
        {
          question: `برای صنایع مختلف در ${cityData.name} ماژول جداگانه دارید؟`,
          answer: `بله؛ ۱۰ حوزهٔ اجاره (ساختمانی، مجالس و رویداد، فیلم‌برداری، پزشکی، صنعتی، ژنراتور، نظارت تصویری، ابزار، نمایشگاهی و سازه‌های موقت) هرکدام صفحهٔ اختصاصی شهر دارند و ماژول‌های مربوط (مثل چک‌لیست تجهیز حساس یا ساعت کارکرد ژنراتور) در همان صفحه توضیح داده شده‌اند.`,
        },
      ],
      brand
    )
  );

  const features: { icon: LucideIcon; title: string; desc: string }[] = [
    { icon: CalendarRange, title: "تقویم اجارهٔ بدون تعارض", desc: "بازهٔ هر تجهیز قفل می‌شود؛ دوبل‌رزرو از ریشه حذف است." },
    { icon: FileSignature, title: "قرارداد و ودیعه", desc: "قرارداد چاپی، رسید ودیعه و یادآوری سررسید چک تضمین." },
    { icon: Wrench, title: "تعمیرات و نگهداری", desc: "ثبت هزینه و سرویس روی همان دستگاه؛ سود واقعی هر تجهیز." },
    { icon: TrendingUp, title: "بهره‌وری ناوگان", desc: "نرخ استفاده و بازگشت سرمایهٔ هر دستگاه، با عدد." },
    { icon: Users, title: "مشتریان و طلب‌ها", desc: "سابقهٔ اجاره، ماندهٔ حساب و وصولی هر مشتری در یک صفحه." },
    { icon: Wallet, title: "مالی اجاره", desc: "اجاره‌بها، ودیعه، خسارت و تسویه در گردش مالی." },
  ];

  const keyFacts = [
    { label: "شهر", value: `${cityData.name} — استان ${cityData.province}` },
    { label: "حوزه‌های پرتقاضا", value: (cityData.topIndustries ?? []).slice(0, 3).join("، ") },
    { label: "شروع", value: "۷ روز رایگان، بدون کارت بانکی" },
    { label: "مهاجرت", value: "رایگان از اکسل، معمولاً کمتر از یک هفته" },
    { label: "پشتیبانی", value: "تلفنی ۰۷۱-۳۲۶۲۲۴۹۳، تیکت و چت" },
    { label: "استقرار", value: "ابری؛ بدون نصب و بدون سرور" },
  ];

  const sameProvince = cities.filter((c) => c.province === cityData.province && c.slug !== cityData.slug);
  const popular = cities.filter((c) => c.slug !== cityData.slug).slice(0, 12);

  const relatedLinks = [
    { href: `${siteUrl}/cities`, label: "همهٔ شهرهای ایران", hint: `${cities.length} شهر با پوشش ۳۱ استان` },
    { href: `${siteUrl}/industries`, label: "راهنمای صنعت‌به‌صنعت اجاره", hint: "۱۰ حوزهٔ تخصصی" },
    { href: `${siteUrl}/compare-plans`, label: "مقایسهٔ پلن‌ها و قیمت", hint: "شروع، رشد، سازمانی و اختصاصی" },
    { href: `${siteUrl}/roi-calculator`, label: "ماشین‌حساب بازگشت سرمایه", hint: "بهره‌وری هر دستگاه" },
    ...sameProvince.slice(0, 4).map((c) => ({ href: `${siteUrl}/cities/${c.slug}`, label: `اجاره تجهیزات ${c.name}`, hint: `استان ${c.province}` })),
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
            <Link
              href="/#pricing"
              prefetch={false}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-primary-foreground shadow-md transition-all hover:-translate-y-0.5"
            >
              شروع رایگان
              <ChevronLeft className="h-3.5 w-3.5" />
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* ---------- هیرو ---------- */}
        <section className="v86-mesh relative overflow-hidden border-b border-border/60">
          <div className="v86-grid-bg absolute inset-0" aria-hidden />
          <div className="relative mx-auto w-full max-w-6xl px-4 pb-14 pt-12 sm:px-6 sm:pb-20 sm:pt-16">
            <nav aria-label="مسیر" className="mb-6 flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
              <Link href="/" prefetch={false} className="transition-colors hover:text-foreground">خانه</Link>
              <ChevronLeft className="h-3 w-3" />
              <Link href="/cities" prefetch={false} className="transition-colors hover:text-foreground">شهرها</Link>
              <ChevronLeft className="h-3 w-3" />
              <span className="font-medium text-foreground">{cityData.name}</span>
            </nav>

            <div className="grid items-center gap-10 lg:grid-cols-[1.15fr_0.85fr]">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="v86-pill">
                    <MapPin className="h-3.5 w-3.5" />
                    استان {cityData.province}
                  </span>
                  <span className="v86-pill">
                    <BadgeCheck className="h-3.5 w-3.5" />
                    پشتیبانی محلی
                  </span>
                </div>
                <h1 className="mt-5 text-3xl font-black leading-[1.2] tracking-tight text-foreground sm:text-4xl lg:text-[2.75rem]">
                  نرم‌افزار اجاره تجهیزات در{" "}
                  <span className="v86-gradient-text">{cityData.name}</span>
                </h1>
                <p className="mt-4 max-w-2xl text-[15px] leading-8 text-muted-foreground sm:text-lg sm:leading-9">
                  {interpolateBrand(
                    `Rental OS برای شرکت‌های اجاره‌ای ${cityData.name} — تقویم رزرو بدون دوبل‌رزرو، قرارداد و ودیعه، تحویل و بازگشت، تعمیرات و گزارش بهره‌وری ناوگان؛ همه در یک سیستم ابری فارسی.`,
                    brand
                  )}
                </p>

                <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
                  <Link
                    href="/#trial"
                    prefetch={false}
                    className="inline-flex items-center justify-center gap-2 rounded-2xl bg-primary px-6 py-3.5 text-sm font-bold text-primary-foreground shadow-lg transition-all hover:-translate-y-0.5 hover:shadow-xl"
                  >
                    ۷ روز تست رایگان
                    <ArrowLeft className="h-4 w-4" />
                  </Link>
                  <Link
                    href={`${siteUrl}/cities/${cityData.slug}/industries/${industryInfos[0].slug}`}
                    prefetch={false}
                    className="inline-flex items-center justify-center gap-2 rounded-2xl border border-border bg-card/70 px-6 py-3.5 text-sm font-bold text-foreground backdrop-blur transition-all hover:-translate-y-0.5 hover:border-primary/40"
                  >
                    دیدن صنایع {cityData.name}
                  </Link>
                </div>

                <ul className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    { v: "۷ روز", l: "تست رایگان" },
                    { v: "۰", l: "هزینهٔ مهاجرت" },
                    { v: "۲۴/۷", l: "دسترسی ابری" },
                    { v: "۱۰", l: "حوزهٔ اجاره" },
                  ].map((s) => (
                    <li key={s.l} className="rounded-xl border border-border/70 bg-card/70 p-3 text-center backdrop-blur">
                      <span className="block text-lg font-black text-primary">{s.v}</span>
                      <span className="block text-[11px] font-medium text-muted-foreground">{s.l}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* کارت شناور قابل‌اعتماد */}
              <aside className="v86-glass-strong rounded-3xl p-5 sm:p-6">
                <div className="flex items-center gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Building2 className="h-4.5 w-4.5" />
                  </span>
                  <div>
                    <p className="text-sm font-extrabold text-foreground">{cityData.name} در یک نگاه</p>
                    <p className="text-[11px] text-muted-foreground">برای تصمیم‌گیری سریع</p>
                  </div>
                </div>
                <dl className="mt-4 space-y-3">
                  {keyFacts.slice(0, 3).map((f) => (
                    <div key={f.label} className="rounded-xl border border-border/60 bg-background/50 p-3">
                      <dt className="text-[11px] font-bold text-muted-foreground">{f.label}</dt>
                      <dd className="mt-1 text-[13px] font-semibold leading-6 text-foreground">{f.value}</dd>
                    </div>
                  ))}
                </dl>
                <Link
                  href={`${siteUrl}/cities/${cityData.slug}/industries/${(cityData.topIndustries?.[0] ?? "").includes("ساختمان") ? "construction" : "events"}`}
                  prefetch={false}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-bold text-primary-foreground transition-colors hover:bg-primary/90"
                >
                  راهنمای اختصاصی {cityData.name}
                  <ChevronLeft className="h-4 w-4" />
                </Link>
                <p className="mt-3 text-center text-[11px] leading-5 text-muted-foreground">
                  بدون کارت بانکی • لغو هر زمان • داده‌های شما همیشه متعلق به شماست
                </p>
              </aside>
            </div>
          </div>
        </section>

        {/* ---------- خلاصهٔ سریع (GEO) ---------- */}
        <div className="mx-auto w-full max-w-6xl px-4 pt-10 sm:px-6">
          <LocalPageSeo
            path={`/cities/${cityData.slug}`}
            title={`نرم‌افزار اجاره تجهیزات در ${cityData.name}`}
            description={`سیستم مدیریت اجاره تجهیزات برای شرکت‌های ${cityData.name}: رزرو، قرارداد، ودیعه، تحویل و تعمیرات با پشتیبانی محلی.`}
            cityName={cityData.name}
            province={cityData.province}
            faqs={
              interpolateFaqs(
                [
                  {
                    question: `نرم‌افزار اجاره تجهیزات در ${cityData.name} چگونه پشتیبانی می‌شود؟`,
                    answer: "ابری است، بدون نصب؛ پشتیبانی تلفنی ۰۷۱-۳۲۶۲۲۴۹۳، تیکت و چت.",
                  },
                  {
                    question: `آیا رزرو تکراری در ${cityData.name} جلوگیری می‌شود؟`,
                    answer: "بله؛ تقویم اجاره بازهٔ هر تجهیز را قفل و تعارض را هشدار می‌دهد.",
                  },
                ],
                brand
              ) as FaqItem[]
            }
            keyFacts={keyFacts}
            relatedLinks={relatedLinks}
          />
        </div>

        {/* ---------- امکانات ---------- */}
        <section className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 sm:py-20" aria-labelledby="city-features">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <span className="v86-pill">امکانات</span>
              <h2 id="city-features" className="mt-3 text-2xl font-black tracking-tight text-foreground sm:text-3xl">
                همهٔ چرخهٔ اجاره، در یک سیستم
              </h2>
            </div>
            <p className="max-w-md text-sm leading-7 text-muted-foreground">
              از لحظه‌ای که مشتری تماس می‌گیرد تا لحظه‌ای که ودیعه برمی‌گردد — بدون اکسل، بدون دوباره‌کاری.
            </p>
          </div>
          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <article key={f.title} className="group rounded-2xl border border-border/70 bg-card p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-primary/30 hover:shadow-lg">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                  <f.icon className="h-5 w-5" />
                </span>
                <h3 className="mt-3 text-[15px] font-extrabold text-foreground">{f.title}</h3>
                <p className="mt-1.5 text-[13px] leading-6 text-muted-foreground">{f.desc}</p>
              </article>
            ))}
          </div>
        </section>

        {/* ---------- صنایع ---------- */}
        <section className="border-y border-border/60 bg-muted/25" aria-labelledby="city-industries">
          <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <span className="v86-pill">۱۰ حوزه</span>
                <h2 id="city-industries" className="mt-3 text-2xl font-black tracking-tight text-foreground sm:text-3xl">
                  اجارهٔ چه تجهیزاتی در {cityData.name}؟
                </h2>
              </div>
              <p className="max-w-md text-sm leading-7 text-muted-foreground">
                هر حوزه صفحهٔ اختصاصی با راهنمای ماژول‌ها، چک‌لیست و مثال‌های همان بازار دارد.
              </p>
            </div>
            <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {industryInfos.map((ind) => {
                const Icon = INDUSTRY_ICON[ind.slug] ?? Factory;
                return (
                  <Link
                    key={ind.slug}
                    href={`${siteUrl}/cities/${cityData.slug}/industries/${ind.slug}`}
                    prefetch={false}
                    className="group flex items-start gap-3 rounded-2xl border border-border/70 bg-card p-4 transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/8 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-extrabold text-foreground">{ind.name}</span>
                      <span className="mt-1 block text-[12px] leading-5 text-muted-foreground">
                        {INDUSTRY_HOOK[ind.slug] ?? "ماژول‌های تخصصی این حوزه"}
                      </span>
                    </span>
                    <ChevronLeft className="mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:-translate-x-0.5 group-hover:text-primary" />
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

        {/* ---------- محتوای بلند ---------- */}
        {cityData.longform && (
          <section className="mx-auto w-full max-w-4xl px-4 py-14 sm:px-6 sm:py-20">
            <article
              className="blog-content text-[15px] leading-8 text-foreground/90 sm:text-base sm:leading-9"
              dangerouslySetInnerHTML={{ __html: interpolateBrand(cityData.longform, brand) }}
            />
          </section>
        )}

        {/* ---------- مقایسه ---------- */}
        <section className="mx-auto w-full max-w-6xl px-4 pb-14 sm:px-6 sm:pb-20" aria-labelledby="city-compare">
          <h2 id="city-compare" className="text-2xl font-black tracking-tight text-foreground sm:text-3xl">
            اکسل در برابر {brand} در {cityData.name}
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-7 text-muted-foreground">
            مقایسهٔ واقعی برای شرکت اجاره‌ای که چند اپراتور و چند ده دستگاه دارد.
          </p>
          <div className="mt-6 overflow-hidden rounded-2xl border border-border/70">
            <table className="w-full min-w-[640px] text-right text-[13px]">
              <thead className="bg-primary/8">
                <tr>
                  <th className="px-4 py-3 font-extrabold text-foreground">مورد</th>
                  <th className="px-4 py-3 font-extrabold text-muted-foreground">اکسل و دفتر</th>
                  <th className="px-4 py-3 font-extrabold text-primary">{brand}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {[
                  ["رزرو هم‌زمان", "دوبل‌رزرو و قول تکراری", "قفل بازه + هشدار تعارض"],
                  ["ودیعه و چک", "یادآوری دستی/فراموشی", "سررسید خودکار و رسید"],
                  ["وضعیت تجهیز", "عکس در گالری موبایل", "چک‌لیست و عکس روی همان رزرو"],
                  ["تعمیرات", "هزینهٔ پراکنده", "ثبت روی دستگاه و اثر روی سود"],
                  ["گزارش بهره‌وری", "حدس و گمان", "نرخ استفاده و بازگشت سرمایه"],
                  ["دسترسی تیم", "یک فایل، یک نفر", "چند کاربر، چند شعبه، هم‌زمان"],
                ].map((row) => (
                  <tr key={row[0]}>
                    <td className="px-4 py-3 font-semibold text-foreground">{row[0]}</td>
                    <td className="px-4 py-3 text-muted-foreground">{row[1]}</td>
                    <td className="px-4 py-3 font-semibold text-primary">{row[2]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* ---------- سوالات متداول ---------- */}
        <section className="mx-auto w-full max-w-4xl px-4 pb-14 sm:px-6 sm:pb-20" aria-labelledby="city-faq">
          <span className="v86-pill">سوالات متداول</span>
          <h2 id="city-faq" className="mt-3 text-2xl font-black tracking-tight text-foreground sm:text-3xl">
            پرسش‌های مدیران اجاره‌ای {cityData.name}
          </h2>
          <Accordion type="single" collapsible className="mt-6">
            {interpolateFaqs(
              [
                {
                  question: `نرم‌افزار اجاره تجهیزات در ${cityData.name} چگونه پشتیبانی می‌شود؟`,
                  answer: `Rental OS کاملاً ابری است و نیازی به نصب یا سرور محلی در ${cityData.name} ندارد؛ پشتیبانی تلفنی ۰۷۱-۳۲۶۲۲۴۹۳ (۹ صبح تا ۹ شب)، تیکت و چت داخل برنامه در دسترس است و مهاجرت فهرست تجهیزات، مشتریان و قیمت‌ها از اکسل رایگان انجام می‌شود.`,
                },
                {
                  question: `آیا رزرو تکراری (دوبل‌رزرو) در ${cityData.name} هم جلوگیری می‌شود؟`,
                  answer: `بله؛ تقویم اجارهٔ Rental OS بازهٔ هر تجهیز را قفل می‌کند و اگر دستگاهی در بازهٔ درخواستی مشغول باشد، سیستم هشدار تعارض می‌دهد.`,
                },
                {
                  question: `قیمت و دورهٔ آزمایشی سیستم اجاره تجهیزات چقدر است؟`,
                  answer: `تریال ۷ روزهٔ رایگان بدون نیاز به کارت بانکی؛ پلن‌ها از ۱٫۹ میلیون تومان در ماه شروع می‌شوند.`,
                },
              ],
              brand
            ).map((faq, i) => (
              <AccordionItem key={i} value={`city-${i}`}>
                <AccordionTrigger className="text-right text-sm font-semibold sm:text-[15px]">{faq.question}</AccordionTrigger>
                <AccordionContent className="text-sm leading-7 text-muted-foreground">{faq.answer}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>

        {/* ---------- CTA ---------- */}
        <section className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6">
          <div className="v86-gradient-border v86-glass-strong rounded-3xl p-6 text-center sm:p-10">
            <h2 className="text-2xl font-black tracking-tight text-foreground sm:text-3xl">
              {interpolateBrand(`همین امروز اجاره‌های ${cityData.name} را منظم کنید`, brand)}
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-muted-foreground">
              ۷ روز رایگان، مهاجرت رایگان از اکسل و پشتیبانی فارسی. بدون کارت بانکی و بدون تعهد.
            </p>
            <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
              <Link href="/#trial" prefetch={false} className="inline-flex items-center justify-center gap-2 rounded-2xl bg-primary px-7 py-3.5 text-sm font-bold text-primary-foreground shadow-lg transition-all hover:-translate-y-0.5">
                شروع رایگان
                <ArrowLeft className="h-4 w-4" />
              </Link>
              <Link href="/compare-plans" prefetch={false} className="inline-flex items-center justify-center gap-2 rounded-2xl border border-border bg-background/60 px-7 py-3.5 text-sm font-bold text-foreground transition-all hover:-translate-y-0.5">
                مقایسهٔ پلن‌ها
              </Link>
            </div>
          </div>
        </section>

        {/* ---------- سایر شهرها ---------- */}
        <section className="border-t border-border/60 bg-muted/20" aria-labelledby="other-cities">
          <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
            <h2 id="other-cities" className="text-lg font-extrabold text-foreground">
              سایر شهرهای استان {cityData.province}
            </h2>
            <div className="mt-4 flex flex-wrap gap-2">
              {sameProvince.length > 0 ? (
                sameProvince.slice(0, 16).map((c) => (
                  <Link
                    key={c.slug}
                    href={`${siteUrl}/cities/${c.slug}`}
                    prefetch={false}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-border/70 bg-card px-3 py-2 text-xs font-semibold text-foreground transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-sm"
                  >
                    <MapPin className="h-3.5 w-3.5 text-primary" />
                    {c.name}
                  </Link>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">شهر دیگری در این استان ثبت نشده است.</p>
              )}
            </div>
            <h3 className="mt-8 text-base font-extrabold text-foreground">پرتقاضاترین شهرها</h3>
            <div className="mt-3 flex flex-wrap gap-2">
              {popular.map((c) => (
                <Link
                  key={c.slug}
                  href={`${siteUrl}/cities/${c.slug}`}
                  prefetch={false}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border/70 bg-card px-3 py-2 text-xs font-semibold text-foreground transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-sm"
                >
                  <Building2 className="h-3.5 w-3.5 text-primary" />
                  {c.name}
                </Link>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border/60 bg-card/60">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-muted-foreground sm:flex-row sm:px-6">
          <p>
            {brand} — سیستم مدیریت اجاره تجهیزات | {cityData.name}
          </p>
          <div className="flex items-center gap-4">
            <Link href="/cities" prefetch={false} className="font-semibold text-primary hover:text-primary/80">همهٔ شهرها</Link>
            <Link href="/" prefetch={false} className="font-semibold text-primary hover:text-primary/80">صفحه اصلی</Link>
          </div>
        </div>
      </footer>

    </div>
  );
}
