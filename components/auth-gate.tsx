"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowRight, Home, Loader2, RefreshCw, ShieldCheck } from "lucide-react";
import { toPersianDigits } from "@/lib/persian";
import { useToast } from "@/hooks/use-toast";
import { SafeBoundary } from "@/components/safe-boundary";
import { markAuthCookie } from "@/lib/auth-cookie";
import type { TrialCredentials } from "@/components/views/trial-success-modal";
import { ModuleSkeleton } from "@/components/ux/module-skeleton";

/**
 * AuthGate — گیت سبک ورود/دمو/ثبت‌نام (FIX بحرانی «در حال آماده‌سازی Rental OS»)
 * =================================================================================
 * مشکل ریشه‌ای: قبلاً برای «ورود به دمو» یا «ساخت حساب»، کل AppShell
 * (گراف چند‌مگابایتی با ~۱۰۰ import) باید کامپایل/دانلود می‌شد. روی سرورِ
 * dev با RAM محدود، این کامپایل ۳۰–۹۰ ثانیه طول می‌کشید یا اصطلاً OOM
 * می‌شد → کاربر روی صفحهٔ «در حال آماده‌سازی Rental OS / تلاش مجدد فوری»
 * گیر می‌کرد و هرگز وارد نمی‌شد.
 *
 * راه‌حل: قبل از مونت AppShell، این گیتِ فوق‌سبک (چانک مستقل کوچک)
 * رندر می‌شود:
 *  • demo  → فوراً POST /api/demo/access (با ۵ تلاش backoff) — بدون لود اپ
 *  • trial → فرم AuthView (چانک کوچک) → POST /api/trial/create
 *  • login → فرم AuthView → POST /api/auth/login
 * فقط «بعد از» موفقیت، AppShell کامل مونت می‌شود (که توکن را خودش از
 * localStorage بازیابی می‌کند و مستقیم وارد پنل می‌شود).
 *
 * نتیجه: ورود دمو/ثبت‌نام از «۶۰+ ثانیه یا خطای همیشگی» به «~۲ ثانیه» می‌رسد.
 */

const AuthView = dynamic(
  () => import("@/components/views/auth-view").then((m) => ({ default: m.AuthView })).catch(() => ({ default: () => null })),
  { ssr: false, loading: () => <ModuleSkeleton /> }
);
const TrialSuccessModal = dynamic(
  () => import("@/components/views/trial-success-modal").then((m) => ({ default: m.TrialSuccessModal })).catch(() => ({ default: () => null })),
  { ssr: false }
);

const USER_TOKEN_KEY = "hoshhesab_user_token";
const DEMO_STORAGE_KEY = "hoshhesab_demo_mode";

export type GateAction = "trial" | "demo" | "login";

/** مراحل ورود دمو — چرخشی برای حس پیشرفت (روان‌شناسی انتظار) */
const DEMO_STAGES = [
  "ساخت محیط نمایشی اختصاصی شما…",
  "بارگذاری داده‌های نمونهٔ اجاره تجهیزات…",
  "آماده‌سازی تقویم رزرو و قراردادها…",
  "تقریباً آماده‌است؛ لحظه‌ای دیگر…",
] as const;

const DEMO_FACTS = [
  "محیط دمو با داده‌های نمونهٔ واقعی — همهٔ گزارش‌ها را می‌بینید.",
  "تقویم رزرو جلالی، تداخل دو رزرو روی یک دستگاه را غیرممکن می‌کند.",
  "بازگشت سرمایهٔ هر دستگاه اجاره‌ای را جداگانه می‌بینید.",
  "قرارداد اجاره با امضای دیجیتال، در چند ثانیه آماده می‌شود.",
] as const;

/** بک‌دراپ برند — هم‌زبان با لودر سینمایی (سبک، فقط CSS) */
function GateBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_90%_70%_at_70%_-10%,rgba(13,148,136,.28),transparent_60%),radial-gradient(ellipse_70%_60%_at_15%_105%,rgba(21,94,90,.30),transparent_55%)]" />
      <div className="absolute -right-32 -top-32 h-[26rem] w-[26rem] rounded-full opacity-50 blur-[90px] [background:conic-gradient(from_120deg_at_50%_50%,#0d9488,#04211e,#14b8a6,#04211e,#0d9488)] [animation:gateFloat_14s_ease-in-out_infinite]" />
      <div className="absolute -bottom-36 -left-28 h-[22rem] w-[22rem] rounded-full opacity-40 blur-[90px] [background:conic-gradient(from_310deg_at_50%_50%,#b45309,#04211e,#f59e0b,#04211e,#b45309)] [animation:gateFloat_18s_ease-in-out_infinite_reverse]" />
      <div className="absolute inset-0 opacity-[.05] [background-image:linear-gradient(rgba(255,255,255,.5)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.5)_1px,transparent_1px)] [background-size:52px_52px] [mask-image:radial-gradient(ellipse_at_center,black_25%,transparent_72%)]" />
      <style>{`@keyframes gateFloat { 0%,100% { transform: translate3d(0,0,0) scale(1) } 50% { transform: translate3d(-30px,26px,0) scale(1.08) } }`}</style>
    </div>
  );
}

