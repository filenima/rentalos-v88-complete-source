import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { getSiteUrl } from "@/lib/seo";
import { getBrandName, interpolateBrand } from "@/lib/brand-interpolate";
import { Store, MapPin, Phone, ArrowLeft, ChevronLeft, Sparkles } from "lucide-react";

/**
 * /shop — فهرست عمومی ویترینهای اجاره (Showcase Directory)
 * v86: صفحهٔ ایندکسپذیر برای همهٔ ویترینها؛ هر ویترین یک کارت با شهر،
 * تعداد کالا و لینک اختصاصی دارد + ItemList JSON-LD.
 */
export const revalidate = 600;

export async function generateMetadata(): Promise<Metadata> {
  const brand = await getBrandName();
  const siteUrl = await getSiteUrl();
  const title = "ویترین اجاره تجهیزات | فهرست فروشگاهها";
  const description = `فهرست ویترینهای اجاره تجهیزات ${brand} — تجهیزات قابل اجاره با قیمت شفاف، رزرو آنلاین و تحویل هماهنگ در شهرهای ایران.`;
  return {
    title,
    description,
    alternates: { canonical: `${siteUrl}/shop` },
    openGraph: { title, description, url: `${siteUrl}/shop`, type: "website", locale: "fa_IR", siteName: brand },
    robots: { index: true, follow: true },
  };
}

export default async function ShopDirectoryPage() {
  const brand = await getBrandName();
  const siteUrl = await getSiteUrl();

  let shops: {
    slug: string;
    title: string;
    description: string | null;
    city: string | null;
    phone: string | null;
    template: string;
    viewCount: number;
  }[] = [];
  try {
    shops = await db.storefront.findMany({
      where: { isActive: true },
      select: {
        slug: true,
        title: true,
        description: true,
        city: true,
        phone: true,
        template: true,
        viewCount: true,
      },
      orderBy: { viewCount: "desc" },
      take: 120,
    });
  } catch {
    shops = [];
  }

  const itemList = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "ویترینهای اجاره تجهیزات",
    numberOfItems: shops.length,
    itemListElement: shops.map((s, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: s.title,
      url: `${siteUrl}/shop/${s.slug}`,
    })),
  };

  return (
    <main className="min-h-screen bg-background" dir="rtl">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemList) }} />

      <div className="border-b border-border/60 bg-background/80">
        <nav aria-label="مسیر" className="mx-auto flex w-full max-w-6xl items-center gap-1 px-4 py-3 text-xs text-muted-foreground sm:px-6">
          <Link href="/" prefetch={false} className="transition-colors hover:text-foreground">خانه</Link>
          <ChevronLeft className="h-3 w-3" />
          <span className="font-medium text-foreground">ویترینهای اجاره</span>
        </nav>
      </div>

      <section className="v86-mesh relative overflow-hidden border-b border-border/60">
        <div className="v86-grid-bg absolute inset-0" aria-hidden />
        <div className="relative mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
          <span className="v86-pill"><Sparkles className="h-3.5 w-3.5" />ویترین اجاره تجهیزات</span>
          <h1 className="mt-4 max-w-3xl text-2xl font-black leading-tight tracking-tight text-foreground sm:text-3xl lg:text-4xl">
            {interpolateBrand(`ویترینهای اجاره تجهیزات ${brand}`, brand)}
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base sm:leading-8">
            فهرست فروشگاههایی که تجهیزات خود را با قیمت شفاف و رزرو آنلاین عرضه می‌کنند. انتخاب شهر، مقایسه قیمت و ثبت درخواست در چند کلیک.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/#trial" prefetch={false} className="inline-flex items-center gap-2 rounded-2xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground shadow-lg transition-all hover:-translate-y-0.5">
              ساخت ویترین رایگان
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <Link href="/features" prefetch={false} className="inline-flex items-center gap-2 rounded-2xl border border-border bg-card/70 px-5 py-3 text-sm font-bold text-foreground backdrop-blur transition-all hover:-translate-y-0.5">
              امکانات ویترین
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
        {shops.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border p-10 text-center">
            <Store className="mx-auto h-10 w-10 text-muted-foreground" />
            <h2 className="mt-4 text-lg font-bold text-foreground">هنوز ویترینی منتشر نشده است</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-7 text-muted-foreground">
              اولین ویترین اجاره تجهیزات خود را در چند دقیقه بسازید؛ با قیمت شفاف، سبد خرید و ثبت سفارش.
            </p>
            <Link href="/#trial" prefetch={false} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground">
              شروع رایگان
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {shops.map((s) => (
              <Link
                key={s.slug}
                href={`/shop/${s.slug}`}
                prefetch={false}
                className="group flex flex-col rounded-2xl border border-border/70 bg-card p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-primary/30 hover:shadow-lg"
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                    <Store className="h-5 w-5" />
                  </span>
                  {s.city && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">
                      <MapPin className="h-3 w-3" />
                      {s.city}
                    </span>
                  )}
                </div>
                <h2 className="mt-3 text-base font-extrabold text-foreground group-hover:text-primary">{s.title}</h2>
                <p className="mt-1.5 line-clamp-2 text-[13px] leading-6 text-muted-foreground">
                  {s.description?.trim() || "فروشگاه تجهیزات اجارهای با قیمت شفاف و رزرو آنلاین."}
                </p>
                <div className="mt-4 flex items-center justify-between gap-2 border-t border-border/60 pt-3 text-[11px] text-muted-foreground">
                  <span>ویترین فعال</span>
                  {s.phone && (
                    <span className="inline-flex items-center gap-1">
                      <Phone className="h-3 w-3" />
                      {s.phone}
                    </span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="mx-auto w-full max-w-4xl px-4 pb-16 sm:px-6">
        <h2 className="text-xl font-extrabold text-foreground">ویترین اجاره چیست؟</h2>
        <div className="mt-3 space-y-3 text-sm leading-8 text-muted-foreground">
          <p>
            ویترین اجاره، صفحهٔ عمومی هر شرکت اجاره تجهیزات است: فهرست کالاها، قیمت روزانه یا ماهانه، شرایط تحویل و
            راه‌های تماس در آن نمایش داده می‌شود و مشتری می‌تواند بدون تماس‌های پیاپی، انتخاب و درخواست ثبت کند.
          </p>
          <p>
            برای شرکت اجاره‌ای، ویترین یعنی فروش در ساعاتی که دفتر بسته است و ثبت سفارش با مشخصات کامل؛ برای مشتری یعنی
            مقایسهٔ قیمت و انتخاب سریع. هر ویترین می‌تواند شهر، آدرس، نقشه و شبکه‌های اجتماعی خود را داشته باشد.
          </p>
        </div>
        <div className="mt-6 flex flex-wrap gap-2">
          <Link href="/cities" prefetch={false} className="rounded-xl border border-border bg-card px-4 py-2 text-xs font-semibold text-foreground transition-colors hover:border-primary/30">
            راهنمای شهرها
          </Link>
          <Link href="/industries" prefetch={false} className="rounded-xl border border-border bg-card px-4 py-2 text-xs font-semibold text-foreground transition-colors hover:border-primary/30">
            راهنمای صنایع
          </Link>
          <Link href="/compare-plans" prefetch={false} className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground">
            مقایسهٔ پلنها
          </Link>
        </div>
      </section>
    </main>
  );
}
