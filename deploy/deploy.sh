#!/usr/bin/env bash
# ============================================================
# deploy/deploy.sh — استقرار production رنتال (Rental OS) روی VPS
# ============================================================
# پیش‌نیازها (یک‌بار):
#   sudo apt install -y nginx
#   node 20+ (nvm) — رم پیشنهادی VPS: حداقل ۴GB + 2GB swap
#
# اجرا (از ریشهٔ پروژه):  bash deploy/deploy.sh
# ============================================================
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

echo "==> [1/5] نصب وابستگی‌ها..."
if command -v bun >/dev/null 2>&1; then
  bun install
else
  npm ci || npm install
fi
npx prisma generate

echo "==> [2/5] بیلد production (webpack — Turbopack در این پروژه panic می‌دهد)..."
NODE_OPTIONS='--max-old-space-size=3072' npx next build --webpack

echo "==> [3/5] توقف سرور dev قدیمی..."
pkill -f "next dev" 2>/dev/null || true
pkill -f "dev-supervisor" 2>/dev/null || true
sleep 2

echo "==> [4/5] اجرای سرور production..."
export NODE_ENV=production
export ENABLE_SOURCE_DOWNLOAD=1
if command -v pm2 >/dev/null 2>&1; then
  pm2 delete rentalos 2>/dev/null || true
  pm2 start npm --name rentalos -- run start
  pm2 save
else
  setsid nohup env NODE_OPTIONS='--max-old-space-size=1024' \
    npx next start -p 3000 >> "$ROOT/prod.log" 2>&1 < /dev/null &
  echo "(پیشنهاد: npm i -g pm2 و اجرای مجدد این اسکریپت)"
fi

echo "==> [5/5] نصب کانفیگ nginx..."
if [ -d /etc/nginx/sites-available ]; then
  sudo cp "$ROOT/deploy/nginx.conf" /etc/nginx/sites-available/rentalos.conf
  sudo ln -sf /etc/nginx/sites-available/rentalos.conf /etc/nginx/sites-enabled/rentalos.conf
  sudo rm -f /etc/nginx/sites-enabled/default
  sudo nginx -t && sudo systemctl reload nginx
  echo "nginx نصب شد — برای https:"
  echo "  sudo apt install -y certbot python3-certbot-nginx && sudo certbot --nginx -d ren.ofoghplus.ir"
else
  echo "nginx یافت نشد — کانفیگ در deploy/nginx.conf آماده است؛ دستی نصب کنید."
fi

echo "✅ استقرار کامل شد"
