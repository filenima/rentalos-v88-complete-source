import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Check, PenTool, Search, Target, Magnet, Sparkles } from "lucide-react";
import { getBrandName } from "@/lib/brand-interpolate";
import { getSiteUrl } from "@/lib/seo";
import { SERVICES, type ServiceSlug } from "@/lib/services-content";
import {
  ServicesHeader,
  ServicesFooter,
  ServiceBreadcrumb,
  ServiceHero,
  DiasporaSection,
  TrialCtaBand,
} from "@/components/services/page-chrome";
import { ServiceLeadForm } from "@/components/services/lead-form";

export const revalidate = 86400;

const SERVICE_ICONS: Record<ServiceSlug, typeof PenTool> = {
  "web-design": PenTool,
  seo: Search,
  "google-ads": Target,
  "lead-generation": Magnet,
};

export async function generateMetadata(): Promise<Metadata> {
  const siteUrl = await getSiteUrl();
  const brand = await getBrandName();
  const title = "خدمات رشد کسب‌وکارهای اجاره";
  const description =
    "طراحی وب‌سایت شرکت اجاره، سئوی تخصصی اجاره تجهیزات، تبلیغات گوگل و قیف جذب مشتری — چهار سرویس مکمل نرم‌افزار اجارهٔ رنتال، با تیم فارسی‌زبان و پشتیبانی دیاسپورا.";
  return {
    title,
    description,
    alternates: { canonical: `${siteUrl}/services` },
    openGraph: { title, description, url: `${siteUrl}/services`, type: "website", locale: "fa_IR" },
    robots: { index: true, follow: true },
  };
}

