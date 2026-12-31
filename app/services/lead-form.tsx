"use client";

/* ============================================================
 * app/services/lead-form.tsx — فرم جذب لید (فارسی)
 * ------------------------------------------------------------
 * POST /api/leads — { name, phone, businessType?, message?, source, page }
 * اعتبارسنجی موبایل ایران (۰۹xxxxxxxxx) + حالت‌های ارسال/خطا/موفق
 * طراحی هماهنگ با LeadFormSection (پس‌زمینهٔ تیره slate-950)
 * ============================================================ */

import { useState } from "react";
import { CheckCircle2, Loader2, Send, TriangleAlert } from "lucide-react";

const BUSINESS_TYPES = [
  "اجاره تجهیزات رویداد و صحنه",
  "اجاره تجهیزات ساختمانی",
  "اجاره خودرو و ماشین‌آلات",
  "اجاره دوربین و تجهیزات تصویری",
  "اجاره تجهیزات پزشکی",
  "اجاره تجهیزات ورزشی و کمپینگ",
  "اجاره صوتی و نورپردازی",
  "اجاره مبلمان و دکور",
  "سایر کسب‌وکارهای اجاره‌ای",
];

const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
function normalizeDigits(raw: string): string {
  return raw
    .replace(/[۰-۹]/g, (d) => String(FA_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)));
}

type Status = "idle" | "sending" | "success" | "error";

export function LeadForm() {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [businessType, setBusinessType] = useState(BUSINESS_TYPES[0]);
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [errorMsg, setErrorMsg] = useState("");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (status === "sending") return;

    const normalizedPhone = normalizeDigits(phone).replace(/[\s()\-.]/g, "");
    if (!name.trim() || name.trim().length < 2) {
      setErrorMsg("لطفاً نام خود را کامل وارد کنید.");
      setStatus("error");
      return;
    }
    if (!/^(?:\+?98|0)?9\d{9}$/.test(normalizedPhone)) {
      setErrorMsg("شمارهٔ موبایل معتبر نیست؛ مثال درست: ۰۹۱۲۳۴۵۶۷۸۹");
      setStatus("error");
      return;
    }

    setStatus("sending");
    setErrorMsg("");
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          phone: normalizedPhone,
          businessType,
          message: message.trim() || undefined,
          source: "services-landing-fa",
          page: typeof window !== "undefined" ? window.location.pathname : "/services",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "خطا در ثبت درخواست");
      setStatus("success");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "خطای شبکه؛ دوباره تلاش کنید.");
      setStatus("error");
    }
  }

  if (status === "success") {
    return (
      <div
        dir="rtl"
        className="rounded-2xl border border-emerald-400/30 bg-emerald-400/10 p-8 text-center"
        role="status"
        aria-live="polite"
      >
        <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-400" aria-hidden="true" />
        <h3 className="mt-4 text-lg font-extrabold text-white">درخواست شما ثبت شد ✓</h3>
        <p className="mt-2 text-sm leading-7 text-emerald-100/80">
          کارشناسان رنتال حداکثر تا ۲ ساعت کاری با شما تماس می‌گیرند. تشکر از اعتماد شما!
        </p>
        <button
          type="button"
          onClick={() => {
            setStatus("idle");
            setName("");
            setPhone("");
            setMessage("");
          }}
          className="mt-5 rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-4 py-2 text-xs font-bold text-emerald-200 transition-colors hover:bg-emerald-400/20"
        >
          ثبت درخواست دیگر
        </button>
      </div>
    );
  }

  const inputCls =
    "w-full rounded-xl border border-white/15 bg-white/[0.06] px-4 py-3 text-sm text-white placeholder:text-slate-400/70 outline-none transition-all focus:border-emerald-400/60 focus:bg-white/[0.09] focus:ring-2 focus:ring-emerald-400/20";

  return (
    <form
      dir="rtl"
      onSubmit={handleSubmit}
      className="rounded-2xl border border-white/10 bg-slate-900/60 p-6 shadow-2xl backdrop-blur sm:p-8"
      noValidate
    >
      <div className="grid gap-4">
        <div>
          <label htmlFor="lead-name-fa" className="mb-1.5 block text-xs font-bold text-slate-300">
            نام و نام خانوادگی <span className="text-emerald-400">*</span>
          </label>
          <input
            id="lead-name-fa"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="مثال: امیر محمدی"
            className={inputCls}
            autoComplete="name"
            required
            maxLength={80}
          />
        </div>

        <div>
          <label htmlFor="lead-phone-fa" className="mb-1.5 block text-xs font-bold text-slate-300">
            شمارهٔ موبایل <span className="text-emerald-400">*</span>
          </label>
          <input
            id="lead-phone-fa"
            type="tel"
            inputMode="tel"
            dir="ltr"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="09123456789"
            className={`${inputCls} text-left`}
            autoComplete="tel"
            required
            maxLength={15}
          />
        </div>

        <div>
          <label htmlFor="lead-biztype-fa" className="mb-1.5 block text-xs font-bold text-slate-300">
            نوع کسب‌وکار اجاره‌ای
          </label>
          <select
            id="lead-biztype-fa"
            value={businessType}
            onChange={(e) => setBusinessType(e.target.value)}
            className={`${inputCls} cursor-pointer appearance-none`}
          >
            {BUSINESS_TYPES.map((t) => (
              <option key={t} value={t} className="bg-slate-900 text-white">
                {t}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="lead-msg-fa" className="mb-1.5 block text-xs font-bold text-slate-300">
            توضیح کوتاه (اختیاری)
          </label>
          <textarea
            id="lead-msg-fa"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="چالش اصلی شما چیست؟ سایت، سئو، تبلیغات یا خود نرم‌افزار اجاره؟"
            rows={3}
            className={`${inputCls} resize-none`}
            maxLength={600}
          />
        </div>

        {status === "error" && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-xs font-bold leading-6 text-red-200"
          >
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={status === "sending"}
          className="group mt-1 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-emerald-500 to-teal-500 px-6 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-emerald-500/25 transition-all hover:shadow-xl hover:shadow-emerald-500/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {status === "sending" ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              در حال ارسال…
            </>
          ) : (
            <>
              <Send className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" aria-hidden="true" />
              درخواست مشاورهٔ رایگان
            </>
          )}
        </button>

        <p className="text-center text-[11px] leading-5 text-slate-400/80">
          اطلاعات شما محرمانه است و فقط برای تماس مشاوره استفاده می‌شود.
        </p>
      </div>
    </form>
  );
}

export default LeadForm;