/** نشان برند کوچک */
function GateMark() {
  return (
    <svg viewBox="0 0 96 96" className="h-12 w-12" fill="none" role="img" aria-label="نشان Rental OS">
      <defs>
        <linearGradient id="gateMarkGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#2dd4bf" />
          <stop offset="55%" stopColor="#14b8a6" />
          <stop offset="100%" stopColor="#f59e0b" />
        </linearGradient>
      </defs>
      <rect x="18" y="22" width="60" height="56" rx="13" stroke="url(#gateMarkGrad)" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M34 12 v10" stroke="#2dd4bf" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M62 12 v10" stroke="#2dd4bf" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M34 52 l10 10 l20 -21" stroke="#fbbf24" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

interface AuthGateProps {
  action: GateAction;
  /** بعد از موفقیت احراز هویت (توکن در localStorage ذخیره شده) صدا زده می‌شود */
  onAuthed: (opts?: { view?: "app" | "superadmin" }) => void;
}

export function AuthGate({ action, onAuthed }: AuthGateProps) {
  const { toast } = useToast();
  const [demoPhase, setDemoPhase] = React.useState<"running" | "error">("running");
  const [demoStage, setDemoStage] = React.useState(0);
  const [demoFact, setDemoFact] = React.useState(0);
  const [demoAttempts, setDemoAttempts] = React.useState(0);
  const [trialCreds, setTrialCreds] = React.useState<TrialCredentials | null>(null);
  const [authOpen, setAuthOpen] = React.useState(true);
  const startedRef = React.useRef(false);

  // چرخش مراحل/نکات دمو (فقط در فاز running)
  React.useEffect(() => {
    if (action !== "demo" || demoPhase !== "running") return;
    const t1 = setInterval(() => setDemoStage((i) => (i + 1) % DEMO_STAGES.length), 3200);
    const t2 = setInterval(() => setDemoFact((i) => (i + 1) % DEMO_FACTS.length), 6500);
    return () => { clearInterval(t1); clearInterval(t2); };
  }, [action, demoPhase]);

  /** ورود به دمو — همان الگوی ۵ تلاش backoff از AppShell (تضمین پایداری) */
  const runDemoAccess = React.useCallback(async () => {
    setDemoPhase("running");
    setDemoAttempts((a) => a + 1);
    try {
      const MAX_ATTEMPTS = 5;
      const BACKOFF_MS = [1200, 3000, 7000, 15000];
      let res: Response | null = null;
      let lastNetErr: unknown = null;
      for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
        try {
          res = await fetch("/api/demo/access", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
          });
          if (res.status >= 500) {
            lastNetErr = new Error(`سرور موقتاً در دسترس نیست (${res.status})`);
            res = null;
          } else {
            break;
          }
        } catch (netErr) {
          lastNetErr = netErr;
          res = null;
        }
        if (attempt < MAX_ATTEMPTS - 1) {
          await new Promise((r) => setTimeout(r, BACKOFF_MS[attempt] ?? 15000));
        }
      }
      if (!res) {
        throw lastNetErr instanceof Error
          ? lastNetErr
          : new Error("سرور موقتاً در دسترس نیست — لطفاً چند لحظه بعد دوباره تلاش کنید.");
      }
      const data = await res.json();
      if (!data.success || !data.token) {
        throw new Error(data.error || "خطا در ورود دمو");
      }
      try {
        localStorage.setItem(USER_TOKEN_KEY, data.token);
        localStorage.setItem(DEMO_STORAGE_KEY, "true");
        markAuthCookie(); // آینهٔ کوکی برای تصمیم سریع سرور در /app
      } catch { /* private mode */ }
      toast({
        title: "ورود به حالت دمو",
        description: "محیط دمو با داده‌های نمونه آماده است — پنل در حال باز شدن…",
      });
      onAuthed({ view: "app" });
    } catch (err) {
      setDemoPhase("error");
      toast({
        title: "خطا در ورود دمو",
        description: err instanceof Error ? err.message : "لطفاً دوباره تلاش کنید.",
        variant: "destructive",
        duration: 8000,
      });
    }
  }, [toast, onAuthed]);

  // اجرای خودکار دمو فقط یک‌بار در عمر کامپوننت
  React.useEffect(() => {
    if (action !== "demo" || startedRef.current) return;
    startedRef.current = true;
    void runDemoAccess();
  }, [action, runDemoAccess]);

  /** ساخت حساب تریال — همان الگوی AppShell با ۵ تلاش backoff */
  const handleTrialCreate = React.useCallback(async (): Promise<void> => {
    let referralCode: string | null = null;
    try {
      referralCode = localStorage.getItem("hoshhesab_referral_code");
    } catch { /* ignore */ }
    let deviceFingerprint: string | undefined;
    try {
      const { getDeviceFingerprint } = await import("@/lib/device-fingerprint");
      deviceFingerprint = await getDeviceFingerprint();
    } catch { /* بدون fp — سرور از IP+UA می‌سازد */ }
    const body = JSON.stringify({
      companyName: undefined,
      referralCode: referralCode || undefined,
      deviceFingerprint: deviceFingerprint || undefined,
    });

    const MAX_ATTEMPTS = 5;
    const BACKOFF_MS = [1500, 4000, 10000, 20000];
    let res: Response | null = null;
    let lastNetErr: unknown = null;
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      try {
        res = await fetch("/api/trial/create", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body,
        });
        if (res.status >= 500) {
          lastNetErr = new Error(`سرور موقتاً در دسترس نیست (${res.status})`);
          res = null;
        } else {
          break;
        }
      } catch (netErr) {
        lastNetErr = netErr;
        res = null;
      }
      if (attempt < MAX_ATTEMPTS - 1) {
        await new Promise((r) => setTimeout(r, BACKOFF_MS[attempt] ?? 20000));
      }
    }
    if (!res) {
      throw lastNetErr instanceof Error
        ? lastNetErr
        : new Error("سرور موقتاً در دسترس نیست — لطفاً چند لحظه بعد دوباره تلاش کنید.");
    }
    const data = await res.json();
    if (!data.success || !data.token) {
      throw new Error(data.error || "خطا در ساخت حساب تریال");
    }
    try {
      localStorage.setItem(USER_TOKEN_KEY, data.token);
      localStorage.removeItem(DEMO_STORAGE_KEY);
      markAuthCookie();
    } catch { /* ignore */ }
    // نمایش اطلاعات ورود (باید ذخیره شود!) سپس ورود به پنل
    setTrialCreds({
      username: data.user.username,
      password: data.user.password,
      trialEndsAt: data.trialEndsAt,
      companyName: data.tenant?.name,
    });
    toast({
      title: "حساب تریال ساخته شد",
      description: "۷ روز رایگان فعال است — اطلاعات ورود را ذخیره کنید.",
    });
  }, [toast]);

  /** ورود موفق کاربر از فرم AuthView */
  const handleUserLoginSuccess = React.useCallback(
    (token: string) => {
      try {
        localStorage.setItem(USER_TOKEN_KEY, token);
        localStorage.removeItem(DEMO_STORAGE_KEY);
        markAuthCookie();
      } catch { /* ignore */ }
      toast({
        title: "ورود موفق",
        description: "به پنل Rental OS خوش آمدید.",
      });
      onAuthed({ view: "app" });
    },
    [toast, onAuthed]
  );

  /** ورود موفق سوپرادمین — AppShell با last_view=superadmin مونت می‌شود */
  const handleSuperAdminLoginSuccess = React.useCallback(
    (
      _token: string,
      _admin: { id: string; username: string; role: string }
    ) => {
      try {
        sessionStorage.setItem("hoshhesab_last_view", "superadmin");
      } catch { /* ignore */ }
      toast({
        title: "ورود موفق",
        description: "به پنل مدیریت Rental OS خوش آمدید.",
      });
      onAuthed({ view: "superadmin" });
    },
    [toast, onAuthed]
  );

  // ─── حالت دمو: صفحهٔ پیشرفت خودکار ───
  if (action === "demo" && demoPhase === "running") {
    return (
      <div dir="rtl" className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#031d1a] px-4 text-white">
        <GateBackdrop />
        <div className="relative z-10 w-full max-w-md text-center">
          <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-3xl border border-teal-300/20 bg-white/5 backdrop-blur-sm [animation:gateBreathe_4.5s_ease-in-out_infinite]">
            <GateMark />
          </div>
          <h1 className="text-lg font-extrabold tracking-tight">Rental OS</h1>
          <p className="mt-1 text-[13px] text-teal-100/70">ورود به محیط دمو</p>

          <div className="mt-6 overflow-hidden rounded-full bg-white/10">
            <div className="h-1.5 rounded-full bg-gradient-to-l from-teal-300 via-teal-400 to-amber-400 [animation:gateBar_1.15s_cubic-bezier(.4,.0,.2,1)_infinite]" style={{ width: "55%" }} />
          </div>
          <div className="mt-3 flex items-center justify-center gap-2 text-[12.5px] text-teal-100/85">
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            {DEMO_STAGES[demoStage]}
          </div>

          <div className="mt-6 min-h-[3.5rem] rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm">
            <p key={demoFact} className="text-[12.5px] leading-6 text-white/75 [animation:gateFadeIn_.55s_ease_both]">
              {DEMO_FACTS[demoFact]}
            </p>
          </div>

          <div className="mt-5 flex items-center justify-center gap-1.5" aria-hidden="true">
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-teal-300" />
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-teal-300 [animation-delay:150ms]" />
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-amber-300 [animation-delay:300ms]" />
          </div>
          <style>{`
            @keyframes gateBar { 0% { transform: translateX(115%);} 100% { transform: translateX(-135%);} }
            @keyframes gateBreathe { 0%,100% { transform: translateY(0);} 50% { transform: translateY(-8px);} }
            @keyframes gateFadeIn { from { opacity: 0; transform: translateY(6px);} to { opacity: 1; transform: none;} }
          `}</style>
        </div>
      </div>
    );
  }

  // ─── حالت دمو: خطا پس از تلاش‌ها ───
  if (action === "demo" && demoPhase === "error") {
    return (
      <div dir="rtl" className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#031d1a] px-4 text-white">
        <GateBackdrop />
        <div className="relative z-10 w-full max-w-md rounded-3xl border border-white/10 bg-white/5 p-7 text-center shadow-2xl backdrop-blur-md">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-400/15">
            <RefreshCw className="h-7 w-7 text-amber-300" aria-hidden="true" />
          </div>
          <h2 className="text-base font-bold">ورود به دمو کامل نشد</h2>
          <p className="mt-2 text-[13px] leading-6 text-white/70">
            سرور در حال آماده‌سازی است. معمولاً چند ثانیه بعد درست می‌شود.
            {demoAttempts > 1 ? <> (تلاش {toPersianDigits(demoAttempts)})</> : null}
          </p>
          <button
            type="button"
            onClick={() => void runDemoAccess()}
            className="mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-teal-400 to-teal-500 text-sm font-bold text-[#032723] shadow-lg shadow-teal-500/25 transition hover:brightness-110 active:scale-[.98]"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            تلاش مجدد فوری
          </button>
          <Link
            href="/"
            className="mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-5 text-[13px] font-semibold text-white/80 transition hover:bg-white/10"
          >
            <Home className="h-4 w-4" aria-hidden="true" />
            بازگشت به صفحهٔ اصلی
          </Link>
        </div>
      </div>
    );
  }

  // ─── حالت trial/login: فرم احراز هویت تمام‌صفحه ───
  return (
    <div dir="rtl" className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#031d1a] px-4 py-10 text-white">
      <GateBackdrop />
      <div className="relative z-10 flex w-full max-w-md flex-col items-center">
        <div className="mb-6 flex flex-col items-center">
          <GateMark />
          <h1 className="mt-3 text-lg font-extrabold tracking-tight">Rental OS</h1>
          <p className="mt-1 text-[12.5px] text-teal-100/70">
            {action === "trial" ? "ساخت حساب ۷ روز رایگان" : "ورود به حساب کاربری"}
          </p>
        </div>

        <div className="w-full rounded-3xl border border-white/10 bg-white/[0.04] p-2 shadow-2xl backdrop-blur-md">
          <SafeBoundary>
            <AuthView
              open={authOpen}
              onOpenChange={(o) => {
                setAuthOpen(o);
                // بستن مودال بدون ورود → بازگشت به لندینگ (نه صفحهٔ خالی)
                if (!o) {
                  window.location.assign("/");
                }
              }}
              onTrialCreate={handleTrialCreate}
              onUserLoginSuccess={handleUserLoginSuccess}
              onSuperAdminLoginSuccess={handleSuperAdminLoginSuccess}
              onDemoAccess={() => window.location.assign("/auth?start=demo")}
            />
          </SafeBoundary>
        </div>

        <div className="mt-5 flex items-center gap-2 text-[11.5px] text-white/50">
          <ShieldCheck className="h-3.5 w-3.5 text-teal-300/70" aria-hidden="true" />
          اتصال امن • داده‌ها روی سرور شما • بدون نیاز به کارت بانکی
        </div>
        <Link href="/" className="mt-4 inline-flex items-center gap-1.5 text-[12px] font-semibold text-teal-200/80 transition hover:text-teal-100">
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          بازگشت به صفحهٔ اصلی
        </Link>
      </div>

      {/* مودال موفقیت تریال — نمایش اطلاعات ورود قبل از ورود به پنل */}
      <TrialSuccessModal
        open={!!trialCreds}
        onOpenChange={(o) => { if (!o) setTrialCreds(null); }}
        credentials={trialCreds}
        onEnterPanel={() => onAuthed({ view: "app" })}
      />
    </div>
  );
}
