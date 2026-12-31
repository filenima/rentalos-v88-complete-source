#!/usr/bin/env bash
# ═════════════════════════════════════════════════════════════════════════════
#  Rental OS — Offline Desktop Build (setup.exe) — one command
#  سازندهٔ RentalOS-Setup-5.0.0.exe
# ─────────────────────────────────────────────────────────────────────────────
#  اجرا از ریشهٔ ریپو (هر جایی که package.json اصلی است):
#
#      bash offline-app/scripts/build-offline.sh            # تعاملی
#      bash offline-app/scripts/build-offline.sh --yes      # بدون سؤال (CI)
#
#  پیش‌نیازها: node ≥ 20 و npm (وابستگی‌های ریپوی اصلی نصب شده باشد)
#  نکته:      حافظهٔ ~۳ گیگ برای next build لازم است؛ سرور dev را قبلش ببندید
#              (اسکریپت اگر پورت 3000 باز باشد هشدار می‌دهد).
#
#  خروجی:      offline-app/dist/RentalOS-Setup-5.0.0.exe
# ═════════════════════════════════════════════════════════════════════════════
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
OFFLINE="$ROOT/offline-app"
SERVER="$OFFLINE/server"
STANDALONE="$SERVER/standalone"
NEXT_BIN="$ROOT/node_modules/.bin/next"
VCR_URL="https://aka.ms/vs/17/release/vc_redist.x64.exe"

FORCE=0
if [[ "${1:-}" == "--yes" || "${1:-}" == "-y" || "${RENTALOS_FORCE_BUILD:-}" == "1" ]]; then
  FORCE=1
fi

# ───────────────────────────── pretty output ────────────────────────────────
c_step()  { printf '\n\033[1;36m▶  %s\033[0m\n' "$*"; }
c_stepfa()  { printf '\033[1;36m▶  %s\033[0m\n' "$*"; }
c_ok()    { printf '\033[1;32m✔  %s\033[0m\n' "$*"; }
c_okfa()  { printf '\033[1;32m✔  %s\033[0m\n' "$*"; }
c_warn()  { printf '\033[1;33m⚠  %s\033[0m\n' "$*"; }
c_warnfa() { printf '\033[1;33m⚠  %s\033[0m\n' "$*"; }
die()     { printf '\n\033[1;31m✖  ERROR / خطا: %s\033[0m\n\n' "$*" >&2; exit 1; }

# ═════════════════════════════ 0) preflight ═════════════════════════════════
c_step "Rental OS offline build — preflight / پیش‌بررسی"

command -v node >/dev/null 2>&1 || die "node not found — install Node.js 20+ first"
command -v npm  >/dev/null 2>&1 || die "npm not found"
[[ -f "$ROOT/package.json" ]]      || die "run from the repo that contains the main package.json (got: $ROOT)"
[[ -x "$NEXT_BIN" || -f "$NEXT_BIN" ]] || die "next binary not found at $NEXT_BIN — run 'npm install' in the repo root first"
[[ -f "$ROOT/db/custom.db" ]]      || die "db/custom.db not found — the pristine database template is required"
[[ -f "$ROOT/prisma/schema.prisma" ]] || die "prisma/schema.prisma not found"

NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
if (( NODE_MAJOR < 20 )); then
  die "Node.js ≥ 20 required (found $(node --version))"
fi
c_okfa "پیش‌نیازها آماده است — Node $(node --version)"

# اگر سرور dev روی ۳۰۰۰ روشن است، next build همان .next را می‌نویسد → هشدار
if (echo -n > /dev/tcp/127.0.0.1/3000) 2>/dev/null; then
  if (( FORCE )); then
    c_warnfa "سرور dev روی پورت 3000 روشن است ولی با --yes ادامه می‌دهیم — ریسک خرابی کش .next با شماست!"
    c_warn  "Dev server detected on :3000 — continuing anyway (--yes)."
  else
    c_warnfa "سرور توسعه (dev) روی پورت 3000 در حال اجراست."
    c_warn  "The dev server on port 3000 is running — 'next build' shares the .next folder."
    c_warn  "Stop it (or run with --yes to continue at your own risk)."
    read -r -p "ادامه بدهم؟ صبر کن تا dev را ببندی و دوباره اجرا کن. Continue anyway? [y/N] " REPLY || REPLY=n
    if [[ ! "${REPLY:-n}" =~ ^[Yy]$ ]]; then die "Aborted — dev server still running."; fi
  fi
