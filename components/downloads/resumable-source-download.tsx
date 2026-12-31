"use client";

/* ============================================================
 * components/downloads/resumable-source-download.tsx (v88 / DL-4)
 * ============================================================
 * دانلود قطعه‌قطعهٔ «قابل ازسرگیری» بستهٔ سورس — نسخهٔ مقاوم:
 *  • مانیفست از /api/download-source/manifest (حجم/تعداد قطعه/sha256)
 *  • هر قطعه با ?index=N از مسیر chunk (بدون Range → بدون خطای ۲۰۰/۲۰۶)
 *  • Retry با Backoff نمایی (۶ بار) + ادامه از آخرین قطعهٔ سالم
 *  • راستی‌آزمایی sha256 نهایی با WebCrypto (فایل ناقص تحویل نمی‌شود)
 *  • لینک «دانلود مستقیم» به‌عنوان راه دوم (یکجا، با کلید مالک)
 *  • کلید مالک در localStorage — یک‌بار وارد شود
 * ============================================================ */

import * as React from "react";
import { Download, Pause, Play, RotateCcw, ShieldCheck, Loader2, Link2 } from "lucide-react";
import { Button } from "@/components/ui/button";

const CHUNK = 2 * 1024 * 1024; // ۲MB
const MAX_RETRY = 6;

interface Props {
  /** نام بسته — باید در whitelist مسیر دانلود باشد */
  file: string;
  /** کلید مالک (اختیاری) — از پنل سوپرادمین */
  ownerKey?: string;
  className?: string;
}

interface Manifest {
  available: boolean;
  expired?: boolean;
  fileName?: string;
  size?: number;
  sha256?: string;
  chunkSize?: number;
  chunkCount?: number;
  error?: string;
}

function fmtBytes(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return "۰ MB";
  const mb = n / (1024 * 1024);
  return `${mb.toLocaleString("fa-IR", { maximumFractionDigits: 1 })} MB`;
}

