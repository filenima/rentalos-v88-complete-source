import { createHash, timingSafeEqual } from "crypto";
import { createReadStream } from "fs";
import { readdir, stat, readFile, writeFile } from "fs/promises";
import path from "path";
import type { NextRequest } from "next/server";
import { verifyToken } from "@/lib/platform-auth";

/* ============================================================
 * lib/source-zip.ts (v86 / DL-core)
 * ============================================================
 * منطق مشترک دانلود بستهٔ سورس:
 *  • یافتن جدیدترین بستهٔ رسمی در download/ و upload/
 *  • کش SHA-256 (فایل .source-sha256) برای ETag قوی و مانیفست
 *  • احراز دسترسی: توکن سوپرادمین (Bearer) یا کلید مالک (?key=)
 *  • انقضا: SOURCE_DOWNLOAD_EXPIRED=1
 *  • اندازهٔ قطعهٔ استاندارد: ۲MB (دانلود قطعه‌قطعهٔ قابل ازسرگیری)
 * ============================================================ */

export const SOURCE_CHUNK_SIZE = 2 * 1024 * 1024; // ۲MB

/** پوشهٔ بسته‌های سورس — برای markerهای انقضا و اسکریپت‌های بسته‌بندی */
export function dlDir(): string {
  return path.join(process.cwd(), "download");
}

/** نام‌های مجاز بستهٔ سورس — همان whitelist مسیر [file] */
const VERSIONED_RE = /^(rentalos|rental|hooshhesab)-v(\d+)-complete-source\.zip$/i;
const LATEST_NAMES = [
  "rental-source-latest.zip",
  "rentalos-source-latest.zip",
  "hoshhesab-source-final.zip",
] as const;

export interface SourceZipInfo {
  fileName: string;
  filePath: string;
  size: number;
  mtimeMs: number;
  version: number | null;
  isLatest: boolean;
}

function searchDirs(): string[] {
  return [
    path.join(process.cwd(), "download"),
    path.join(process.cwd(), "upload"),
  ];
}

/** یافتن بستهٔ سورس: اول aliasهای latest، بعد بزرگ‌ترین شمارهٔ نسخه */
export async function findSourceZip(): Promise<SourceZipInfo | null> {
  for (const dir of searchDirs()) {
    for (const name of LATEST_NAMES) {
      const p = path.join(dir, name);
      try {
        const st = await stat(p);
        if (st.isFile()) {
          return {
            fileName: name,
            filePath: p,
            size: st.size,
            mtimeMs: st.mtimeMs,
            version: null,
            isLatest: true,
          };
        }
      } catch {
        /* نبود — برو نام بعدی */
      }
    }
  }

  let best: SourceZipInfo | null = null;
  for (const dir of searchDirs()) {
    let names: string[] = [];
    try {
      names = await readdir(dir);
    } catch {
      continue;
    }
    for (const name of names) {
      const m = name.match(VERSIONED_RE);
      if (!m) continue;
      const p = path.join(dir, name);
      try {
        const st = await stat(p);
        if (!st.isFile()) continue;
        const info: SourceZipInfo = {
          fileName: name,
          filePath: p,
          size: st.size,
          mtimeMs: st.mtimeMs,
          version: Number(m[2]),
          isLatest: false,
        };
        if (!best || (info.version ?? 0) > (best.version ?? 0)) best = info;
      } catch {
        /* skip */
      }
    }
  }
  return best;
}

export interface SourceManifest {
  available: boolean;
  expired?: boolean;
  fileName?: string;
  size?: number;
  sha256?: string;
  chunkSize?: number;
  chunkCount?: number;
  generatedAt?: string;
  refreshing?: boolean;
  error?: string;
  devMode?: boolean;
}

/** SHA-256 با کش — کش بر اساس (file, size, mtime) معتبر است */
export async function sourceSha256(info: SourceZipInfo): Promise<string | null> {
  const cachePath = path.join(process.cwd(), "download", ".source-sha256");
  const key = { file: info.fileName, size: info.size, mtime: Math.floor(info.mtimeMs) };
  try {
    const raw = JSON.parse((await readFile(cachePath, "utf8")).trim()) as {
      file?: string;
      size?: number;
      mtime?: number;
      sha256?: string;
    };
    if (
      raw?.sha256 &&
      /^[a-f0-9]{64}$/.test(raw.sha256) &&
      raw.file === key.file &&
      raw.size === key.size &&
      raw.mtime === key.mtime
    ) {
      return raw.sha256;
    }
  } catch {
    /* کش نامعتبر — محاسبهٔ تازه */
  }

  try {
    const hash = createHash("sha256");
    await new Promise<void>((resolve, reject) => {
      const stream = createReadStream(info.filePath);
      stream.on("data", (c) => hash.update(c));
      stream.on("end", () => resolve());
      stream.on("error", reject);
    });
    const sha = hash.digest("hex");
    try {
      await writeFile(cachePath, JSON.stringify({ ...key, sha256: sha }, null, 2), "utf8");
    } catch {
      /* کش نوشته نشد — مهم نیست */
    }
    return sha;
  } catch {
    return null;
  }
}

/** انقضای دانلود سورس — SOURCE_DOWNLOAD_EXPIRED=1 */
export function isSourceExpired(): boolean {
  return process.env.SOURCE_DOWNLOAD_EXPIRED === "1";
}

/** کلید مالک — از env یا پیش‌فرض پایدار (قابل تنظیم از پنل/سرور) */
export function getSourceOwnerKey(): string {
  const k = process.env.SOURCE_DOWNLOAD_KEY;
  if (k && k.trim().length >= 6) return k.trim();
  return "rentalos-owner-2024";
}

function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  if (ba.length !== bb.length) return false;
  return timingSafeEqual(ba, bb);
}

/** احراز دسترسی: Bearer سوپرادمین یا ?key= مالک */
export function isSourceAuthorized(req: NextRequest): boolean {
  // ۱) توکن سوپرادمین
  const authHeader = req.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    try {
      const payload = verifyToken(authHeader.slice(7));
      if (payload?.type === "superadmin") return true;
    } catch {
      /* توکن نامعتبر — ادامه */
    }
  }
  // ۲) کلید مالک (?key= یا هدر X-Owner-Key)
  const key =
    req.nextUrl.searchParams.get("key") || req.headers.get("x-owner-key") || "";
  if (key && safeEqual(key, getSourceOwnerKey())) return true;
  return false;
}

/** مانیفست کامل دانلود — پایهٔ مسیرهای manifest/chunk/[file] */
export async function getSourceManifest(): Promise<SourceManifest> {
  const expired = isSourceExpired();
  const info = await findSourceZip();
  if (!info) {
    return {
      available: false,
      expired,
      error: "بستهٔ سورس روی سرور یافت نشد (پوشهٔ download/ خالی است)",
      devMode: process.env.NODE_ENV !== "production",
    };
  }
  const sha256 = await sourceSha256(info);
  return {
    available: true,
    expired,
    fileName: info.fileName,
    size: info.size,
    sha256: sha256 ?? undefined,
    chunkSize: SOURCE_CHUNK_SIZE,
    chunkCount: Math.max(1, Math.ceil(info.size / SOURCE_CHUNK_SIZE)),
    generatedAt: new Date().toISOString(),
    devMode: process.env.NODE_ENV !== "production",
  };
}
