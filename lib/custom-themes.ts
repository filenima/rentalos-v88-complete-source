import * as React from "react";
import type { AppTheme } from "@/lib/theme-registry";

/* ============================================================
 * lib/custom-themes.ts — تم‌های رنگی سفارشی مدیر (v60 / v86)
 * ============================================================
 * ماژول «همگانی» (بدون دستور use client): کمکی‌های سرور در
 * route handler صدا زده می‌شوند و useAllThemes فقط داخل
 * کامپوننت‌های client (لانچر تم) مصرف می‌شود — مرز client در
 * خود کامپوننت است؛ db پاس داده می‌شود نه import (گراف سالم).
 * دو نیمهٔ مجزا در یک ماژول «بدون وابستگی سروری» (db پاس داده
 * می‌شود، نه import — تا گراف client نشکند):
 *
 * ۱) کمکی‌های سرور (مصرف‌شده در app/api/platform/themes/route.ts):
 *    KEY_THEMES_CUSTOM / KEY_THEMES_HIDDEN / MAX_CUSTOM_THEMES /
 *    readSettingJson / writeSettingJson / sanitizeCustomThemes /
 *    sanitizeHiddenIds / isCustomThemeId / type CustomTheme
 *
 * ۲) هوک کلاینت (مصرف‌شده در LandingThemeLauncher):
 *    useAllThemes(THEMES) — تم‌های آماده (منهای پنهان‌شده‌ها) +
 *    تم‌های سفارشی؛ برای هر تم سفارشی، CSS Variables آن از
 *    primary/accent ساخته و به‌صورت <style> تزریق می‌شود تا
 *    پیش‌نمایش زندهٔ کارت‌ها واقعی باشد.
 * ============================================================ */

/* ---------- ۱) بخش سرور (بدون import سروری) ---------- */

export const KEY_THEMES_CUSTOM = "themes_custom";
export const KEY_THEMES_HIDDEN = "themes_hidden";
export const MAX_CUSTOM_THEMES = 12;

export interface CustomTheme {
  /** شناسهٔ یکتا — همیشه با custom- شروع می‌شود */
  id: string;
  nameFa: string;
  tagline: string;
  /** رنگ اصلی — #RRGGBB */
  primary: string;
  /** رنگ تأکید — #RRGGBB */
  accent: string;
  createdAt: string;
}

/** قرارداد مینیمال PrismaClient — فقط همان دو متدی که لازم است */
interface DbLike {
  systemSettings: {
    findUnique(args: { where: { key: string } }): Promise<{ value: string } | null>;
    upsert(args: {
      where: { key: string };
      update: { value: string };
      create: { key: string; value: string };
    }): Promise<unknown>;
  };
}

export async function readSettingJson<T>(
  db: DbLike,
  key: string,
  fallback: T
): Promise<T> {
  try {
    const row = await db.systemSettings.findUnique({ where: { key } });
    if (!row) return fallback;
    const parsed = JSON.parse(row.value);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

export async function writeSettingJson(
  db: DbLike,
  key: string,
  value: unknown
): Promise<void> {
  const json = JSON.stringify(value);
  await db.systemSettings.upsert({
    where: { key },
    update: { value: json },
    create: { key, value: json },
  });
}

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

export function isCustomThemeId(id: string): boolean {
  return typeof id === "string" && id.startsWith("custom-") && id.length <= 48;
}

/** پاک‌سازی فهرست تم‌های سفارشی — ضد مقادیر خراب/تکراری */
export function sanitizeCustomThemes(raw: unknown): CustomTheme[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: CustomTheme[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const t = item as Partial<CustomTheme>;
    const id = String(t.id ?? "");
    const nameFa = String(t.nameFa ?? "").trim();
    const primary = String(t.primary ?? "").trim();
    const accent = String(t.accent ?? "").trim();
    if (
      !isCustomThemeId(id) ||
      nameFa.length < 2 ||
      nameFa.length > 24 ||
      !HEX_RE.test(primary) ||
      !HEX_RE.test(accent) ||
      seen.has(id)
    ) {
      continue;
    }
    seen.add(id);
    out.push({
      id,
      nameFa,
      tagline: String(t.tagline ?? "").trim().slice(0, 60) || "تم سفارشی",
      primary: primary.toLowerCase(),
      accent: accent.toLowerCase(),
      createdAt: String(t.createdAt ?? new Date().toISOString()).slice(0, 30),
    });
    if (out.length >= MAX_CUSTOM_THEMES) break;
  }
  return out;
}

/** پاک‌سازی فهرست شناسه‌های پنهان — فقط idهای معتبر و یکتا */
export function sanitizeHiddenIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const item of raw) {
    const id = String(item ?? "").trim();
    if (id && id.length <= 48 && !out.includes(id)) out.push(id);
  }
  return out;
}