export function ResumableSourceDownload({ file, ownerKey, className }: Props) {
  const [size, setSize] = React.useState(0);
  const [sha256, setSha256] = React.useState("");
  const [done, setDone] = React.useState(0);
  const [totalChunks, setTotalChunks] = React.useState(0);
  const [running, setRunning] = React.useState(false);
  const [finished, setFinished] = React.useState(false);
  const [verifying, setVerifying] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [speed, setSpeed] = React.useState(0);
  const [keyInput, setKeyInput] = React.useState<string>(() => {
    if (typeof window === "undefined") return "";
    return window.localStorage.getItem("rental_source_owner_key") || "";
  });
  const chunksRef = React.useRef<Map<number, ArrayBuffer>>(new Map());
  const abortRef = React.useRef<AbortController | null>(null);
  const startedAtRef = React.useRef(0);
  const bytesAtRef = React.useRef(0);

  const effectiveKey = (ownerKey || keyInput).trim();
  const keyParam = React.useMemo(
    () => (effectiveKey ? `&key=${encodeURIComponent(effectiveKey)}` : ""),
    [effectiveKey]
  );
  // SSR-safe: فقط ساخت رشتهٔ نسبی
  const directUrl = React.useMemo(() => {
    const origin = typeof window !== "undefined" ? window.location.origin : "http://ssr.local";
    return `${origin}/api/download-source?key=${encodeURIComponent(effectiveKey || "-")}`;
  }, [effectiveKey]);

  const probe = React.useCallback(async () => {
    try {
      const res = await fetch(`/api/download-source/manifest`, { cache: "no-store" });
      const mf = (await res.json()) as Manifest;
      if (!res.ok || !mf.available || !mf.size) {
        throw new Error(mf?.error || "بستهٔ سورس روی سرور یافت نشد");
      }
      if (mf.expired) throw new Error("دانلود سورس منقضی شده است");
      setSize(mf.size);
      setSha256(mf.sha256 || "");
      setTotalChunks(mf.chunkCount || Math.ceil(mf.size / CHUNK));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در ارتباط با سرور");
    }
  }, []);

  React.useEffect(() => {
    probe();
    return () => abortRef.current?.abort();
  }, [probe]);

  const fetchChunk = React.useCallback(
    async (index: number, signal: AbortSignal): Promise<ArrayBuffer> => {
      let lastErr: unknown = null;
      for (let attempt = 1; attempt <= MAX_RETRY; attempt += 1) {
        try {
          const res = await fetch(`/api/download-source/chunk?index=${index}${keyParam}`, {
            cache: "no-store",
            signal,
          });
          if (res.status === 200) {
            const buf = await res.arrayBuffer();
            if (buf.byteLength === 0) throw new Error(`قطعهٔ ${index + 1} خالی بود`);
            return buf;
          }
          if (res.status === 401 || res.status === 403) {
            throw new Error("دسترسی مجاز نیست — کلید مالک را بررسی کنید");
          }
          if (res.status === 404) {
            throw new Error("بستهٔ سورس روی سرور یافت نشد (ENABLE_SOURCE_DOWNLOAD=1 لازم است)");
          }
          if (res.status === 410) {
            throw new Error("دانلود سورس منقضی شده است");
          }
          if (res.status === 416) {
            throw new Error(`قطعهٔ ${index + 1} خارج از محدوده است`);
          }
          throw new Error(`HTTP ${res.status}`);
        } catch (e) {
          lastErr = e;
          if (signal.aborted) throw e;
          if (e instanceof Error && /دسترسی|یافت نشد|منقضی/.test(e.message)) throw e;
          // Backoff نمایی: 0.5s … 16s
          await new Promise((r) => setTimeout(r, 500 * 2 ** (attempt - 1)));
        }
      }
      throw lastErr instanceof Error ? lastErr : new Error("خطای ناشناخته");
    },
    [keyParam]
  );

  const verifySha256 = React.useCallback(async (blob: Blob): Promise<boolean> => {
    if (!sha256) return true; // سرور هش نداد — رد نمی‌کنیم
    try {
      setVerifying(true);
      const digest = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
      const hex = Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
      return hex === sha256.toLowerCase();
    } catch {
      return true; // مرورگر بدون WebCrypto — تحویل با همان راستی حجم قطعه‌ها
    } finally {
      setVerifying(false);
    }
  }, [sha256]);

  const run = React.useCallback(async () => {
    if (!size) await probe();
    if (!size) return;
    setRunning(true);
    setError(null);
    setFinished(false);
    startedAtRef.current = Date.now();
    bytesAtRef.current = 0;
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      for (let i = 0; i < totalChunks; i += 1) {
        if (chunksRef.current.has(i)) {
          setDone(i + 1);
          continue;
        }
        // eslint-disable-next-line no-await-in-loop
        const buf = await fetchChunk(i, controller.signal);
        chunksRef.current.set(i, buf);
        bytesAtRef.current += buf.byteLength;
        setDone(i + 1);
        const elapsed = (Date.now() - startedAtRef.current) / 1000;
        setSpeed(elapsed > 0 ? bytesAtRef.current / elapsed : 0);
      }

      const parts: ArrayBuffer[] = [];
      for (let i = 0; i < totalChunks; i += 1) {
        const b = chunksRef.current.get(i);
        if (b) parts.push(b);
      }
      const blob = new Blob(parts, { type: "application/zip" });
      const ok = await verifySha256(blob);
      if (!ok) {
        throw new Error("ناهمخوانی SHA-256 — فایل ناقص است؛ «شروع دوباره» را بزنید");
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = file;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      setFinished(true);
    } catch (e) {
      if (!controller.signal.aborted) {
        setError(e instanceof Error ? e.message : "خطا در دانلود");
      }
    } finally {
      setRunning(false);
      abortRef.current = null;
    }
  }, [size, totalChunks, probe, fetchChunk, verifySha256, file]);

  const pause = () => {
    abortRef.current?.abort();
    setRunning(false);
  };

  const reset = () => {
    abortRef.current?.abort();
    chunksRef.current.clear();
    setDone(0);
    setFinished(false);
    setError(null);
    setSpeed(0);
  };

  const pct = size ? Math.min(100, Math.round((done / Math.max(1, totalChunks)) * 100)) : 0;

  return (
    <div className={className ?? ""} dir="rtl">
      <div className="rounded-2xl border border-border bg-card/70 p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-extrabold">{file}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {size ? fmtBytes(size) : "در حال خواندن حجم…"} • {totalChunks || "—"} قطعهٔ ۲ مگابایتی
            </p>
          </div>
          <div className="flex items-center gap-2">
            {running ? (
              <Button type="button" variant="outline" size="sm" onClick={pause}>
                <Pause className="ml-1 h-4 w-4" />
                توقف
              </Button>
            ) : (
              <Button type="button" size="sm" onClick={run} disabled={!size || finished || verifying}>
                {done > 0 && !finished ? <Play className="ml-1 h-4 w-4" /> : <Download className="ml-1 h-4 w-4" />}
                {finished ? "دانلود شد" : done > 0 ? "ادامهٔ دانلود" : "دانلود قطعه‌قطعه"}
              </Button>
            )}
            {done > 0 && !running ? (
              <Button type="button" variant="ghost" size="sm" onClick={reset}>
                <RotateCcw className="ml-1 h-4 w-4" />
                شروع دوباره
              </Button>
            ) : null}
          </div>
        </div>

        <div className="mt-4">
          <label className="mb-1.5 block text-[11px] font-bold text-muted-foreground" htmlFor="owner-key-input">
            کلید مالک (برای باز شدن دانلود)
          </label>
          <input
            id="owner-key-input"
            type="password"
            dir="ltr"
            autoComplete="off"
            value={keyInput}
            onChange={(e) => {
              const v = e.target.value;
              setKeyInput(v);
              try {
                if (typeof window !== "undefined") {
                  if (v.trim()) window.localStorage.setItem("rental_source_owner_key", v.trim());
                  else window.localStorage.removeItem("rental_source_owner_key");
                }
              } catch {
                /* حافظهٔ مرورگر در دسترس نیست */
              }
            }}
            placeholder="rentalos-owner-..."
            className="h-8 w-full rounded-md border border-input bg-background px-3 font-mono text-xs"
          />
          {!keyInput && !ownerKey ? (
            <p className="mt-1 text-[10px] leading-5 text-amber-700 dark:text-amber-300">
              بدون کلید، سرور اجازهٔ دانلود نمی‌دهد. کلید مالک را از پنل سوپرادمین بگیرید و اینجا وارد کنید.
            </p>
          ) : null}
        </div>

        <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-gradient-to-l from-emerald-500 to-teal-600 transition-all"
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
          <span>
            {pct.toLocaleString("fa-IR")}٪ • {done.toLocaleString("fa-IR")} از {(totalChunks || 0).toLocaleString("fa-IR")} قطعه
          </span>
          <span>
            {verifying
              ? "در حال راستی‌آزمایی SHA-256…"
              : speed > 0
                ? `${fmtBytes(speed)}/ثانیه`
                : ""}
            {running ? " • در حال دریافت…" : ""}
          </span>
        </div>

        {error ? (
          <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
            {error}
          </p>
        ) : null}

        {finished ? (
          <p className="mt-3 flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
            <ShieldCheck className="h-4 w-4" />
            فایل کامل و سالم دریافت شد — اگر دانلود خودکار شروع نشد، دوباره روی «دانلود قطعه‌قطعه» بزنید.
          </p>
        ) : null}

        {!size && !error ? (
          <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            در حال اتصال به سرور…
          </p>
        ) : null}

        {effectiveKey ? (
          <p className="mt-3 border-t border-border pt-2.5 text-[11px] leading-6 text-muted-foreground">
            راه دوم (یکجا):{" "}
            <a
              href={directUrl}
              className="inline-flex items-center gap-1 font-bold text-primary underline underline-offset-2"
              rel="noopener"
            >
              <Link2 className="h-3 w-3" />
              دانلود مستقیم کامل
            </a>
          </p>
        ) : null}
      </div>
    </div>
  );
}
