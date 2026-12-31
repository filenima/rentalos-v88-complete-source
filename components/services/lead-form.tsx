"use client";

import * as React from "react";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import { CONTACT } from "@/components/marketing/contact-info";

/* ============================================================
 * components/services/lead-form.tsx — فرم جذب لید صفحات خدمات
 * ============================================================
 * فرم سبک (نام + شماره + توضیح نیاز) — ارسال از دو مسیر:
 *  ۱) POST /api/partners/request (اگر در دسترس بود — ثبت رسمی لید)
 *  ۲) fallback: بازکردن واتس‌اپ با متن پیش‌پرشده (همیشه کار می‌کند)
 * پس از موفقیت، کاربر با یک کلیک به گفت‌وگوی واتس‌اپ هدایت می‌شود؛
 * هیچ لیدی در سکوت گم نمی‌شود.
 * ============================================================ */

interface Props {
  /** برچسب دکمهٔ ارسال */
  submitLabel?: string;
  /** موضوع پیش‌فرض (نام سرویس) */
  topic?: string;
  /** زبان برچسب‌های فرم */
  locale?: "fa" | "en";
}

export function ServiceLeadForm({ submitLabel = "درخواست مشاورهٔ رایگان", topic, locale = "fa" }: Props) {
  const en = locale === "en";
  const [name, setName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [note, setNote] = React.useState("");
  const [state, setState] = React.useState<"idle" | "loading" | "done" | "manual">("idle");

  const waText = encodeURIComponent(
    en
      ? `Hello, I'd like a consultation.\nName: ${name || "—"}\nPhone: ${phone || "—"}\nTopic: ${topic || "Rental OS growth services"}${note ? `\nNotes: ${note}` : ""}`
      : `سلام، درخواست مشاوره دارم.\nنام: ${name || "—"}\nشماره: ${phone || "—"}\nموضوع: ${topic || "خدمات رشد رنتال"}${note ? `\nتوضیح: ${note}` : ""}`
  );
  const waLink = `https://wa.me/${CONTACT.whatsapp}?text=${waText}`;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (state === "loading") return;
    if (phone.replace(/\D/g, "").length < 8) {
      setState("manual");
      return;
    }
    setState("loading");
    try {
      const res = await fetch("/api/partners/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email: "",
          phone,
          company: topic || (en ? "Rental OS services" : "خدمات رنتال"),
          message: note,
        }),
      });
      setState(res.ok ? "done" : "manual");
    } catch {
      setState("manual"); // آفلاین/خطا → مسیر واتس‌اپ
    }
  };

  const inputCls =
    "h-12 w-full rounded-xl border border-white/10 bg-white/[0.05] px-4 text-sm text-white placeholder:text-slate-400 backdrop-blur-sm transition-all focus:border-emerald-400/60 focus:bg-white/[0.08] focus:outline-none";

  return (
    <form
      onSubmit={submit}
      dir={en ? "ltr" : "rtl"}
      className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 backdrop-blur-md sm:p-7"
      noValidate
    >
      <div className="grid gap-3.5 sm:grid-cols-2">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={en ? "Full name" : "نام و نام خانوادگی"}
          autoComplete="name"
          className={inputCls}
          aria-label={en ? "Full name" : "نام و نام خانوادگی"}
        />
        <input
          type="tel"
          inputMode="tel"
          dir="ltr"
          value={phone}
          onChange={(e) => {
            setPhone(e.target.value);
            if (state !== "idle") setState("idle");
          }}
          placeholder={en ? "+1 / +98 …" : "0912 000 0000"}
          autoComplete="tel"
          className={`${inputCls} text-center font-semibold tracking-wide`}
          aria-label={en ? "Phone number" : "شمارهٔ تماس"}
          required
        />
      </div>
      <textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder={en ? "What do you need? (rental business type, equipment count, rough budget…)" : "چه چیزی لازم دارید؟ (نوع کسب‌وکار اجاره‌ای، تعداد تجهیزات، بودجهٔ حدودی…)"}
        rows={4}
        className="mt-3.5 w-full resize-none rounded-xl border border-white/10 bg-white/[0.05] px-4 py-3 text-sm leading-7 text-white placeholder:text-slate-400 backdrop-blur-sm transition-all focus:border-emerald-400/60 focus:bg-white/[0.08] focus:outline-none"
        aria-label={en ? "Notes" : "توضیح نیاز"}
      />

      {state === "done" ? (
        <div className="mt-4 rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-3.5">
          <p className="flex items-center gap-2 text-sm font-extrabold text-emerald-300">
            <CheckCircle2 className="h-4.5 w-4.5" />
            {en ? "Your request is registered — we will call you within one business day." : "درخواست شما ثبت شد — تا پایان امروزِ کاری تماس می‌گیریم."}
          </p>
          <a
            href={waLink}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2.5 inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-500 px-4 text-[13px] font-bold text-white transition-colors hover:bg-emerald-400"
          >
            <Send className="h-3.5 w-3.5" />
            {en ? "In a hurry? Chat with us on WhatsApp right now" : "اگر عجله دارید، همین حالا در واتس‌اپ گفت‌وگو کنیم"}
          </a>
        </div>
      ) : state === "manual" ? (
        <div className="mt-4 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3.5">
          <p className="text-[13px] font-bold leading-6 text-amber-200">
            {en ? "For instant submission, tap the button below — a WhatsApp chat opens with this form\u2019s details prefilled." : "برای ثبت سریع، روی دکمهٔ زیر بزنید — گفت‌وگو در واتس‌اپ باز می‌شود و اطلاعات همین فرم همراهش است."}
          </p>
          <a
            href={waLink}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2.5 inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-500 px-4 text-[13px] font-bold text-white transition-colors hover:bg-emerald-400"
          >
            <Send className="h-3.5 w-3.5" />
            {en ? "Send request on WhatsApp" : "ارسال درخواست در واتس‌اپ"}
          </a>
        </div>
      ) : (
        <button
          type="submit"
          disabled={state === "loading"}
          className="mt-4 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-6 text-sm font-extrabold text-white shadow-lg shadow-emerald-500/25 transition-all hover:-translate-y-0.5 hover:bg-emerald-400 disabled:pointer-events-none disabled:opacity-60"
        >
          {state === "loading" ? <Loader2 className="h-4.5 w-4.5 animate-spin" /> : <Send className="h-4.5 w-4.5" />}
          {submitLabel}
        </button>
      )}

      <p className="mt-3.5 text-[11px] leading-5 text-slate-400">
        {en ? "Your info is used only for this consultation — no spam, no third parties." : "اطلاعات شما فقط برای تماس مشاوره استفاده می‌شود؛ بدون اسپم و بدون نقل به شخص ثالث."}
      </p>
    </form>
  );
}
