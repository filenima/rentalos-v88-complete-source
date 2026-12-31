"use client";

/* ============================================================
 * app/en/services/lead-form.tsx — Lead capture form (English)
 * ------------------------------------------------------------
 * POST /api/leads — { name, phone, businessType?, message?, source, page }
 * Matches the dark LeadFormSection shell (slate-950 background)
 * ============================================================ */

import { useState } from "react";
import { CheckCircle2, Loader2, Send, TriangleAlert } from "lucide-react";

const BUSINESS_TYPES = [
  "Event & stage equipment rental",
  "Construction equipment rental",
  "Vehicle & machinery rental",
  "Camera & video equipment rental",
  "Medical equipment rental",
  "Sports & camping gear rental",
  "Audio & lighting rental",
  "Furniture & decor rental",
  "Other rental business",
];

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

    const normalizedPhone = phone.replace(/[\s()\-.]/g, "");
    if (!name.trim() || name.trim().length < 2) {
      setErrorMsg("Please enter your full name.");
      setStatus("error");
      return;
    }
    if (!/^(?:\+?98|0)?9\d{9}$/.test(normalizedPhone) && !/^\+?\d{7,15}$/.test(normalizedPhone)) {
      setErrorMsg("Please enter a valid mobile number (e.g. +989123456789).");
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
          source: "services-landing-en",
          page: typeof window !== "undefined" ? window.location.pathname : "/en/services",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Failed to submit your request");
      setStatus("success");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Network error — please try again.");
      setStatus("error");
    }
  }

  if (status === "success") {
    return (
      <div
        dir="ltr"
        className="rounded-2xl border border-emerald-400/30 bg-emerald-400/10 p-8 text-center"
        role="status"
        aria-live="polite"
      >
        <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-400" aria-hidden="true" />
        <h3 className="mt-4 text-lg font-extrabold text-white">Your request is in ✓</h3>
        <p className="mt-2 text-sm leading-7 text-emerald-100/80">
          Our team will reach out within 2 business hours. Thank you!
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
          Submit another request
        </button>
      </div>
    );
  }

  const inputCls =
    "w-full rounded-xl border border-white/15 bg-white/[0.06] px-4 py-3 text-sm text-white placeholder:text-slate-400/70 outline-none transition-all focus:border-emerald-400/60 focus:bg-white/[0.09] focus:ring-2 focus:ring-emerald-400/20";

  return (
    <form
      dir="ltr"
      onSubmit={handleSubmit}
      className="rounded-2xl border border-white/10 bg-slate-900/60 p-6 shadow-2xl backdrop-blur sm:p-8"
      noValidate
    >
      <div className="grid gap-4">
        <div>
          <label htmlFor="lead-name-en" className="mb-1.5 block text-xs font-bold text-slate-300">
            Full name <span className="text-emerald-400">*</span>
          </label>
          <input
            id="lead-name-en"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Amir Mohammadi"
            className={inputCls}
            autoComplete="name"
            required
            maxLength={80}
          />
        </div>

        <div>
          <label htmlFor="lead-phone-en" className="mb-1.5 block text-xs font-bold text-slate-300">
            Mobile / WhatsApp <span className="text-emerald-400">*</span>
          </label>
          <input
            id="lead-phone-en"
            type="tel"
            inputMode="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+989123456789"
            className={inputCls}
            autoComplete="tel"
            required
            maxLength={18}
          />
        </div>

        <div>
          <label htmlFor="lead-biztype-en" className="mb-1.5 block text-xs font-bold text-slate-300">
            Rental business type
          </label>
          <select
            id="lead-biztype-en"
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
          <label htmlFor="lead-msg-en" className="mb-1.5 block text-xs font-bold text-slate-300">
            Short note (optional)
          </label>
          <textarea
            id="lead-msg-en"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="What is your main challenge? Website, SEO, ads, or the rental software itself?"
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
          className="group mt-1 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-6 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-emerald-500/25 transition-all hover:shadow-xl hover:shadow-emerald-500/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {status === "sending" ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Sending…
            </>
          ) : (
            <>
              <Send className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              Request free consultation
            </>
          )}
        </button>

        <p className="text-center text-[11px] leading-5 text-slate-400/80">
          Your information is confidential and used only for this consultation.
        </p>
      </div>
    </form>
  );
}

export default LeadForm;