fi

# ═══════════════════════ 1) ensure output:'standalone' ══════════════════════
NEXT_CONFIG=""
for f in next.config.ts next.config.mjs next.config.js; do
  if [[ -f "$ROOT/$f" ]]; then NEXT_CONFIG="$f"; break; fi
done
[[ -n "$NEXT_CONFIG" ]] || die "next.config.* not found in $ROOT"

MODIFIED_CONFIG=0
if grep -Eq "output:\s*['\"]standalone['\"]" "$ROOT/$NEXT_CONFIG"; then
  c_ok "next.config has output:'standalone' — no change needed"
else
  c_warn "$NEXT_CONFIG lacks output:'standalone' — adding it TEMPORARILY (auto-reverted)"
  cp "$ROOT/$NEXT_CONFIG" "$ROOT/$NEXT_CONFIG.rentalos-bak"
  node -e '
    const fs = require("fs");
    const p = process.argv[1];
    let s = fs.readFileSync(p, "utf8");
    if (!/output:\s*["\x27]standalone["\x27]/.test(s)) {
      const re1 = /(const\s+\w*[Nn]ext[Cc]onfig[^=]*=\s*\{)/;
      const re2 = /(export\s+default\s*\{)/;
      if (re1.test(s))      s = s.replace(re1, "$1\n  output: \"standalone\", // rentalos-offline build: temporary");
      else if (re2.test(s)) s = s.replace(re2, "$1\n  output: \"standalone\",");
      else { console.error("could not locate config object"); process.exit(1); }
      fs.writeFileSync(p, s);
      console.log("standalone added");
    }
  ' "$ROOT/$NEXT_CONFIG" || die "failed to add output:'standalone' to $NEXT_CONFIG"
  MODIFIED_CONFIG=1
fi

restore_config() {
  if (( MODIFIED_CONFIG )) && [[ -f "$ROOT/$NEXT_CONFIG.rentalos-bak" ]]; then
    mv "$ROOT/$NEXT_CONFIG.rentalos-bak" "$ROOT/$NEXT_CONFIG"
    echo "↩  restored original $NEXT_CONFIG"
  fi
}
trap restore_config EXIT

# ═════════════════════════════ 2) next build ════════════════════════════════
c_stepfa "ساخت نسخهٔ production وب‌اپ (next build) — چند دقیقه صبر کنید…"
c_step  "Building the Next.js production bundle (standalone output)"
mkdir -p "$ROOT/.next"
(
  cd "$ROOT"
  NODE_ENV=production \
  NODE_OPTIONS="--max-old-space-size=3072" \
  NEXT_TELEMETRY_DISABLED=1 \
  "$NEXT_BIN" build
) || die "next build failed — fix the build errors above and re-run"

[[ -f "$ROOT/.next/standalone/server.js" ]] \
  || die ".next/standalone/server.js missing — build did not produce standalone output (check next.config.ts)"
c_okfa "بیلد وب‌اپ آماده شد"
c_ok  "Next.js standalone build is ready"

# ═════════════════════════════ 3) stage server ══════════════════════════════
c_stepfa "آماده‌سازی payload سرور (کپی خروجی standalone)…"
c_step  "Staging the server payload into offline-app/server"

rm -rf "$SERVER"
mkdir -p "$STANDALONE/.next"

cp -a "$ROOT/.next/standalone/." "$STANDALONE/"
cp -a "$ROOT/.next/static" "$STANDALONE/.next/static"
if [[ -d "$ROOT/public" ]]; then
  cp -a "$ROOT/public" "$STANDALONE/public"
  c_ok "public/ copied (incl. uploads referenced by the DB)"
fi

# بهداشت env: مسیر دیتابیس سندباکس/توسعه نباید به سیستم کاربر نشت کند.
# پوستهٔ الکترون هنگام اجرا DATABASE_URL را به دیتابیسِ per-user ست می‌کند
# و @next/env مقادیرِ از قبل ست‌شدهٔ process.env را بازنویسی نمی‌کند.
cat > "$STANDALONE/.env" <<'EOF'
# Rental OS offline — runtime environment is injected by the Electron shell.
# DATABASE_URL is set at runtime (per-user database in %APPDATA%/rentalos-offline).
# This file intentionally contains no absolute paths.
EOF

c_okfa "payload سرور کپی شد"
c_ok  "Server payload staged ($(du -sh "$STANDALONE" | cut -f1))"

# ══════════════════════ 4) pristine database + schema ═══════════════════════
c_stepfa "تهیهٔ دیتابیس اولیه (pristine)…"
c_step  "Preparing the pristine database template"

mkdir -p "$SERVER/db"

# checkpoint دیسک WAL تا snapshot تمیز و تک‌فایلی داشته باشیم (best-effort)
if (cd "$ROOT" && DATABASE_URL="file:$ROOT/db/custom.db" node -e '
  const { PrismaClient } = require("@prisma/client");
  const db = new PrismaClient();
  db.$queryRawUnsafe("PRAGMA wal_checkpoint(TRUNCATE)")
    .then(() => { console.log("wal checkpointed"); return db.$disconnect(); })
    .catch((e) => { console.error("checkpoint failed:", e.message); process.exit(1); });
') 2>/dev/null; then
  c_ok "SQLite WAL checkpointed (clean snapshot)"
else
  c_warn "WAL checkpoint skipped — copying db + any -wal/-shm sidecar files"
fi

cp "$ROOT/db/custom.db" "$SERVER/db/pristine.db"
for side in -wal -shm; do
  [[ -f "$ROOT/db/custom.db$side" ]] && cp "$ROOT/db/custom.db$side" "$SERVER/db/pristine.db$side"
done
cp "$ROOT/prisma/schema.prisma" "$SERVER/db/schema.prisma"
c_okfa "دیتابیس اولیه: $SERVER/db/pristine.db ($(du -h "$SERVER/db/pristine.db" | cut -f1))"

# ══════════════ 5) sharp binary for Windows (best-effort) ═══════════════════
# اگر next/image استفاده شود، خروجی standalone باینری sharp پلتفرمِ بیلد را
# دارد (لینوکس). باینری ویندوزی را کنارش می‌گذاریم تا بهینه‌سازی تصویر روی
# ویندوز هم کار کند. شکست این مرحله FATAL نیست.
SHARP_VER=""
if [[ -f "$STANDALONE/node_modules/sharp/package.json" ]]; then
  SHARP_VER="$(node -p "require('$STANDALONE/node_modules/sharp/package.json').version" 2>/dev/null || true)"
fi
if [[ -n "$SHARP_VER" ]]; then
  c_step "Adding @img/sharp-win32-x64@$SHARP_VER (Windows image optimization)"
  TMPD="$(mktemp -d)"
  if (cd "$TMPD" && npm init -y >/dev/null 2>&1 && npm install --no-audit --no-fund --silent "@img/sharp-win32-x64@$SHARP_VER" >/dev/null 2>&1); then
    mkdir -p "$STANDALONE/node_modules/@img"
    cp -a "$TMPD/node_modules/@img/sharp-win32-x64" "$STANDALONE/node_modules/@img/"
    c_ok "Windows sharp binary staged"
  else
    c_warnfa "افزودن sharp ویندوزی ممکن نشد — بهینه‌سازی تصویر ممکن است روی ویندوز خاموش باشد (اپ کار می‌کند)"
    c_warn  "Could not stage @img/sharp-win32-x64 (network?) — app still works; next/image may fail to optimize."
  fi
  rm -rf "$TMPD"
else
  c_warn "sharp not present in standalone output — skipping win32 sharp step"
fi

# ═══════════════════════ 6) VC++ redistributable ════════════════════════════
VCR="$OFFLINE/build/vc_redist.x64.exe"
if [[ ! -s "$VCR" ]]; then
  c_stepfa "دانلود Visual C++ Redistributable (x64)…"
  c_step  "Downloading VC++ Redistributable x64 (bundled into the installer)"
  if curl -fSL --retry 3 --connect-timeout 20 -o "$VCR.part" "$VCR_URL"; then
    mv "$VCR.part" "$VCR"
  else
    rm -f "$VCR.part"
    die "Download failed — manually download $VCR_URL and place it at offline-app/build/vc_redist.x64.exe, then re-run"
  fi
fi
VCR_SIZE="$(stat -c%s "$VCR" 2>/dev/null || stat -f%z "$VCR")"
if (( VCR_SIZE < 1000000 )); then
  die "offline-app/build/vc_redist.x64.exe looks invalid (${VCR_SIZE} bytes) — delete it and re-run"
fi
c_okfa "VC++ Redistributable آماده است ($(du -h "$VCR" | cut -f1))"

# ═════════════════════════════ 7) icons ═════════════════════════════════════
if [[ ! -f "$OFFLINE/build/icon.ico" || ! -f "$OFFLINE/src/assets/tray.png" || ! -f "$OFFLINE/src/assets/icon.png" ]]; then
  c_step "Generating app icons…"
  (cd "$OFFLINE" && node scripts/make-icon.mjs) || die "icon generation failed"
fi
c_ok "Icons ready (build/icon.ico, build/icon.png, src/assets/*)"

# ═══════════════════ 8) electron-builder → setup.exe ════════════════════════
c_stepfa "نصب ابزار بسته‌بندی (electron + electron-builder) — دفعهٔ اول سنگین است…"
c_step  "Installing electron + electron-builder (first run downloads ~150MB)"

if ! (cd "$OFFLINE" && npm install --no-audit --no-fund); then
  c_warnfa "نصب وابستگی‌ها شکست خورد."
  c_warn  "npm install failed. If electron download is blocked, try a mirror:"
  c_warn  '   ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/ npm install --no-audit --no-fund'
  die "npm install failed in offline-app/"
fi

c_stepfa "ساخت setup.exe — چند دقیقه صبر کنید…"
c_step  "Building the NSIS installer (RentalOS-Setup-5.0.0.exe)"
(cd "$OFFLINE" && npm run dist) || die "electron-builder failed — see output above"

SETUP="$OFFLINE/dist/RentalOS-Setup-5.0.0.exe"
if [[ ! -f "$SETUP" ]]; then
  # بعضی نسخه‌ها نام کمی متفاوت می‌گذارند — جستجو کن
  SETUP="$(find "$OFFLINE/dist" -maxdepth 1 -name 'RentalOS-Setup-*.exe' -print -quit 2>/dev/null || true)"
  [[ -n "$SETUP" ]] || die "expected offline-app/dist/RentalOS-Setup-5.0.0.exe but it was not found"
fi

# ═════════════════════════════ done ═════════════════════════════════════════
echo
printf '\033[1;32m╔══════════════════════════════════════════════════════════╗\n'
printf '║  ✔  ساخت نسخهٔ آفلاین با موفقیت کامل شد!                  ║\n'
printf '║  ✔  Offline desktop build finished successfully!          ║\n'
printf '╚══════════════════════════════════════════════════════════╝\033[0m\n'
echo
printf '  📦  Installer:  %s\n' "$SETUP"
printf '  💾  Size:       %s\n' "$(du -h "$SETUP" | cut -f1)"
printf '  🎯  Portable:   cd offline-app && npm run dist:portable\n'
echo
printf '  روی ویندوز این فایل را به کاربر بدهید — مثل هلو/محک، فقط setup.exe.\n'
printf '  Ship RentalOS-Setup-5.0.0.exe to users — a single, self-contained installer.\n'
echo
