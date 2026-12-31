/**
 * app/loading.tsx — لودر سینمایی مدرن لندینگ (W1-c / v6)
 * ===========================================================================
 * پاسخ به شکایت مالک: «انیمیشن لودینگ قدیمی/ابتدایی است».
 *
 * طراحی: تمام‌صفحه، تیرهٔ سینمایی —
 *  • نوار پیشرفت باریک بالای صفحه (ایندترمینیت، GPU-friendly)
 *  • مش گرادیانی + دو کرهٔ conic-gradient چرخان + گرین متحرک (فقط transform)
 *  • نشان برند SVG: «جعبه که به تقویم‌تیک تبدیل می‌شود» — draw-on با
 *    stroke-dashoffset (بدون JS، حلقهٔ ~۳.۲ ثانیه)
 *  • میکرو-متن فارسی چرخشی («در حال آماده‌سازی تجربهٔ اجاره…») با
 *    کاروسل CSS خالص
 *  • اسکلتون شیمری هم‌شکل لندینگ (نوار + هیرو + ۳ کارت) — فقط دسکتاپ
 *
 * سرور-کامپوننت خالص: صفر JS کلاینت، همهٔ انیمیشن‌ها CSS keyframes
 * روی transform/opacity/stroke-dashoffset هستند.
 */

const COPY_LINES = [
  "در حال آماده‌سازی تجربهٔ اجاره…",
  "باز کردن تقویم موجودی…",
  "آماده‌سازی قراردادهای دیجیتال…",
  "محاسبهٔ سودآوری هر دستگاه…",
  "تقریباً آماده‌است…",
] as const;

