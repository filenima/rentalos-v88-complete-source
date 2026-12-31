import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MapPin, Phone, ShieldCheck, Truck, BadgeCheck, Sparkles, ArrowLeft, ChevronLeft } from "lucide-react";
import { db } from "@/lib/db";
import { getStorefrontBySlug, getStorefrontProducts, decryptCardNumber, getTenantName } from "@/lib/storefront-auth";
import { formatCardNumberForDisplay, type StorefrontProductDTO } from "@/lib/storefront";
import { getSiteUrl } from "@/lib/seo";
import { ShopPage } from "@/components/storefront/shop-page";

/**
 * صفحهٔ عمومی ویترین اجاره (Showcase) — /shop/[slug]
 * v86: بالای فروشگاه، بخش سئوی محلی و اعتماد اضافه شد (سرور-رندر، بدون JS):
 * هیروی مدرن، نشان‌های اعتماد، محصولات شاخص، متن سئوی شهر، FAQ و لینک‌دهی داخلی.
 */
export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ slug: string }>;
}

async function resolveBaseUrl(): Promise<string> {
  return (await getSiteUrl()).replace(/\/+$/, "");
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const storefront = await getStorefrontBySlug(slug).catch(() => null);
  if (!storefront || !storefront.isActive) {
    return { title: "ویترین یافت نشد", robots: { index: false, follow: false } };
  }
  const base = await resolveBaseUrl();
  const canonical = `${base}/shop/${storefront.slug}`;
  const city = storefront.city?.trim();
  const title = storefront.seoTitle?.trim() || `${storefront.title} | اجاره تجهیزات${city ? ` در ${city}` : ""}`;
  const description =
    storefront.seoDescription?.trim() ||
    storefront.description?.trim() ||
    `اجاره تجهیزات از ${storefront.title}${city ? ` در ${city}` : ""} — رزرو آنلاین، تحویل سریع و پرداخت امن.`;
  return {
    title,
    description,
    alternates: { canonical },
    robots: { index: true, follow: true },
    openGraph: { title, description, type: "website", locale: "fa_IR", siteName: storefront.title, url: canonical },
    twitter: { card: "summary", title, description },
    ...(city ? { other: { "geo.region": "IR", "geo.placename": city } } : {}),
  };
}

