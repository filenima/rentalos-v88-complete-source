import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Check, CircleDashed, Sparkles } from "lucide-react";
import { getBrandName } from "@/lib/brand-interpolate";
import { getSiteUrl } from "@/lib/seo";
import { SERVICES, type ServiceSlug } from "@/lib/services-content";
import {
  ServicesHeader,
  ServicesFooter,
  ServiceBreadcrumb,
  ServiceHero,
  DiasporaSection,
  OtherServices,
  BlogGuidesSection,
  TrialCtaBand,
  LeadFormSection,
} from "@/components/services/page-chrome";
import { ServiceLeadForm } from "@/components/services/lead-form";

export const revalidate = 86400;
export const dynamicParams = false;

export function generateStaticParams() {
  return (Object.keys(SERVICES) as ServiceSlug[]).map((slug) => ({ slug }));
}

const SLUGS = new Set(Object.keys(SERVICES));

function getService(slug: string) {
  return SLUGS.has(slug) ? (SERVICES[slug as ServiceSlug] as typeof SERVICES["seo"]) : null;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const service = getService(slug);
  if (!service) return { title: "سرویس یافت نشد" };
  const siteUrl = await getSiteUrl();
  const brand = await getBrandName();
  const title = service.faName;
  return {
    title,
    description: service.faOneLiner,
    alternates: { canonical: `${siteUrl}/services/${slug}` },
    openGraph: { title, description: service.faOneLiner, url: `${siteUrl}/services/${slug}`, type: "website", locale: "fa_IR" },
    robots: { index: true, follow: true },
  };
}

export default async function ServiceDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const service = getService(slug);
  if (!service) notFound();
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
          title={service.faName}
          description={service.faOneLiner}
          primaryCta={
            <a
              href="#lead-form"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-7 text-sm font-extrabold text-white shadow-lg shadow-emerald-500/25 transition-all hover:-translate-y-0.5 hover:bg-emerald-400"
            >
              درخواست مشاورهٔ این سرویس
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </a>
          }
          secondaryCta={
            <Link
              href="/services"
              prefetch={false}
              className="inline-flex h-12 items-center justify-center rounded-xl border border-white/15 bg-white/[0.04] px-7 text-sm font-bold text-white backdrop-blur-sm transition-all hover:border-white/30 hover:bg-white/[0.08]"
            >
              همهٔ خدمات رشد
            </Link>
          }
          stats={[
            { value: service.priceFromFa, label: "شروع سرمایه‌گذاری" },
            { value: service.priceNoteFa, label: "شرایط پرداخت" },
            { value: "جلسهٔ ۱۵ دقیقه‌ای", label: "مشاورهٔ اول رایگان" },
          ]}
        />

        {/* مزایا + فرایند */}
        <section className="bg-background">
          <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
            <ServiceBreadcrumb
              locale="fa"
              items={[{ label: "خدمات رشد", href: "/services" }, { label: service.faName }]}
            />

            <div className="mt-10 grid gap-10 lg:grid-cols-2">
              {/* مزایا */}
              <div>
                <h2 className="text-xl font-black tracking-tight text-foreground sm:text-2xl">
                  چه چیزی تحویل می‌گیرید؟
                </h2>
                <ul className="mt-5 space-y-3">
                  {service.faBenefits.map((b) => (
                    <li
                      key={b}
                      className="flex items-start gap-3 rounded-2xl border border-border bg-card p-4 text-[13.5px] leading-7 text-foreground/90"
                    >
                      <Check className="mt-1 h-4.5 w-4.5 shrink-0 text-emerald-600" aria-hidden="true" />
                      {b}
                    </li>
                  ))}
                </ul>
              </div>

              {/* فرایند همکاری */}
              <div>
                <h2 className="text-xl font-black tracking-tight text-foreground sm:text-2xl">
                  مسیر همکاری، قدم‌به‌قدم
                </h2>
                <ol className="mt-5 space-y-3">
                  {service.faProcess.map((step, i) => (
                    <li
                      key={step}
                      className="flex items-start gap-3 rounded-2xl border border-border bg-muted/30 p-4 text-[13.5px] font-semibold leading-7 text-foreground/90"
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-[13px] font-black text-emerald-700">
                        {["۱", "۲", "۳", "۴"][i] ?? i + 1}
                      </span>
                      {step}
                    </li>
                  ))}
                </ol>
                <p className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[12px] leading-6 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                  <CircleDashed className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  {service.priceNoteFa} — همهٔ قیمت‌ها قبل از شروع، مکتوب و شفاف اعلام می‌شوند.
                </p>
              </div>
            </div>
          </div>
        </section>

        <BlogGuidesSection locale="fa" service={slug as ServiceSlug} />
        <DiasporaSection locale="fa" altPath={`/en/services/${slug}`} />
        <OtherServices locale="fa" current={slug as ServiceSlug} />
        <TrialCtaBand
          locale="fa"
          title="سؤال دارید؟ ۱۵ دقیقه رایگان صحبت کنیم"
          description="بدون تعهد فروش — وضعیت فعلی شما را می‌بینیم و اگر این سرویس برایتان اقتصادی نیست، صادقانه می‌گوییم."
        />
        <LeadFormSection
          locale="fa"
          title={`درخواست «${service.faName}»`}
          description="فرم را پر کنید؛ کارشناس ما تا پایان امروزِ کاری تماس می‌گیرد و جزئیات و قیمت دقیق را پس از دیدن وضعیت شما اعلام می‌کند."
          form={<ServiceLeadForm topic={service.faName} />}
        />
      </main>

      <ServicesFooter brand={brand} locale="fa" />
    </div>
  );
}
