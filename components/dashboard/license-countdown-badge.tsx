"use client";

// ============================================================
// components/dashboard/license-countdown-badge.tsx — نشان هدر (FIX-1a)
// ------------------------------------------------------------
// ویجت مینیمال هدر داشبورد — «نزدیک‌ترین رویداد مهم اشتراک» را از
// GET /api/license/status (data.countdown) می‌خواند و به‌شکل یک
// پیل کوچک نشان می‌دهد:
//   • trial / expiry  → کهربایی (فوریت — پایان دوره یا اعتبار)
//   • installment     → فیروزه‌ای (قسط بعدی رو به سررسید)
//   • هیچ رویداد / خطای fetch / 401 → هیچی رندر نمی‌شود (هدر تمیز)
//
// فوق‌سبک: یک fetch هنگام مونت + بازخوانی ساعتی (شمارنده بدون رفرش
// تازه بماند). بدون کتابخانهٔ انیمیشن. props اختیاری:
//   • token    — توکن Bearer (app-shell پاس می‌دهد؛ نبود → cookie)
//   • className— کلاس اضافهٔ والد
// ============================================================

import * as React from "react";
import { CalendarClock } from "lucide-react";

/** همان شکل خروجی lib/license-countdown — فقط فیلدهای UI */
interface CountdownPayload {
  hasCountdown?: boolean;
  kind?: "trial" | "installment" | "expiry" | "none" | string | null;
  daysLeft?: number;
  label?: string;
  dueAt?: string | null;
}

export interface LicenseCountdownBadgeProps {
  /** توکن کاربر برای هدر Authorization (اختیاری — نبود، با cookie احراز می‌شود) */
  token?: string;
  /** کلاس اختیاری والد (مثلاً برای فاصله‌گذاری در هدر) */
  className?: string;
}

export function LicenseCountdownBadge({ token, className = "" }: LicenseCountdownBadgeProps) {
  const [countdown, setCountdown] = React.useState<CountdownPayload | null>(null);

  React.useEffect(() => {
    let alive = true;

    const load = async () => {
      try {
        const res = await fetch("/api/license/status", {
          credentials: "include",
          ...(token ? { headers: { Authorization: `Bearer ${token}` } } : {}),
        });
        // 401/403/500… — بی‌صدا؛ نشان هدر هرگز نباید خطا نشان بدهد
        if (!res.ok) return;
        const j = (await res.json()) as { data?: { countdown?: CountdownPayload }; countdown?: CountdownPayload };
        const c = j?.data?.countdown ?? j?.countdown;
        if (alive && c) setCountdown(c);
      } catch {
        /* آفلاین/شبکه — ساکت */
      }
    };

    load();
    // بازخوانی هر ساعت — روزِ باقی‌مانده بدون رفرش صفحه تازه بماند
    const iv = setInterval(load, 60 * 60 * 1000);
    return () => {
      alive = false;
      clearInterval(iv);
    };
  }, [token]);

  // رویداد مهمی نیست یا پاسخ ناقص است → هیچی (هدر تمیز می‌ماند)
  if (!countdown?.hasCountdown || !countdown.label) return null;

  const isInstallment = countdown.kind === "installment";
  // کهربایی برای تریال/انقضا — فیروزه‌ای برای قسط (هویت رنگی رنتال)
  const toneCls = isInstallment
    ? "border-teal-600/60 bg-teal-600/15 text-teal-800 dark:bg-teal-500/20 dark:text-teal-200"
    : "border-amber-600/60 bg-amber-500/20 text-amber-900 dark:bg-amber-500/25 dark:text-amber-100";

  const title =
    typeof countdown.daysLeft === "number" && countdown.daysLeft >= 0
      ? `${countdown.label} (${countdown.daysLeft} روز)`
      : countdown.label;

  return (
    <span
      role="status"
      title={title}
      className={`inline-flex h-7 max-w-[13rem] shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-bold ${toneCls} ${className}`}
    >
      <CalendarClock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span className="truncate">{countdown.label}</span>
    </span>
  );
}

export default LicenseCountdownBadge;
