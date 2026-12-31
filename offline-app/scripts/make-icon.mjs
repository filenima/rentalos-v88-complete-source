#!/usr/bin/env node

/* ═════════════════════════════════════════════════════════════════════════════
 *  Rental OS — Icon generator (no extra dependencies)
 * ─────────────────────────────────────────────────────────────────────────────
 *  خروجی‌ها:
 *    build/icon.png   512×512  (آیکون اصلی — منبع تبدیل‌ها)
 *    build/icon.ico   چند-اندازه (16..256) — REAL ICO، دست‌ساز (PNG-in-ICO)
 *    build/tray.png   32×32    (system tray)
 *    src/assets/icon.png , src/assets/tray.png  (runtime — داخل asar)
 *
 *  از sharpِ موجود در ریپوی اصلی استفاده می‌شود (دپندنسی پروژه است)؛
 *  Node module resolution خودش از my-project/node_modules پیدا می‌کند.
 *  اجرا:  node offline-app/scripts/make-icon.mjs
 * ═════════════════════════════════════════════════════════════════════════════ */

import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const offlineRoot = path.resolve(__dirname, '..');
const repoRoot = path.resolve(offlineRoot, '..');

let sharp;
try {
  sharp = require('sharp');
} catch {
  // fallback صریح برای حالت‌هایی که resolution متفاوت است
  sharp = require(path.join(repoRoot, 'node_modules', 'sharp'));
}

/* ─────────────────────────────── SVG design ─────────────────────────────── */

const BG_GRADIENT = `
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#17bdb0"/>
      <stop offset="0.55" stop-color="#0d9488"/>
      <stop offset="1" stop-color="#0a6f66"/>
    </linearGradient>
  </defs>`;

/** حرف R — با strokeهای گرد؛ هیچ وابستگی به فونت ندارد (deterministic) */
const R_STROKES = `
  <path d="M176 132 L176 380" stroke="#ffffff" stroke-width="58" stroke-linecap="round" fill="none"/>
  <path d="M176 160 L258 160 A76 76 0 0 1 258 312 L176 312" stroke="#ffffff" stroke-width="58" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
  <path d="M262 314 L344 382" stroke="#ffffff" stroke-width="58" stroke-linecap="round" fill="none"/>`;

/** آیکون کامل اپ: مربع گردگوشهٔ سبز-تیال + R سفید + نقطهٔ کهربایی */
function appIconSvg(size) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
  ${BG_GRADIENT}
  <rect x="16" y="16" width="480" height="480" rx="112" fill="url(#g)"/>
  <rect x="16" y="16" width="480" height="480" rx="112" fill="none" stroke="#0b3f39" stroke-opacity="0.35" stroke-width="6"/>
  <rect x="42" y="42" width="428" height="428" rx="92" fill="none" stroke="#ffffff" stroke-opacity="0.07" stroke-width="4"/>
  ${R_STROKES}
  <circle cx="368" cy="132" r="18" fill="#f59e0b"/>
</svg>`;
}

/** آیکون tray — نسخهٔ فشرده، خوانا در ۳۲ پیکسل */
function trayIconSvg(size) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
  ${BG_GRADIENT}
  <rect x="12" y="12" width="488" height="488" rx="120" fill="url(#g)"/>
  ${R_STROKES}
  <circle cx="368" cy="132" r="26" fill="#f59e0b"/>
</svg>`;
}

/* ──────────────────────────── ICO assembler ─────────────────────────────── */

/**
 * ICO چند-اندازه با ورودی PNG (فرمت استاندارد PNG-in-ICO — از Vista+ پشتیبانی
 * می‌شود؛ electron-builder و ویندوز هر دو قبولش می‌کنند).
 */
