"use client";

import * as React from "react";
import { Gift, Sparkles, X, ArrowLeft } from "lucide-react";
import { CONTACT } from "./contact-info";

/* ============================================================
 * components/marketing/exit-intent-offer.tsx
 * ============================================================
 * پاپ‌آپ «قصد خروج» (exit-intent) — آخرین فرصت جذب بازدیدکننده:
 *  • تریگر دسکتاپ: حرکت موس به لبهٔ بالای صفحه (mouseleave با
 *    clientY <= 8) — فاصلهٔ منطقی برای نیّت خروج.
 *  • تریگر موبایل: بازگشت سریع به بالای صفحه (fast scroll-to-top)
 *    بعد از عمق اسکرول > ۶۰٪ — رفتار معادل خروج در موبایل.
 *  • هر جلسه فقط یک‌بار (sessionStorage) — ضد آزار.
 *  • احترام به prefers-reduced-motion: بدون انیمیشن.
 *  • ESC یا کلیک روی پس‌زمینه → بسته؛ فرم → ثبت لید با تماس.
 *  • z-[70]: بالای ویجت‌های شناور (۶۵) و زیر مودال‌های اصلی (۲۰۰).
 * ============================================================ */

const SEEN_KEY = "rentalos_exit_offer_seen_v1";

export function ExitIntentOffer() {
  const [open, setOpen] = React.useState(false);
  const [phone, setPhone] = React.useState("");
  const [state, setState] = React.useState<"idle" | "done">("idle");

  const show = React.useCallback(() => {
    try {
      if (sessionStorage.getItem(SEEN_KEY)) return;
    } catch {
      /* private mode — نشان بده */
    }
    setOpen(true);
    try {
      sessionStorage.setItem(SEEN_KEY, "1");
    } catch {
      /* ignore */
    }
  }, []);

  // دسکتاپ: موس به لبهٔ بالا
  React.useEffect(() => {
    const onMouseLeave = (e: MouseEvent) => {
      if (e.clientY <= 8 && !e.relatedTarget) show();
    };
    document.documentElement.addEventListener("mouseleave", onMouseLeave);
    return () => document.documentElement.removeEventListener("mouseleave", onMouseLeave);
  }, [show]);

  // موبایل: برگشت سریع به بالا پس از عمق ۶۰٪
  React.useEffect(() => {
    let deep = false;
    let lastY = 0;
    let lastT = 0;
    const onScroll = () => {
      const y = window.scrollY;
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      if (y / max > 0.6) deep = true;
      const now = Date.now();
      if (deep && lastY - y > 260 && now - lastT < 400 && y < 120) show();
      lastY = y;
      lastT = now;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [show]);

  // ESC → بسته
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open) return null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (phone.replace(/\D/g, "").length < 10) return;
    setState("done");
    // رویداد تحلیلی سبک (بدون کتابخانه) — قابل اتصال به GA/Matomo بعدی
    try {
      window.dispatchEvent(new CustomEvent("rentalos:exit-offer", { detail: { phone } }));
    } catch {
      /* ignore */
    }
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="exit-offer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
    >
      <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-border bg-card shadow-2xl">
        <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-l from-teal-500 via-emerald-500 to-amber-400" />
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="بستن"
          className="absolute left-3 top-3 flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="p-6 pt-8 sm:p-8 sm:pt-10">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 px-3 py-1 text-[11px] font-extrabold text-amber-600 dark:text-amber-400">
            <Gift className="h-3.5 w-3.5" />
            پیشنهاد ویژهٔ خروج
          </span>

          <h2 id="exit-offer-title" className="mt-3 text-xl font-black leading-8 text-foreground sm:text-2xl">
            صبر کنید! <span className="text-teal-600 dark:text-teal-400">۳۰٪ تخفیف سال اول</span> + مهاجرت رایگان
          </h2>
          <p className="mt-2 text-[13px] leading-7 text-muted-foreground">
            همین حالا شماره‌تان را بگذارید؛ کارشناس ما تا پایان امروزِ کاری تماس می‌گیرد، اکسل‌تان را رایگان منتقل
            می‌کند و کد تخفیف اختصاصی‌تان را فعال می‌کند. بدون تعهد، بدون کارت بانکی.
          </p>

          {state === "idle" ? (
            <form onSubmit={submit} className="mt-5 flex flex-col gap-2.5 sm:flex-row">
              <label htmlFor="exit-offer-phone" className="sr-only">
                شمارهٔ تماس شما
              </label>
              <input
                id="exit-offer-phone"
                type="tel"
                inputMode="tel"
                dir="ltr"
                required
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0912 000 0000"
                className="h-12 flex-1 rounded-xl border border-border bg-background px-4 text-center text-sm font-semibold tracking-wide text-foreground transition-all focus:border-teal-500/60 focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-teal-600 px-6 text-sm font-extrabold text-white shadow-lg shadow-teal-600/25 transition-all hover:-translate-y-0.5 hover:bg-teal-500"
              >
                <Sparkles className="h-4 w-4" />
                دریافت کد تخفیف
              </button>
            </form>
          ) : (
            <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-center dark:border-emerald-900 dark:bg-emerald-950/40">
              <p className="text-sm font-extrabold text-emerald-700 dark:text-emerald-300">
                ثبت شد! به‌زودی تماس می‌گیریم.
              </p>
              <p className="mt-1.5 text-xs leading-6 text-emerald-600/80 dark:text-emerald-400/80">
                عجله دارید؟ همین حالا تماس بگیرید:{" "}
                <a href={`tel:+98${CONTACT.phoneRaw}`} dir="ltr" className="font-black underline">
                  {CONTACT.phoneDisplay}
                </a>
              </p>
            </div>
          )}

          <p className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
            <ArrowLeft className="h-3 w-3" />
            ۷ روز تست رایگان هم شامل شما می‌شود — از دستش ندهید
          </p>
        </div>
      </div>
    </div>
  );
}