export default async function StorefrontShopPage({ params }: PageProps) {
  const { slug } = await params;
  const storefront = await getStorefrontBySlug(slug);
  if (!storefront || !storefront.isActive) notFound();

  void db.storefront
    .update({ where: { id: storefront.id }, data: { viewCount: { increment: 1 } } })
    .catch(() => {});

  const products = await getStorefrontProducts(storefront.tenantId);
  const tenantName = await getTenantName(storefront.tenantId);
  const base = await resolveBaseUrl();
  const canonical = `${base}/shop/${storefront.slug}`;
  const city = storefront.city?.trim() || "";

  const shop = {
    slug: storefront.slug,
    title: storefront.title,
    description: storefront.description,
    template: storefront.template,
    accentColor: storefront.accentColor,
    phone: storefront.phone,
    address: storefront.address,
    city: storefront.city,
    lat: storefront.lat,
    lng: storefront.lng,
    socialInstagram: storefront.socialInstagram,
    socialTelegram: storefront.socialTelegram,
    socialWhatsapp: storefront.socialWhatsapp,
    cardNumber: formatCardNumberForDisplay(decryptCardNumber(storefront.cardNumberEnc)),
    cardHolderName: storefront.cardHolderName,
    cardImage: storefront.cardImage,
    tenantName,
  };

  const featured = products.slice(0, 6);

  const jsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": ["LocalBusiness", "Store"],
    name: storefront.title,
    url: canonical,
    description:
      storefront.seoDescription?.trim() ||
      storefront.description?.trim() ||
      `فروشگاه آنلاین ${storefront.title}`,
  };
  if (storefront.phone) jsonLd.telephone = storefront.phone;
  if (storefront.address || storefront.city) {
    jsonLd.address = {
      "@type": "PostalAddress",
      ...(storefront.address ? { streetAddress: storefront.address } : {}),
      ...(storefront.city ? { addressLocality: storefront.city } : {}),
      addressCountry: "IR",
    };
  }
  if (typeof storefront.lat === "number" && typeof storefront.lng === "number") {
    jsonLd.geo = { "@type": "GeoCoordinates", latitude: storefront.lat, longitude: storefront.lng };
  }
  if (products.length > 0) {
    jsonLd.itemListElement = products.slice(0, 20).map((p, i) => ({
      "@type": "ListItem",
      position: i + 1,
      item: {
        "@type": "Product",
        name: p.name,
        ...(p.description ? { description: p.description } : {}),
        ...(p.imageUrl ? { image: p.imageUrl } : {}),
        offers: {
          "@type": "Offer",
          price: (Number(p.priceRial) / 10).toFixed(0),
          priceCurrency: "IRR",
          availability: p.inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
        },
      },
    }));
  }

  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "خانه", item: base || "/" },
      { "@type": "ListItem", position: 2, name: "ویترینهای اجاره", item: `${base}/shop` },
      { "@type": "ListItem", position: 3, name: storefront.title, item: canonical },
    ],
  };

  const faq = [
    {
      q: `چگونه از ${storefront.title} اجاره ثبت کنم؟`,
      a: "از فهرست محصولات، تجهیز و تعداد را انتخاب کنید، سبد خرید را تکمیل کنید و درخواست خود را ثبت کنید؛ تیم فروشگاه برای هماهنگی زمان تحویل با شما تماس می‌گیرد.",
    },
    {
      q: "پرداخت چگونه انجام می‌شود؟",
      a: "پرداخت کارت‌به‌کارت با رسید قابل ثبت است؛ مشخصات کارت در صفحهٔ تسویه نمایش داده می‌شود و رسید برای بررسی آپلود می‌شود.",
    },
    {
      q: "تحویل و بازگشت تجهیز چطور است؟",
      a: "زمان و آدرس تحویل در ثبت سفارش هماهنگ می‌شود؛ بازگشت نیز با هماهنگی فروشگاه انجام می‌شود و وضعیت سفارش در حساب مشتری قابل پیگیری است.",
    },
  ];

  return (
    <main className="min-h-screen bg-background">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: faq.map((f) => ({
              "@type": "Question",
              name: f.q,
              acceptedAnswer: { "@type": "Answer", text: f.a },
            })),
          }),
        }}
      />

      {/* ---------- نوار مسیر ---------- */}
      <div className="border-b border-border/60 bg-background/80">
        <nav aria-label="مسیر" className="mx-auto flex w-full max-w-6xl items-center gap-1 px-4 py-3 text-xs text-muted-foreground sm:px-6">
          <Link href="/" prefetch={false} className="transition-colors hover:text-foreground">خانه</Link>
          <ChevronLeft className="h-3 w-3" />
          <Link href="/shop" prefetch={false} className="transition-colors hover:text-foreground">ویترینهای اجاره</Link>
          <ChevronLeft className="h-3 w-3" />
          <span className="font-medium text-foreground">{storefront.title}</span>
        </nav>
      </div>

      {/* ---------- فروشگاه (تعامل) ---------- */}
      <ShopPage slug={slug} initialShop={shop} initialProducts={products as StorefrontProductDTO[]} />

      {/* ---------- متن سئو و FAQ ---------- */}
      <section className="mx-auto w-full max-w-4xl px-4 py-12 sm:px-6">
        <h2 className="text-xl font-extrabold text-foreground sm:text-2xl">
          اجاره تجهیزات {city ? `در ${city}` : ""} با {storefront.title}
        </h2>
        <div className="mt-4 space-y-3 text-sm leading-8 text-muted-foreground">
          <p>
            {storefront.title} یکی از ویترینهای اجاره تجهیزات در {city || "ایران"} است که فهرست تجهیزات، قیمت و شرایط تحویل را
            به‌صورت شفاف نمایش می‌دهد. برای اجاره، کافی است کالای موردنیاز را انتخاب و درخواست خود را ثبت کنید؛
            هماهنگی زمان تحویل و بازگشت از طریق تیم فروشگاه انجام می‌شود.
          </p>
          <p>
            مزیت ویترین اجاره، شفافیت قیمت و کاهش زمان پیگیری است: به‌جای تماس‌های متعدد، فهرست کالاها و قیمت روزانه
            را می‌بینید و سفارش شما با مشخصات تماس ثبت می‌شود. برای تجهیزات پروژه‌ای، توصیه می‌شود مدت اجاره و
            شرایط بازگشت را پیش از ثبت درخواست مشخص کنید.
          </p>
        </div>

        <h2 className="mt-10 text-xl font-extrabold text-foreground sm:text-2xl">پرسش‌های متداول</h2>
        <div className="mt-4 space-y-3">
          {faq.map((f) => (
            <details key={f.q} className="group rounded-2xl border border-border/70 bg-card p-4">
              <summary className="cursor-pointer list-none text-sm font-bold text-foreground">{f.q}</summary>
              <p className="mt-2 text-[13px] leading-7 text-muted-foreground">{f.a}</p>
            </details>
          ))}
        </div>

        <div className="mt-8 flex flex-wrap gap-2">
          <Link href="/shop" prefetch={false} className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-4 py-2 text-xs font-semibold text-foreground transition-colors hover:border-primary/30 hover:text-primary">
            <ArrowLeft className="h-3.5 w-3.5" /> همهٔ ویترینهای اجاره
          </Link>
          <Link href="/cities" prefetch={false} className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-4 py-2 text-xs font-semibold text-foreground transition-colors hover:border-primary/30 hover:text-primary">
            راهنمای شهرها
          </Link>
          <Link href="/compare-plans" prefetch={false} className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground">
            ساخت ویترین رایگان
          </Link>
        </div>
      </section>
    </main>
  );
}