function buildIco(entries) {
  // entries: [{ size, buf }] — مرتب صعودی
  const sorted = [...entries].sort((a, b) => a.size - b.size);
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type = icon
  header.writeUInt16LE(sorted.length, 4);

  let offset = 6 + 16 * sorted.length;
  const dirEntries = [];
  const blobs = [];
  for (const { size, buf } of sorted) {
    const e = Buffer.alloc(16);
    e.writeUInt8(size >= 256 ? 0 : size, 0); // width  (0 = 256)
    e.writeUInt8(size >= 256 ? 0 : size, 1); // height (0 = 256)
    e.writeUInt8(0, 2); // palette
    e.writeUInt8(0, 3); // reserved
    e.writeUInt16LE(1, 4); // color planes
    e.writeUInt16LE(32, 6); // bits per pixel
    e.writeUInt32LE(buf.length, 8); // bytes in resource
    e.writeUInt32LE(offset, 12); // offset
    dirEntries.push(e);
    blobs.push(buf);
    offset += buf.length;
  }
  return Buffer.concat([header, ...dirEntries, ...blobs]);
}

/** صحت‌سنجی: آیا فایل ICO واقعاً ساختار درست دارد؟ */
function verifyIco(buf, expectedSizes) {
  if (buf.length < 6) throw new Error('ICO too small');
  if (buf.readUInt16LE(2) !== 1) throw new Error('ICO type != icon');
  const count = buf.readUInt16LE(4);
  if (count !== expectedSizes.length) throw new Error(`ICO count ${count} != ${expectedSizes.length}`);
  const sizes = [];
  for (let i = 0; i < count; i++) {
    const off = 6 + 16 * i;
    const w = buf.readUInt8(off) || 256;
    const dataOffset = buf.readUInt32LE(off + 12);
    const magic = buf.readUInt32LE(dataOffset);
    if (magic !== 0x474e5089) throw new Error(`entry ${i}: not a PNG blob`);
    sizes.push(w);
  }
  return sizes;
}

/* ──────────────────────────────── main ──────────────────────────────────── */

async function renderPng(svg, size) {
  return sharp(Buffer.from(svg)).resize(size, size, { kernel: 'lanczos3' }).png().toBuffer();
}

async function main() {
  const buildDir = path.join(offlineRoot, 'build');
  const assetsDir = path.join(offlineRoot, 'src', 'assets');
  fs.mkdirSync(buildDir, { recursive: true });
  fs.mkdirSync(assetsDir, { recursive: true });

  // ۱) آیکون اصلی ۵۱۲
  const icon512 = await sharp(Buffer.from(appIconSvg(512))).png().toBuffer();
  fs.writeFileSync(path.join(buildDir, 'icon.png'), icon512);
  fs.writeFileSync(path.join(assetsDir, 'icon.png'), icon512);

  // ۲) tray ۳۲
  const tray32 = await sharp(Buffer.from(trayIconSvg(32))).png().toBuffer();
  fs.writeFileSync(path.join(buildDir, 'tray.png'), tray32);
  fs.writeFileSync(path.join(assetsDir, 'tray.png'), tray32);

  // ۳) ICO چند-اندازه
  const icoSizes = [16, 24, 32, 48, 64, 128, 256];
  const pngs = [];
  for (const size of icoSizes) {
    pngs.push({ size, buf: await renderPng(appIconSvg(512), size) }); // eslint-disable-line no-await-in-loop
  }
  const ico = buildIco(pngs);
  const seen = verifyIco(ico, icoSizes);
  fs.writeFileSync(path.join(buildDir, 'icon.ico'), ico);

  const kb = (n) => `${(n / 1024).toFixed(1)}KB`;
  console.log('✔ build/icon.png   512×512  ' + kb(icon512.length));
  console.log('✔ build/tray.png    32×32   ' + kb(tray32.length));
  console.log('✔ build/icon.ico   sizes=[' + seen.join(',') + ']  ' + kb(ico.length));
  console.log('✔ src/assets/icon.png + src/assets/tray.png (runtime copies)');
}

main().catch((err) => {
  console.error('✖ icon generation failed:', err && err.stack ? err.stack : err);
  process.exit(1);
});