export default async function ServicesHubPage() {
  const brand = await getBrandName();

  return (
    <div dir="rtl" className="min-h-screen bg-background">
      <ServicesHeader brand={brand} locale="fa" />

      <main>
        <ServiceHero
          badge={
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3.5 py-1.5 text-xs font-bold text-emerald-300">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              خدمات رشد {brand}
            </span>
          }
          title={
            <>
              نرم‌افزار اجاره دارید؛ حالا <span className="text-emerald-300">مشتری</span> هم می‌خواهید.
            </>
          }
          description={
            <>
              چهار سرویس ما دنده‌های یک موتور واحدند: سایت می‌سازد، سئو مشتری می‌آورد، تبلیغات گوگل شتاب می‌دهد و
              قیف لید، درخواست‌ها را به قرارداد می‌رساند. همه با همان دانشی که خود {brand} را ساخته — نه آژانس
              عمومی.
            </>
          }
          primaryCta={
            <a
              href="#lead-form"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-7 text-sm font-extrabold text-white shadow-lg shadow-emerald-500/25 transition-all hover:-translate-y-0.5 hover:bg-emerald-400"
            >
              مشاورهٔ رایگان
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </a>
          }
          secondaryCta={
            <Link
              href="/#pricing"
              prefetch={false}
              className="inline-flex h-12 items-center justify-center rounded-xl border border-white/15 bg-white/[0.04] px-7 text-sm font-bold text-white backdrop-blur-sm transition-all hover:border-white/30 hover:bg-white/[0.08]"
            >
              اول نرم‌افزار را امتحان کنید — ۷ روز رایگان
            </Link>
          }
          stats={[
            { value: "۴ سرویس", label: "از سایت تا قرارداد امضاشده" },
            { value: "۲ تا ۴ هفته", label: "تحویل وب‌سایت شرکت اجاره" },
            { value: "دوزبانه", label: "فارسی + انگلیسی (دیاسپورا)" },
          ]}
        />

        {/* فهرست خدمات */}
        <section className="bg-background">
          <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
            <ServiceBreadcrumb locale="fa" items={[{ label: "خدمات رشد" }]} />
            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              {(Object.keys(SERVICES) as ServiceSlug[]).map((slug) => {
                const s = SERVICES[slug];
                const Icon = SERVICE_ICONS[slug];
                return (
                  <Link
                    key={slug}
                    href={`/services/${slug}`}
                    prefetch={false}
                    className="group flex h-full flex-col rounded-2xl border border-border bg-card p-6 transition-all hover:-translate-y-1 hover:border-emerald-500/40 hover:shadow-xl hover:shadow-emerald-500/5"
                  >
                    <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 transition-colors group-hover:bg-emerald-500 group-hover:text-white">
                      <Icon className="h-6 w-6" aria-hidden="true" />
                    </span>
                    <h2 className="mt-4 text-lg font-extrabold text-foreground transition-colors group-hover:text-teal-700">
                      {s.faName}
                    </h2>
                    <p className="mt-2 flex-1 text-[13.5px] leading-7 text-muted-foreground">{s.faOneLiner}</p>
                    <div className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-4">
                      <span className="text-[12px] font-bold text-emerald-700">{s.priceFromFa}</span>
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600">
                        جزئیات
                        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>

            {/* چرا رنتال و نه آژانس عمومی */}
            <div className="mt-14 rounded-3xl border border-emerald-500/20 bg-gradient-to-l from-emerald-500/[.06] via-card to-teal-500/[.04] p-6 sm:p-9">
              <h2 className="text-xl font-black tracking-tight text-foreground sm:text-2xl">
                چرا خدمات رشد را از یک شرکت «اجاره» بگیرید؟
              </h2>
              <div className="mt-5 grid gap-4 sm:grid-cols-3">
                {[
                  {
                    t: "بازار را از درون می‌شناسیم",
                    d: "صفحات شهر×صنعت، کلیدواژه‌های واقعی «اجاره + تجهیز + شهر» و چرخهٔ قرارداد اجاره — روزی هم با آن زندگی می‌کنیم.",
                  },
                  {
                    t: "هم‌راستا با نرم‌افزار",
                    d: "سایت و قیف لید مستقیم به تقویم رزرو و CRM نرم‌افزار اجاره وصل می‌شود — نه دو دنیای جدا.",
                  },
                  {
                    t: "قیمت شفاف و مرحله‌ای",
                    d: "بازهٔ قیمت هر سرویس از قبل روشن است؛ پرداخت مرحله‌ای و بدون قرارداد اجباری بلندمدت.",
                  },
                ].map((x) => (
                  <div key={x.t} className="rounded-2xl border border-border bg-card p-5">
                    <p className="flex items-center gap-2 text-[14px] font-extrabold text-foreground">
                      <Check className="h-4.5 w-4.5 shrink-0 text-emerald-600" aria-hidden="true" />
                      {x.t}
                    </p>
                    <p className="mt-2 text-[12.5px] leading-6 text-muted-foreground">{x.d}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <DiasporaSection locale="fa" altPath="/en/services" />
        <TrialCtaBand
          locale="fa"
          title="اول نرم‌افزار را رایگان ببینید، بعد برای رشد تصمیم بگیرید"
          description="۷ روز تست کامل نرم‌افزار اجاره — بدون کارت بانکی. اگر راضی بودید، خدمات رشد را هم روی همان حساب فعال می‌کنیم."
        />

        {/* فرم لید */}
        <section id="lead-form" className="relative overflow-hidden bg-slate-950">
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            <div className="absolute -top-32 left-1/4 h-96 w-96 rounded-full bg-emerald-500/15 blur-3xl" />
            <div className="absolute -bottom-32 right-1/5 h-80 w-80 rounded-full bg-teal-500/10 blur-3xl" />
          </div>
          <div className="relative mx-auto grid w-full max-w-6xl gap-10 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[1fr_1.2fr] lg:items-start lg:gap-14 lg:px-8">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3.5 py-1.5 text-xs font-bold text-emerald-300">
                مشاورهٔ رایگان
              </span>
              <h2 className="mt-4 text-2xl font-extrabold leading-tight tracking-tight text-white sm:text-3xl">
                کدام سرویس برای شما درست است؟
              </h2>
              <p className="mt-4 text-sm leading-8 text-slate-300 sm:text-[15px]">
                فرم را پر کنید یا مستقیم پیام بدهید؛ در جلسهٔ ۱۵ دقیقه‌ای، وضعیت فعلی شما را می‌بینیم و صادقانه
                می‌گوییم کدام سرویس (یا هیچ‌کدام!) برای شما اقتصادی است.
              </p>
            </div>
            <ServiceLeadForm topic="صفحهٔ خدمات — انتخاب سرویس" />
          </div>
        </section>
      </main>

      <ServicesFooter brand={brand} locale="fa" />
    </div>
  );
}