/* ---------- ۲) بخش کلاینت ---------- */

/** پاسخ GET /api/platform/themes */
interface ThemesApiResponse {
  success: boolean;
  data?: { custom: CustomTheme[]; hidden: string[] };
}

/* کش ماژول‌سطح — بین چند نمونهٔ هوک و پاپ‌آپ‌های مختلف مشترک است */
let cache: { custom: CustomTheme[]; hidden: string[]; at: number } | null = null;
let inflight: Promise<void> | null = null;
const CACHE_TTL = 5 * 60 * 1000; // ۵ دقیقه — هدر API هم ۴۵ ثانیه کش می‌دهد

async function fetchThemes(): Promise<void> {
  if (cache && Date.now() - cache.at < CACHE_TTL) return;
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      const res = await fetch("/api/platform/themes", { cache: "no-store" });
      const json = (await res.json()) as ThemesApiResponse;
      if (json.success && json.data) {
        cache = {
          custom: sanitizeCustomThemes(json.data.custom),
          hidden: sanitizeHiddenIds(json.data.hidden),
          at: Date.now(),
        };
      }
    } catch {
      /* آفلاین/خطا — تم‌های آماده کافی‌اند */
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

/* ---------- مشتق‌گیری رنگ (بدون کتابخانه) ---------- */

function hexToRgb(hex: string): [number, number, number] {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const c = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
  return `#${c(r)}${c(g)}${c(b)}`;
}

/** ترکیب رنگ با سفید (amount 0..1) */
function mixWhite(hex: string, amount: number): string {
  const [r, g, b] = hexToRgb(hex);
  return rgbToHex(r + (255 - r) * amount, g + (255 - g) * amount, b + (255 - b) * amount);
}

/** ترکیب رنگ با مشکی (amount 0..1) */
function mixBlack(hex: string, amount: number): string {
  const [r, g, b] = hexToRgb(hex);
  return rgbToHex(r * (1 - amount), g * (1 - amount), b * (1 - amount));
}

/** روشنایی ادراکی — برای انتخاب متن سفید/تیره روی رنگ */
function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * ساخت CSS Variables تم سفارشی از primary/accent — همان قرارداد
 * بلوک‌های [data-theme="..."] در globals.css (زیرمجموعهٔ کلیدی).
 */
function cssForCustomTheme(t: CustomTheme): string {
  const onPrimary = luminance(t.primary) > 0.45 ? "#1a1a1a" : "#ffffff";
  const deep = mixBlack(t.primary, 0.25);
  const sw1 = mixWhite(t.primary, 0.18);
  const sw2 = t.accent;
  const sw3 = deep;
  const light = `
[data-theme="${t.id}"] {
  --primary: ${t.primary};
  --primary-foreground: ${onPrimary};
  --primary-deep: ${deep};
  --ring: ${t.primary};
  --accent: ${mixWhite(t.primary, 0.88)};
  --accent-foreground: ${mixBlack(t.primary, 0.35)};
  --teal: ${t.primary};
  --teal-foreground: ${onPrimary};
  --sidebar-primary: ${t.primary};
  --sidebar-ring: ${t.primary};
  --swatch-1: ${sw1};
  --swatch-2: ${sw2};
  --swatch-3: ${sw3};
  --glow: ${t.accent};
  --grad-primary: linear-gradient(135deg, ${deep} 0%, ${t.primary} 48%, ${mixWhite(t.primary, 0.12)} 100%);
}`;
  const darkPrimary = mixWhite(t.primary, 0.16);
  const darkOnPrimary = luminance(darkPrimary) > 0.45 ? "#1a1a1a" : "#ffffff";
  const dark = `
.dark[data-theme="${t.id}"] {
  --primary: ${darkPrimary};
  --primary-foreground: ${darkOnPrimary};
  --primary-deep: ${t.primary};
  --ring: ${darkPrimary};
  --accent: ${mixBlack(t.primary, 0.72)};
  --accent-foreground: ${mixWhite(t.primary, 0.55)};
  --teal: ${darkPrimary};
  --teal-foreground: ${darkOnPrimary};
  --sidebar-primary: ${darkPrimary};
  --sidebar-ring: ${darkPrimary};
  --swatch-1: ${mixWhite(t.primary, 0.28)};
  --swatch-2: ${mixWhite(t.accent, 0.2)};
  --swatch-3: ${mixWhite(t.primary, 0.08)};
  --glow: ${mixWhite(t.accent, 0.24)};
  --grad-primary: linear-gradient(135deg, ${mixWhite(t.primary, 0.05)} 0%, ${darkPrimary} 48%, ${mixWhite(t.primary, 0.3)} 100%);
}`;
  return light + dark;
}

/** تزریق/به‌روزرسانی <style> تم‌های سفارشی (یک‌بار، idempotent) */
function injectCustomThemeStyles(custom: CustomTheme[]): void {
  if (typeof document === "undefined" || custom.length === 0) return;
  const STYLE_ID = "rentalos-custom-themes";
  const css = custom.map(cssForCustomTheme).join("\n");
  let el = document.getElementById(STYLE_ID) as HTMLStyleElement | null;
  if (!el) {
    el = document.createElement("style");
    el.id = STYLE_ID;
    document.head.appendChild(el);
  }
  if (el.textContent !== css) el.textContent = css;
}

/** تبدیل تم سفارشی به AppTheme (با پیش‌فرض‌های امن) */
function customToAppTheme(t: CustomTheme): AppTheme {
  return {
    id: t.id,
    nameFa: t.nameFa,
    tagline: t.tagline,
    psychology: "تم سفارشی ساختهٔ مدیر — رنگ‌ها توسط خود شما انتخاب شده‌اند.",
    category: "premium", // دستهٔ نمایشی؛ تم سفارشی است و فیلتر «همه» آن را می‌آورد
    iconSet: {},
  };
}

/**
 * useAllThemes — فهرست نهایی تم‌ها برای لانچر/تنظیمات:
 *  • آماده‌ها به‌ترتیب اصلی، منهای پنهان‌شده‌ها
 *  • سفارشی‌ها در انتها (با تزریق CSS زندهٔ خودشان)
 * خطای شبکه → فقط آماده‌ها (هیچ‌وقت خالی نمی‌شود).
 */
export function useAllThemes(builtIn: AppTheme[]): { all: AppTheme[] } {
  const [extra, setExtra] = React.useState<{ custom: CustomTheme[]; hidden: string[] } | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    void fetchThemes().then(() => {
      if (cancelled || !cache) return;
      setExtra({ custom: cache.custom, hidden: cache.hidden });
      injectCustomThemeStyles(cache.custom);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return React.useMemo(() => {
    if (!extra) return { all: builtIn };
    const hidden = new Set(extra.hidden);
    const kept = builtIn.filter((t) => !hidden.has(t.id));
    return { all: [...kept, ...extra.custom.map(customToAppTheme)] };
  }, [builtIn, extra]);
}
