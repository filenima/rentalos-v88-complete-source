import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, PenTool, Search, Target, Magnet, Sparkles } from "lucide-react";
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

export const revalidate = 86400;

const SERVICE_ICONS: Record<ServiceSlug, typeof PenTool> = {
  "web-design": PenTool,
  seo: Search,
  "google-ads": Target,
  "lead-generation": Magnet,
};

export async function generateMetadata(): Promise<Metadata> {
  const siteUrl = await getSiteUrl();
  const title = "Growth Services for Rental Businesses | Rental OS";
  const description =
    "Rental-business website design, rental-industry SEO, Google Ads and lead-generation funnels — four services built by the team behind the Rental OS software, bilingual (Persian/English).";
  return {
    title,
    description,
    alternates: { canonical: `${siteUrl}/en/services` },
    openGraph: { title, description, url: `${siteUrl}/en/services`, type: "website", locale: "en_US" },
    robots: { index: true, follow: true },
  };
}

export default async function ServicesHubEnPage() {
  const brand = await getBrandName();

  return (
    <div dir="ltr" className="min-h-screen bg-background">
      <ServicesHeader brand={brand} locale="en" />

      <main>
        <ServiceHero
          badge={
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3.5 py-1.5 text-xs font-bold text-emerald-300">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {brand} Growth Services
            </span>
          }
          title={
            <>
              You have the rental software — now you need <span className="text-emerald-300">customers</span>.
            </>
          }
          description={
            <>
              Our four services are gears of one engine: the website builds, SEO brings, Google Ads accelerates and
              the funnel converts leads into signed contracts — built by the same team that built Rental OS itself.
            </>
          }
          primaryCta={
            <a
              href="#lead-form"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-7 text-sm font-extrabold text-white shadow-lg shadow-emerald-500/25 transition-all hover:-translate-y-0.5 hover:bg-emerald-400"
            >
              Free consultation
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
          }
          secondaryCta={
            <Link
              href="/#pricing"
              prefetch={false}
              className="inline-flex h-12 items-center justify-center rounded-xl border border-white/15 bg-white/[0.04] px-7 text-sm font-bold text-white backdrop-blur-sm transition-all hover:border-white/30 hover:bg-white/[0.08]"
            >
              Try the software first — 7 days free
            </Link>
          }
          stats={[
            { value: "4 services", label: "From website to signed contract" },
            { value: "2–4 weeks", label: "Rental website delivery" },
            { value: "Bilingual", label: "Persian + English (diaspora)" },
          ]}
        />

        <section className="bg-background">
          <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
            <ServiceBreadcrumb locale="en" items={[{ label: "Growth services" }]} />
            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              {(Object.keys(SERVICES) as ServiceSlug[]).map((slug) => {
                const s = SERVICES[slug];
                const Icon = SERVICE_ICONS[slug];
                return (
                  <Link
                    key={slug}
                    href={`/en/services/${slug}`}
                    prefetch={false}
                    className="group flex h-full flex-col rounded-2xl border border-border bg-card p-6 transition-all hover:-translate-y-1 hover:border-emerald-500/40 hover:shadow-xl hover:shadow-emerald-500/5"
                  >
                    <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 transition-colors group-hover:bg-emerald-500 group-hover:text-white">
                      <Icon className="h-6 w-6" aria-hidden="true" />
                    </span>
                    <h2 className="mt-4 text-lg font-extrabold text-foreground transition-colors group-hover:text-teal-700">
                      {s.enName}
                    </h2>
                    <p className="mt-2 flex-1 text-[13.5px] leading-7 text-muted-foreground">{s.enOneLiner}</p>
                    <div className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-4">
                      <span className="text-[12px] font-bold text-emerald-700">{s.priceFromFa}</span>
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600">
                        Details
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>

            <div className="mt-14 rounded-3xl border border-emerald-500/20 bg-gradient-to-r from-emerald-500/[.06] via-card to-teal-500/[.04] p-6 sm:p-9">
              <h2 className="text-xl font-black tracking-tight text-foreground sm:text-2xl">
                Why buy growth services from a rental company?
              </h2>
              <div className="mt-5 grid gap-4 sm:grid-cols-3">
                {[
                  {
                    t: "We know the market from inside",
                    d: "City×industry pages, the real 'rental + equipment + city' keywords and the rental contract lifecycle — we live it daily.",
                  },
                  {
                    t: "Wired into the software",
                    d: "Website and funnel connect straight into the booking calendar and CRM of the rental OS — not two separate worlds.",
                  },
                  {
                    t: "Transparent, staged pricing",
                    d: "Price ranges are clear up front; staged payments and no forced long-term contracts.",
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

        <DiasporaSection locale="en" altPath="/services" />
        <TrialCtaBand
          locale="en"
          title="Try the software free first, then decide on growth"
          description="A full 7-day trial of the rental OS — no credit card. If you like it, we enable the growth services on the same account."
        />
      </main>

      <ServicesFooter brand={brand} locale="en" />
    </div>
  );
}
