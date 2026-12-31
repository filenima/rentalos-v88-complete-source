import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ShieldCheck, HardDriveDownload, WifiOff } from "lucide-react";
import { ResumableSourceDownload } from "@/components/downloads/resumable-source-download";
import { getBrandName } from "@/lib/brand-interpolate";
import { getSiteUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

const PAGE_TITLE = "دانلود بستهٔ سورس رنتال | قطعه‌قطعه و قابل ازسرگیری";
const PAGE_DESCRIPTION =
  "دانلود امن و قطعه‌قطعهٔ بستهٔ کامل سورس رنتال؛ قطعه‌های ۲ مگابایتی، ادامهٔ خودکار پس از قطعی اینترنت و بدون فایل ناقص.";

export async function generateMetadata(): Promise<Metadata> {
  const brand = await getBrandName();
  const siteUrl = await getSiteUrl();
  return {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    robots: { index: false, follow: false },
    alternates: { canonical: `${siteUrl}/downloads/source` },
    openGraph: { title: PAGE_TITLE, description: PAGE_DESCRIPTION, siteName: brand, locale: "fa_IR" },
  };
}

export default async function SourceDownloadPage() {
  const brand = await getBrandName();
  return (
    <div className="flex min-h-screen flex-col bg-background" dir="rtl">
      <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-4xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/" className="inline-flex items-center gap-2 text-sm font-extrabold" prefetch={false}>
            {brand}
            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-black text-primary">
              سورس
            </span>
          </Link>
          <Link
            href="/downloads"
            className="inline-flex items-center gap-1 text-xs font-bold text-muted-foreground hover:text-foreground"
            prefetch={false}
          >
            گزارش‌های رایگان
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        <div className="mb-8">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card/70 px-3 py-1 text-[11px] font-black text-muted-foreground">
            <HardDriveDownload className="h-3.5 w-3.5" />
            تحویل سورس
          </span>
          <h1 className="mt-4 text-2xl font-black leading-tight sm:text-3xl">
            دانلود قطعه‌قطعهٔ بستهٔ سورس
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-muted-foreground">
            فایل به قطعه‌های ۲ مگابایتی تقسیم می‌شود و هر قطعه جداگانه دریافت می‌شود؛ اگر اینترنت
            قطع شود، دانلود از همان قطعهٔ نیمه‌کاره ادامه پیدا می‌کند و فایل ناقص تحویل نمی‌شود.
          </p>
        </div>

        <ResumableSourceDownload file="rental-source-latest.zip" />

        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          {[
            {
              icon: ShieldCheck,
              title: "تأیید یکپارچگی",
              desc: "حجم هر قطعه پیش از ذخیره بررسی می‌شود؛ قطعهٔ ناقص پذیرفته نمی‌شود.",
            },
            {
              icon: WifiOff,
              title: "ادامهٔ خودکار",
              desc: "پس از وصل‌شدن دوبارهٔ اینترنت، از آخرین قطعهٔ سالم ادامه دهید.",
            },
            {
              icon: HardDriveDownload,
              title: "قطعهٔ ۲ مگابایتی",
              desc: "قطعه‌های کوچک، مناسب اینترنت‌های ناپایدار و حجم‌های بالا.",
            },
          ].map((f) => (
            <div key={f.title} className="rounded-2xl border border-border bg-card/60 p-4">
              <f.icon className="h-5 w-5 text-primary" />
              <p className="mt-2 text-sm font-extrabold">{f.title}</p>
              <p className="mt-1 text-xs leading-6 text-muted-foreground">{f.desc}</p>
            </div>
          ))}
        </div>

        <p className="mt-8 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-6 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          اگر پیام «فایل یافت نشد» دیدید، روی سرور باید متغیر محیطی <code dir="ltr">ENABLE_SOURCE_DOWNLOAD=1</code>
          فعال و بستهٔ سورس در پوشهٔ <code dir="ltr">download/</code> قرار داشته باشد. کلید مالک را
          می‌توانید از پنل سوپرادمین دریافت کنید.
        </p>
      </main>
    </div>
  );
}
