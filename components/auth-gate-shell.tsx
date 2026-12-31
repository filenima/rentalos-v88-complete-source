"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
import { AuthGate } from "@/components/auth-gate";

/**
 * AuthGateShell — پوستهٔ کلاینتِ مسیر /auth (v8)
 * ===========================================================================
 * گیت سبک را رندر می‌کند و پس از موفقیت احراز هویت، به /app می‌رود — اما
 * نه با یک ریدایرکت خام: کامپایل سنگین AppShell روی سرورِ ۴GB گاهی با
 * ری‌استارت همراه است؛ اگر ریدایرکت دقیقاً همان لحظه انجام شود کاربر
 * صفحهٔ مردهٔ مرورگر (ERR_CONNECTION_REFUSED) می‌بیند و باید دستی رفرش کند.
 *
 * FIX(v8-selfheal): قبل از ناوبری، خودِ این صفحه HTML مسیر /app را fetch
 * می‌کند (همین fetch کامپایل سمت سرور را راه می‌اندازد). اگر سرور موقتاً
 * ری‌استارت شد، هر ۳ ثانیه دوباره تلاش می‌شود و وضعیت زنده به کاربر نشان
 * داده می‌شود — سپس ناوبری «آنی» و بدون خطا انجام می‌شود.
 */
export function AuthGateShell({ action }: { action: "trial" | "demo" | "login" }) {
  const [phase, setPhase] = React.useState<"gate" | "preparing">("gate");
  const [attempt, setAttempt] = React.useState(0);
  const [seconds, setSeconds] = React.useState(0);

  const handleAuthed = React.useCallback(() => {
    setPhase("preparing");

    const go = () => window.location.assign("/app");

    const tryOpen = (n: number) => {
      setAttempt(n);
      fetch("/app", { cache: "no-store" })
        .then((res) => {
          if (res.ok || res.redirected) {
            // سرور پنل را سرو می‌کند → ناوبری امن و بی‌درنگ
            go();
          } else {
            throw new Error(`HTTP ${res.status}`);
          }
        })
        .catch(() => {
          // سرور در حال ری‌استارت/کامپایل است — ۳ ثانیه بعد دوباره
          if (n >= 40) {
            // ~۲ دقیقه گذشته — مستقیم برو؛ loader خودش ری‌تای دارد
            go();
            return;
          }
          window.setTimeout(() => tryOpen(n + 1), 3000);
        });
    };

    tryOpen(0);
  }, []);

  // شمارندهٔ ثانیه برای نمایش پیشرفت انتظار
  React.useEffect(() => {
    if (phase !== "preparing") return;
    const t = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [phase]);

  if (phase === "preparing") {
    return (
      <div
        dir="rtl"
        className="flex min-h-screen flex-col items-center justify-center bg-[#031d1a] px-4 text-white"
        role="status"
        aria-label="در حال آماده‌سازی پنل"
      >
        <div className="flex h-20 w-20 items-center justify-center rounded-3xl border border-teal-300/20 bg-white/5 backdrop-blur-sm">
          <Loader2 className="h-9 w-9 animate-spin text-teal-300" aria-hidden="true" />
        </div>
        <h1 className="mt-6 text-lg font-extrabold tracking-tight">در حال باز کردن پنل شما…</h1>
        <p className="mt-2 max-w-md text-center text-[13px] leading-6 text-teal-100/75">
          اولین بارگذاری پنل کمی طول می‌کشد (کامپایل ماژول‌ها) — این صفحه خودش
          تلاش می‌کند و نیازی به رفرش دستی نیست.
        </p>
        <div className="mt-4 flex items-center gap-2 text-[11.5px] text-white/50">
          <span className="tabular-nums">{new Date(seconds * 1000).toISOString().substring(14, 19)}</span>
          {attempt > 1 ? <span>• تلاش {attempt}</span> : null}
        </div>
        <div className="mt-5 flex items-center gap-1.5" aria-hidden="true">
          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-teal-300" />
          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-teal-300 [animation-delay:150ms]" />
          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-amber-300 [animation-delay:300ms]" />
        </div>
      </div>
    );
  }

  return <AuthGate action={action} onAuthed={handleAuthed} />;
}
