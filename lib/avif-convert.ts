/* ============================================================
 * lib/avif-convert.ts (v87)
 * ============================================================
 * تبدیل تصویر آپلودی به AVIF (~۵۰٪ کوچکتر از JPEG با کیفیت یکسان).
 *  • ورودی: Buffer فایل + پسوند اصلی
 *  • خروجی: { buf, ext, converted }
 *  • هرگز throw نمی‌کند — اگر sharp نبود/شکست خورد، فایل اصلی
 *    برگردانده می‌شود (آپلود به‌خاطر تبدیل شکست نمی‌خورد).
 * ============================================================ */

const CONVERTIBLE_EXT = new Set(["jpg", "jpeg", "png", "webp", "bmp", "tiff"]);

export interface AvifConvertResult {
  buf: Buffer;
  ext: string;
  converted: boolean;
}

interface SharpPipeline {
  avif(opts: { quality: number; effort: number }): { toBuffer(): Promise<Buffer> };
}

export async function convertToAvif(buf: Buffer, ext: string): Promise<AvifConvertResult> {
  const cleanExt = ext.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!CONVERTIBLE_EXT.has(cleanExt)) {
    return { buf, ext: cleanExt, converted: false };
  }
  try {
    const mod = (await import("sharp")) as unknown as { default?: unknown };
    const sharp = (mod.default ?? mod) as (input: Buffer) => SharpPipeline;
    const out = await sharp(buf).avif({ quality: 60, effort: 4 }).toBuffer();
    // فقط اگر واقعاً کوچکتر شد جایگزین می‌کنیم
    if (out.length > 0 && out.length < buf.length) {
      return { buf: out, ext: "avif", converted: true };
    }
    return { buf, ext: cleanExt, converted: false };
  } catch {
    return { buf, ext: cleanExt, converted: false };
  }
}

export default convertToAvif;
