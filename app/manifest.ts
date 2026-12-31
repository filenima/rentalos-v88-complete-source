import type { MetadataRoute } from "next";
import { getBrandingSettings } from "@/lib/system-settings";

/**
 * /manifest.webmanifest — PWA manifest داینامیک
 *
 * این فایل توسط Next.js App Router در مسیر `/manifest.webmanifest` سرو می‌شود.
 * FIX(v4): کامنت قبلی ادعای وجود `public/manifest.json` می‌کرد که واقعیت نداشت
 * (404) — layout.tsx فقط به `/manifest.webmanifest` ارجاع می‌دهد.
 *
 * این نسخه شامل فیلدهای کامل‌تر برای PWA مدرن است: shortcuts، categories،
 * screenshots، display_override و i18n.
 * نام برند (name/short_name) از تنظیمات برندینگ سوپرادمین خوانده می‌شود
 * (کش درون‌حافظه‌ای ۵ دقیقه‌ای — پس از ذخیره‌ی برندینگ باطل می‌شود).
 */
export const dynamic = "force-dynamic";

export default async function manifest(): Promise<MetadataRoute.Manifest> {
 let appName = "Rental OS"; // REBRAND(Rental OS): برند فعلی — سیستم‌عامل اجاره تجهیزات
 try {
 const branding = await getBrandingSettings();
 appName = branding.appName;
 } catch {
 // fallback به نام پیش‌فرض
 }
 return {
 id: "/",
 name: `${appName} — سیستم‌عامل مدیریت اجاره تجهیزات`,
 short_name: appName,
 description:
 "نرم‌افزار مدیریت اجاره تجهیزات — رزرو، قرارداد، ودیعه، تحویل و بازگشت، تعمیرات و بهره‌وری سرمایه با پشتیبانی فارسی و ۷ روز تست رایگان",
 lang: "fa",
 dir: "rtl",
 start_url: "/?source=pwa",
 scope: "/",
 display: "standalone",
 display_override: ["window-controls-overlay", "standalone", "minimal-ui"],
 background_color: "#fafafa",
 theme_color: "#0d9488", /* REBRAND(Rental OS): تیل — رنگ اصلی برند */
 orientation: "any",
 prefer_related_applications: false,
 categories: ["business", "productivity", "rental"],
 icons: [
 { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
 { src: "/icon-192-maskable.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
 { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
 { src: "/icon-512-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
 { src: "/logo.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
 ],
 shortcuts: [
 {
 name: "داشبورد",
 short_name: "داشبورد",
 description: "نمای کلی ناوگان، رزروها و درآمد اجاره",
 url: "/?module=dashboard",
 icons: [{ src: "/icon-192.png", sizes: "192x192" }],
 },
 {
 name: "رزرو جدید",
 short_name: "رزرو",
 description: "ثبت رزرو و قرارداد اجارهٔ جدید",
 url: "/?module=reservations",
 icons: [{ src: "/icon-192.png", sizes: "192x192" }],
 },
 {
 name: "بلاگ",
 short_name: "بلاگ",
 description: "مقالات مدیریت اجاره تجهیزات",
 url: "/blog",
 icons: [{ src: "/icon-192.png", sizes: "192x192" }],
 },
 ],
 // FIX(v36-PWA): بخش screenshots حذف شد — قبلاً icon-512.png (مربع) با
 // form_factor="wide" معرفی می‌شد که نسبت نامعتبر است و نصب PWA را در
 // لینت manifest کم می‌کرد. تا اسکرین‌شات واقعی (نسبت‌دار) تهیه شود، این
 // فیلد اصلاً ارسال نمی‌شود.
 };
}
