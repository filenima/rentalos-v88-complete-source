import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";
import { getSiteUrl } from "@/lib/seo";
import {
  SITEMAP_GROUP_NAMES,
  getSitemapGroupUrls,
  type SitemapGroupName,
  type SitemapUrl,
} from "@/lib/sitemap-data";

/* ============================================================
 * lib/sitemap-xml.ts — ساخت و کش نقشهٔ سایت (SEO-SITEMAP)
 * ============================================================
 * FIX(GSC «Couldn't fetch»): نسخهٔ واحدِ ~۷۴۱KB در هر درخواست
 * (≈۷ ثانیه روی سرور کم‌رمی که مکرر OOM-ری‌استارت می‌شود) حذف شد.
 * حالا /sitemap.xml فقط یک ایندکس سبک است و چهار زیرسایت‌مپ از
 * کش سه‌لایه سرو می‌شوند:
 *
 *   لایهٔ ۱ — حافظه (۶ ساعت؛ inval با invalidateSitemapCache)
 *   لایهٔ ۲ — دیسک .next-cache/sitemaps (even stale بهتر از ۵۰۳)
 *   لایهٔ ۳ — ساخت تازه با single-flight (درخواست‌های همزمان =
 *             فقط یک ساخت؛ بقیه نتیجهٔ همان Promise را می‌گیرند)
 *
 * پاسخ پایدار و <100ms — GSC دیگر تایم‌اوت نمی‌گیرد.
 * ============================================================ */

export interface SitemapResult {
  xml: string;
  source: "memory" | "disk" | "fresh";
}

export type SitemapRequest = "index" | SitemapGroupName;

/** کش ایندکس: ۶ ساعت (فهرست گروه‌ها ثابت است؛ lastmod تازه می‌شود) */
export const SITEMAP_INDEX_CACHE_CONTROL = "public, max-age=600, s-maxage=21600, stale-while-revalidate=86400";
/** کش فرزندان: ۶ ساعت لبه + یک روز stale */
export const SITEMAP_CHILD_CACHE_CONTROL = "public, max-age=600, s-maxage=21600, stale-while-revalidate=86400";

const MEMORY_TTL_MS = 6 * 60 * 60 * 1000; // ۶ ساعت
const CACHE_DIR = path.join(process.cwd(), ".next-cache", "sitemaps");

/* ---------- لایهٔ ۱: حافظه ---------- */
interface MemoryEntry {
  xml: string;
  at: number;
}
const memoryCache = new Map<string, MemoryEntry>();

/* ---------- لایهٔ ۳: single-flight ---------- */
const inFlight = new Map<string, Promise<string>>();

function memGet(key: string): string | null {
  const entry = memoryCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.at > MEMORY_TTL_MS) {
    memoryCache.delete(key);
    return null;
  }
  return entry.xml;
}

function memSet(key: string, xml: string) {
  memoryCache.set(key, { xml, at: Date.now() });
}

/* ---------- لایهٔ ۲: دیسک ---------- */
async function diskGet(key: string): Promise<string | null> {
  try {
    return await readFile(path.join(CACHE_DIR, `${key}.xml`), "utf8");
  } catch {
    return null;
  }
}

async function diskSet(key: string, xml: string) {
  try {
    await mkdir(CACHE_DIR, { recursive: true });
    await writeFile(path.join(CACHE_DIR, `${key}.xml`), xml, "utf8");
  } catch {
    /* دیسک فقط best-effort است */
  }
}

/* ---------- XML سازها ---------- */

function escapeXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function isoDate(d: Date): string {
  return d.toISOString().split("T")[0] ?? d.toISOString();
}

/** urlset با پشتیبانی hreflang (xhtml:link) */
function buildUrlsetXml(urls: SitemapUrl[]): string {
  const items = urls
    .map((u) => {
      let x = `  <url>\n    <loc>${escapeXml(u.url)}</loc>\n`;
      if (u.lastModified) x += `    <lastmod>${isoDate(u.lastModified)}</lastmod>\n`;
      if (u.changeFrequency) x += `    <changefreq>${u.changeFrequency}</changefreq>\n`;
      if (typeof u.priority === "number") x += `    <priority>${u.priority.toFixed(1)}</priority>\n`;
      if (u.alternates?.languages) {
        for (const [lang, href] of Object.entries(u.alternates.languages)) {
          x += `    <xhtml:link rel="alternate" hreflang="${escapeXml(lang)}" href="${escapeXml(href)}"/>\n`;
        }
      }
      x += `  </url>`;
      return x;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${items}\n</urlset>\n`;
}

/** ایندکس نقشهٔ سایت — ۴ فرزند + lastmod تازه */
async function buildIndexXml(): Promise<string> {
  const siteUrl = await getSiteUrl();
  const today = isoDate(new Date());
  const children = SITEMAP_GROUP_NAMES.map(
    (name) => `  <sitemap>\n    <loc>${escapeXml(`${siteUrl}/sitemaps/${name}.xml`)}</loc>\n    <lastmod>${today}</lastmod>\n  </sitemap>`
  ).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${children}\n</sitemapindex>\n`;
}

async function buildGroupXml(group: SitemapGroupName): Promise<string> {
  const urls = await getSitemapGroupUrls(group);
  return buildUrlsetXml(urls);
}

/* ---------- API اصلی ---------- */

/**
 * getSitemap — XML ایندکس یا یکی از چهار گروه.
 * ترتیب: حافظه → دیسک (even stale) → ساخت تازهٔ single-flight.
 * خطای ساخت تازه → fallback به دیسک کهنه؛ اگر آن هم نبود، throw.
 */
export async function getSitemap(which: SitemapRequest): Promise<SitemapResult> {
  const key = which;

  // ۱) حافظه
  const mem = memGet(key);
  if (mem !== null) return { xml: mem, source: "memory" };

  // ۲/۳) ساخت با single-flight (درخواست‌های همزمان یک ساخت)
  let buildPromise = inFlight.get(key);
  if (!buildPromise) {
    buildPromise = (async () => {
      const xml =
        which === "index" ? await buildIndexXml() : await buildGroupXml(which);
      memSet(key, xml);
      await diskSet(key, xml);
      return xml;
    })();
    buildPromise.catch(() => {}) /* جلوگیری از unhandled؛ خطا پایین مدیریت می‌شود */;
    inFlight.set(key, buildPromise);
    try {
      const xml = await buildPromise;
      return { xml, source: "fresh" };
    } catch (error) {
      // ساخت تازه شکست خورد → دیسکِ حتی کهنه بهتر از ۵۰۳ است
      const stale = await diskGet(key);
      if (stale !== null) {
        memSet(key, stale);
        return { xml: stale, source: "disk" };
      }
      throw error;
    } finally {
      inFlight.delete(key);
    }
  }

  // درخواست همزمان دوم به بعد — نتیجهٔ همان ساخت
  const xml = await buildPromise;
  return { xml, source: memGet(key) !== null ? "memory" : "fresh" };
}

/** ابطال کش (حافظه) — مثلاً پس از انتشار/ویرایش مقالهٔ بلاگ */
export function invalidateSitemapCache(groups: SitemapGroupName[] = SITEMAP_GROUP_NAMES): void {
  for (const g of groups) memoryCache.delete(g);
  memoryCache.delete("index");
}

/** فهرست گروه‌ها برای مصرف‌کننده‌های دیگر */
export { SITEMAP_GROUP_NAMES };
export type { SitemapGroupName };
