"use client";

import * as React from "react";
import { CheckCircle2, Loader2, Send } from "lucide-react";

/* ============================================================
 * components/landing-v5/newsletter-form.tsx
 * ============================================================
 * فرم عضویت در خبرنامه (فوتر لندینگ) — POST /api/newsletter/subscribe
 *  • tone="dark": روی پس‌زمینهٔ تیرهٔ فوتر (پیش‌فرض)
 *  • tone="light": روی پس‌زمینهٔ روشن
 *  • حالت‌ها: idle → loading → success / error
 *  • بدون جمع‌آوری چیزی جز ایمیل؛ متن‌ها فارسی و RTL
 * ============================================================ */

interface NewsletterFormProps {
  tone?: "dark" | "light";
  className?: string;
  source?: string;
}

const DARK = {
  input:
    "h-11 w-full rounded-xl border border-white/15 bg-white/10 px-4 text-sm text-white placeholder:text-white/40 backdrop-blur transition-all focus:border-teal-400/60 focus:bg-white/15 focus:outline-none",
  button:
    "inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-teal-500 px-5 text-sm font-extrabold text-white shadow-lg shadow-teal-500/25 transition-all hover:-translate-y-0.5 hover:bg-teal-400",
  note: "text-white/50",
};

const LIGHT = {
  input:
    "h-11 w-full rounded-xl border border-border bg-background px-4 text-sm text-foreground placeholder:text-muted-foreground/60 transition-all focus:border-teal-500/60 focus:outline-none",
  button:
    "inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-teal-600 px-5 text-sm font-extrabold text-white shadow-lg shadow-teal-600/20 transition-all hover:-translate-y-0.5 hover:bg-teal-500",
  note: "text-muted-foreground",
};

export function NewsletterForm({ tone = "dark", className = "", source = "landing-footer" }: NewsletterFormProps) {
  const [email, setEmail] = React.useState("");
  const [state, setState] = React.useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = React.useState("");
  const theme = tone === "dark" ? DARK : LIGHT;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (state === "loading") return;
    setState("loading");
    setMessage("");
    try {
      const res = await fetch("/api/newsletter/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, source }),
      });
      const data = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
      if (res.ok) {
        setState("success");
        setMessage(data.message || "عضویت شما ثبت شد — خوش آمدید!");
        setEmail("");
      } else {
        setState("error");
        setMessage(data.error || "خطا در ثبت عضویت — دوباره تلاش کنید");
      }
    } catch {
      setState("error");
      setMessage("ارتباط با سرور برقرار نشد — اتصال اینترنت را بررسی کنید");
    }
  };

  return (
    <form onSubmit={submit} className={`w-full ${className}`} dir="rtl" noValidate>
      <div className="flex flex-col gap-2.5 sm:flex-row">
        <label htmlFor="newsletter-email" className="sr-only">
          ایمیل شما
        </label>
        <input
          id="newsletter-email"
          type="email"
          inputMode="email"
          dir="ltr"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (state !== "idle") setState("idle");
          }}
          placeholder="you@example.com"
          className={`${theme.input} flex-1`}
          disabled={state === "loading"}
        />
        <button type="submit" className={theme.button} disabled={state === "loading" || email.length < 5}>
          {state === "loading" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : state === "success" ? (
            <CheckCircle2 className="h-4 w-4" />
          ) : (
            <Send className="h-4 w-4" />
          )}
          {state === "success" ? "ثبت شد" : "عضویت در خبرنامه"}
        </button>
      </div>

      {message && (
        <p
          role="status"
          className={`mt-2.5 text-xs font-semibold leading-6 ${
            state === "success" ? "text-emerald-400" : "text-red-400"
          }`}
        >
          {message}
        </p>
      )}

      <p className={`mt-2.5 text-[11px] leading-5 ${theme.note}`}>
        هر هفته یک نکتهٔ کاربردی مدیریت اجاره — بدون اسپم، لغو با یک کلیک.
      </p>
    </form>
  );
}