/** لودر سینمایی لندینگ — به‌عنوان fallback یک Suspense داخل صفحهٔ اصلی */
export function LandingCinematicLoader() {
  return (
    <div
      dir="rtl"
      lang="fa"
      role="status"
      aria-label="در حال بارگذاری Rental OS"
      className="fixed inset-0 z-[90] overflow-hidden bg-[#031d1a] font-sans text-white"
    >
      <style>{`
        /* ── نوار پیشرفت بالای صفحه ─────────────────────────── */
        @keyframes rl-bar { 0% { transform: translateX(115%); } 100% { transform: translateX(-135%); } }
        .rl-bar { animation: rl-bar 1.15s cubic-bezier(.4,.0,.2,1) infinite; will-change: transform; }

        /* ── کره‌های conic چرخان (GPU: transform) ───────────── */
        @keyframes rl-orb-a { 0%,100% { transform: translate3d(0,0,0) rotate(0deg) scale(1); } 50% { transform: translate3d(-40px,34px,0) rotate(180deg) scale(1.12); } }
        @keyframes rl-orb-b { 0%,100% { transform: translate3d(0,0,0) rotate(0deg) scale(1.05); } 50% { transform: translate3d(36px,-28px,0) rotate(-180deg) scale(.94); } }
        .rl-orb-a { animation: rl-orb-a 14s ease-in-out infinite; will-change: transform; }
        .rl-orb-b { animation: rl-orb-b 18s ease-in-out infinite; will-change: transform; }

        /* ── گرین فیلمی (transform steps — بدون repaint) ────── */
        @keyframes rl-grain {
          0%,100% { transform: translate3d(0,0,0); } 20% { transform: translate3d(-28px,16px,0); }
          40% { transform: translate3d(18px,-24px,0); } 60% { transform: translate3d(-14px,-12px,0); }
          80% { transform: translate3d(24px,20px,0); }
        }
        .rl-grain { animation: rl-grain 1.1s steps(3) infinite; will-change: transform; }

        /* ── V7: حلقه‌های مداری دور نشان — قمرهای چرخان ────── */
        @keyframes rl-orbit { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        .rl-orbit { animation: rl-orbit 7s linear infinite; will-change: transform; }
        .rl-orbit-rev { animation: rl-orbit 11.5s linear infinite reverse; will-change: transform; }

        /* ── V7: پرتوهای شفق — هم‌زبان با هیرو ────────── */
        @keyframes rl-aurora-a { 0%,100% { transform: rotate(8deg) scaleY(1); opacity: .5; } 50% { transform: rotate(12deg) scaleY(1.18); opacity: .85; } }
        @keyframes rl-aurora-b { 0%,100% { transform: rotate(-10deg) scaleY(1.12); opacity: .35; } 50% { transform: rotate(-7deg) scaleY(.9); opacity: .6; } }
        .rl-aurora-a { animation: rl-aurora-a 15s ease-in-out infinite; will-change: transform, opacity; }
        .rl-aurora-b { animation: rl-aurora-b 18s ease-in-out infinite; will-change: transform, opacity; }

        /* ── نشان برند: جعبه → تقویم‌تیک (draw-on SVG) ──────── */
        @keyframes rl-box {
          0% { stroke-dashoffset: 232; } 44% { stroke-dashoffset: 0; }
          86% { stroke-dashoffset: 0; } 100% { stroke-dashoffset: -232; }
        }
        @keyframes rl-hang {
          0%, 30% { stroke-dashoffset: 26; } 46% { stroke-dashoffset: 0; }
          86% { stroke-dashoffset: 0; } 100% { stroke-dashoffset: -26; }
        }
        @keyframes rl-check {
          0%, 48% { stroke-dashoffset: 50; } 80% { stroke-dashoffset: 0; }
          88% { stroke-dashoffset: 0; } 100% { stroke-dashoffset: -50; }
        }
        @keyframes rl-mark-glow { 0%,100% { opacity:.35 } 50% { opacity:.9 } }
        .rl-box   { animation: rl-box 3.2s cubic-bezier(.65,.05,.36,1) infinite; }
        .rl-hang  { animation: rl-hang 3.2s cubic-bezier(.65,.05,.36,1) infinite; }
        .rl-check { animation: rl-check 3.2s cubic-bezier(.65,.05,.36,1) infinite; }
        .rl-glow  { animation: rl-mark-glow 3.2s ease-in-out infinite; }

        /* ── میکرو-متن چرخشی (کاروسل CSS) ───────────────────── */
        @keyframes rl-copy {
          0%, 15%   { transform: translateY(0); }
          20%, 35%  { transform: translateY(-1.75rem); }
          40%, 55%  { transform: translateY(-3.5rem); }
          60%, 75%  { transform: translateY(-5.25rem); }
          80%, 95%  { transform: translateY(-7rem); }
          100%      { transform: translateY(-8.75rem); }
        }
        .rl-copy { animation: rl-copy 14s cubic-bezier(.45,.05,.55,.95) infinite; will-change: transform; }

        /* ── اسکلتون شیمری ──────────────────────────────────── */
        @keyframes rl-shimmer { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }
        .rl-ghost {
          background: linear-gradient(100deg, rgba(255,255,255,.045) 32%, rgba(255,255,255,.12) 50%, rgba(255,255,255,.045) 68%);
          background-size: 220% 100%;
          border: 1px solid rgba(255,255,255,.075);
          animation: rl-shimmer 1.9s linear infinite;
        }
        @keyframes rl-breathe { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-8px); } }
        .rl-breathe { animation: rl-breathe 4.5s ease-in-out infinite; }

        @media (prefers-reduced-motion: reduce) {
          .rl-bar, .rl-orb-a, .rl-orb-b, .rl-grain, .rl-copy, .rl-ghost, .rl-breathe { animation: none !important; }
          .rl-orbit, .rl-orbit-rev, .rl-aurora-a, .rl-aurora-b { animation: none !important; }
          .rl-box { stroke-dashoffset: 0 !important; animation: none !important; }
          .rl-hang, .rl-check { stroke-dashoffset: 0 !important; animation: none !important; }
        }
      `}</style>

      {/* نوار پیشرفت باریک بالا */}
      <div className="absolute inset-x-0 top-0 z-20 h-[3px] overflow-hidden bg-white/[0.06]">
        <div className="rl-bar h-full w-[38%] rounded-full bg-gradient-to-l from-teal-300 via-teal-400 to-amber-400 shadow-[0_0_14px_rgba(45,212,191,.75)]" />
      </div>

      {/* پس‌زمینهٔ سینمایی: مش + کره‌ها + گرین + شبکهٔ ظریف */}
      <div aria-hidden="true" className="absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_90%_70%_at_70%_-10%,rgba(13,148,136,.28),transparent_60%),radial-gradient(ellipse_70%_60%_at_15%_105%,rgba(21,94,90,.30),transparent_55%),radial-gradient(ellipse_50%_45%_at_50%_45%,rgba(6,44,38,.55),transparent_70%)]" />
        <div className="rl-orb-a absolute -right-32 -top-32 h-[30rem] w-[30rem] rounded-full opacity-60 blur-[90px] [background:conic-gradient(from_120deg_at_50%_50%,#0d9488,#04211e,#14b8a6,#04211e,#0d9488)]" />
        <div className="rl-orb-b absolute -bottom-36 -left-28 h-[26rem] w-[26rem] rounded-full opacity-45 blur-[90px] [background:conic-gradient(from_310deg_at_50%_50%,#b45309,#04211e,#f59e0b,#04211e,#b45309)]" />
        <div className="rl-grain absolute -inset-24 opacity-[.05] [background-image:url(&quot;data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='180' height='180' filter='url(%23n)' opacity='.9'/%3E%3C/svg%3E&quot;)]" />
        {/* V7: پرتوهای شفق — نور زندهٔ تنفس‌دار، هم‌زبان با هیرو */}
        <div className="rl-aurora-a absolute -top-[35%] right-[8%] h-[42rem] w-[12rem] origin-top rounded-full bg-gradient-to-b from-teal-300/20 via-teal-400/10 to-transparent blur-2xl" />
        <div className="rl-aurora-b absolute -top-[30%] left-[14%] h-[36rem] w-[8rem] origin-top rounded-full bg-gradient-to-b from-amber-200/15 via-amber-300/[0.06] to-transparent blur-2xl" />
        <div className="absolute inset-0 opacity-[.06] [background-image:linear-gradient(rgba(255,255,255,.5)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.5)_1px,transparent_1px)] [background-size:52px_52px] [mask-image:radial-gradient(ellipse_at_center,black_25%,transparent_72%)]" />
        {/* نورافکن نرم بالای نشان */}
        <div className="absolute left-1/2 top-[30%] h-72 w-72 -translate-x-1/2 rounded-full bg-teal-400/[0.13] blur-3xl" />
      </div>

      {/* اسکلتون هم‌شکل لندینگ — وایرفریم پس‌زمینه (دسکتاپ) */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-6 top-20 bottom-6 hidden opacity-[0.42] md:block lg:inset-x-14">
        {/* نوار بالا */}
        <div className="flex items-center justify-between">
          <div className="rl-ghost h-9 w-36 rounded-xl" />
          <div className="flex items-center gap-2">
            <div className="rl-ghost h-8 w-20 rounded-lg" />
            <div className="rl-ghost h-8 w-20 rounded-lg" />
            <div className="rl-ghost h-8 w-24 rounded-lg" />
          </div>
        </div>
        {/* هیرو */}
        <div className="mt-6 grid flex-1 grid-cols-5 items-center gap-5">
          <div className="col-span-3 space-y-4">
            <div className="rl-ghost h-6 w-44 rounded-full" />
            <div className="rl-ghost h-12 w-full rounded-2xl" />
            <div className="rl-ghost h-12 w-4/5 rounded-2xl" />
            <div className="rl-ghost h-4 w-3/4 rounded-full" />
            <div className="flex gap-3 pt-2">
              <div className="rl-ghost h-12 w-44 rounded-xl" />
              <div className="rl-ghost h-12 w-32 rounded-xl" />
              <div className="rl-ghost h-12 w-28 rounded-xl" />
            </div>
          </div>
          <div className="rl-ghost col-span-2 h-64 rounded-3xl" />
        </div>
        {/* ۳ کارت */}
        <div className="mt-6 grid grid-cols-3 gap-5">
          <div className="rl-ghost h-32 rounded-2xl" />
          <div className="rl-ghost h-32 rounded-2xl" style={{ animationDelay: ".15s" }} />
          <div className="rl-ghost h-32 rounded-2xl" style={{ animationDelay: ".3s" }} />
        </div>
      </div>

      {/* محتوای مرکزی */}
      <div className="relative z-10 flex min-h-screen flex-col items-center justify-center px-4">
        {/* نشان برند: جعبه که تقویم‌تیک می‌شود — با حلقه‌های مداری V7 */}
        <div className="rl-breathe relative">
          <div className="rl-glow absolute -inset-8 rounded-full bg-teal-400/25 blur-2xl" aria-hidden="true" />
          {/* حلقهٔ مداری ۱ — قمر تیل */}
          <span className="rl-orbit absolute -inset-5 rounded-full border border-dashed border-teal-300/30" aria-hidden="true">
            <span className="absolute -top-[3px] right-1/2 h-1.5 w-1.5 translate-x-1/2 rounded-full bg-teal-300 shadow-[0_0_10px_rgba(45,212,191,.95)]" />
          </span>
          {/* حلقهٔ مداری ۲ — قمر کهربایی، چرخش معکوس */}
          <span className="rl-orbit-rev absolute -inset-[2.15rem] rounded-full border border-amber-200/15" aria-hidden="true">
            <span className="absolute -bottom-[2px] right-1/2 h-1 w-1 translate-x-1/2 rounded-full bg-amber-300/90 shadow-[0_0_8px_rgba(251,191,36,.8)]" />
          </span>
          <svg
            viewBox="0 0 96 96"
            className="relative h-28 w-28 sm:h-32 sm:w-32"
            role="img"
            aria-label="نشان Rental OS در حال بارگذاری"
            fill="none"
          >
            <defs>
              <linearGradient id="rlStroke" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#2dd4bf" />
                <stop offset="55%" stopColor="#14b8a6" />
                <stop offset="100%" stopColor="#f59e0b" />
              </linearGradient>
            </defs>
            {/* بدنهٔ جعبه/تقویم */}
            <rect
              x="18" y="22" width="60" height="56" rx="13"
              stroke="url(#rlStroke)" strokeWidth="4.5" strokeLinecap="round"
              strokeDasharray="232" className="rl-box"
            />
            {/* حلقه‌های تقویم */}
            <path d="M34 12 v10" stroke="#2dd4bf" strokeWidth="4.5" strokeLinecap="round" strokeDasharray="26" className="rl-hang" />
            <path d="M62 12 v10" stroke="#2dd4bf" strokeWidth="4.5" strokeLinecap="round" strokeDasharray="26" className="rl-hang" />
            {/* تیک */}
            <path
              d="M34 52 l10 10 l20 -21"
              stroke="#fbbf24" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round"
              strokeDasharray="50" className="rl-check"
            />
          </svg>
        </div>

        {/* نام برند */}
        <p className="mt-7 text-lg font-extrabold tracking-tight text-white">
          Rental OS
        </p>
        <p className="mt-1 text-[12px] font-medium text-teal-200/60">
          سیستم‌عامل مدیریت اجاره تجهیزات
        </p>

        {/* میکرو-متن چرخشی — آیتم ششم = تکرار آیتم اول برای حلقهٔ بدون پرش */}
        <div className="mt-6 h-7 overflow-hidden" aria-hidden="true">
          <div className="rl-copy">
            {[...COPY_LINES, COPY_LINES[0]].map((line, i) => (
              <p key={`${i}-${line}`} className="flex h-7 items-center justify-center gap-2 text-[13px] font-semibold text-teal-100/80">
                <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-amber-400" />
                {line}
              </p>
            ))}
          </div>
        </div>
        <p className="sr-only">{COPY_LINES[0]}</p>

        {/* سه نقطهٔ پیشرفت */}
        <div className="mt-5 flex items-center gap-1.5" aria-hidden="true">
          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-teal-300 [animation-delay:0ms]" />
          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-teal-300 [animation-delay:150ms]" />
          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-amber-300 [animation-delay:300ms]" />
        </div>
      </div>
    </div>
  );
}
