#!/usr/bin/env bash
# ============================================================
# deploy-production.sh — استقرار تولید رنتال (Rental OS)
# ------------------------------------------------------------
# این اسکریپت روی «سرور واقعی» (VPS با حداقل ۸GB RAM) اجرا می‌شود،
# نه در سندباکس. سندباکس ۴GB است و next build کامل در آن OOM می‌شود؛
# روی سرور واقعی مشکلی نیست.
#
# کارهایی که انجام می‌دهد:
#   ۱) نصب وابستگی‌ها
#   ۲) next build (webpack — پایدارترین برای این پروژه)
#   ۳) راه‌اندازی systemd service (next start -p 3000)
#   ۴) نصب پیکربندی nginx (gzip + brotli + cache + proxy)
#   ۵) پینگ sitemap بعد از استقرار
#
# پیش‌نیازها: Ubuntu 22.04+ / Debian 12، nginx، node 20+، دامنه + SSL
# ============================================================
set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SERVICE_NAME="rental-web"
PORT=3000

echo "==> [1/5] نصب وابستگی‌ها..."
cd "$APP_DIR"
bun install --frozen-lockfile 2>/dev/null || npm ci --no-audit --no-fund

echo "==> [2/5] بیلد تولید (این مرحله چند دقیقه طول می‌کشد)..."
NODE_OPTIONS='--max-old-space-size=4096' npx next build --webpack

echo "==> [3/5] نصب سرویس systemd..."
sudo tee /etc/systemd/system/${SERVICE_NAME}.service > /dev/null <<UNIT
[Unit]
Description=Rental OS — Next.js production server
After=network.target postgresql.service

[Service]
Type=simple
User=www-data
WorkingDirectory=${APP_DIR}
Environment=NODE_ENV=production
Environment=PORT=${PORT}
Environment=NODE_OPTIONS=--max-old-space-size=1024
EnvironmentFile=${APP_DIR}/.env.production
ExecStart=/usr/bin/npx next start -p ${PORT}
Restart=always
RestartSec=5
# امنیت
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ReadWritePaths=${APP_DIR}/.next ${APP_DIR}/public/uploads ${APP_DIR}/db ${APP_DIR}/logs

[Install]
WantedBy=multi-user.target
UNIT

sudo mkdir -p /var/www/uploads || true
sudo chown -R www-data:www-data "$APP_DIR/.next" "$APP_DIR/public/uploads" 2>/dev/null || true

sudo systemctl daemon-reload
sudo systemctl enable ${SERVICE_NAME}
sudo systemctl restart ${SERVICE_NAME}

echo "==> [4/5] نصب پیکربندی nginx..."
sudo tee /etc/nginx/sites-available/rental > /dev/null <<'NGINX'
# ============================================================
# رنتال — nginx production config
# gzip + brotli + کش ثابت + پروکسی Next.js
# ============================================================
map $http_upgrade $connection_upgrade {
    default upgrade;
    ''      close;
}

# ---- brotli (اگر ماژول نصب باشد) ----
# sudo apt install libnginx-mod-http-brotli-filter libnginx-mod-http-brotli-static
brotli on;
brotli_comp_level 5;
brotli_types
    text/plain text/css text/javascript application/javascript application/json
    application/xml image/svg+xml application/manifest+json text/xml;

# ---- gzip (fallback همیشه فعال) ----
gzip on;
gzip_vary on;
gzip_proxied any;
gzip_comp_level 6;
gzip_min_length 256;
gzip_types
    text/plain text/css text/javascript application/javascript application/json
    application/xml image/svg+xml application/manifest+json text/xml;

# ---- کش مرورگر برای فایل‌های استاتیک هش‌شده Next.js ----
# فایل‌های /_next/static/* نامشان هش دارد → کش یک‌سالهٔ immutable
proxy_cache_path /var/cache/nginx/rental levels=1:2 keys_zone=rental_cache:20m
                 max_size=2g inactive=7d use_temp_path=off;

server {
    listen 80;
    server_name ren.ofoghplus.ir www.ren.ofoghplus.ir;
    # SSL با certbot فعال می‌شود: sudo certbot --nginx -d ren.ofoghplus.ir

    client_max_body_size 20m;

    # امنیت
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header Permissions-Policy "camera=(), microphone=(), geolocation=()" always;

    # ---- فایل‌های استاتیک Next.js: کش مرورگر ۱ سال + کش سرور ----
    location /_next/static/ {
        proxy_pass http://127.0.0.1:3000;
        proxy_cache rental_cache;
        proxy_cache_valid 200 7d;
        proxy_cache_use_stale error timeout updating;
        add_header Cache-Control "public, max-age=31536000, immutable";
    }

    # ---- تصاویر عمومی و آپلودها ----
    location /uploads/ {
        proxy_pass http://127.0.0.1:3000;
        proxy_cache rental_cache;
        proxy_cache_valid 200 7d;
        add_header Cache-Control "public, max-age=604800";
    }

    location /images/ {
        proxy_pass http://127.0.0.1:3000;
        proxy_cache rental_cache;
        proxy_cache_valid 200 7d;
        add_header Cache-Control "public, max-age=604800";
    }

    # ---- sitemap/robots: کش کوتاه سمت سرور ----
    location ~ ^/(sitemap\.xml|sitemaps/|robots\.txt|llms\.txt|rss\.xml) {
        proxy_pass http://127.0.0.1:3000;
        proxy_cache rental_cache;
        proxy_cache_valid 200 6h;
        add_header Cache-Control "public, max-age=3600";
    }

    # ---- API: بدون کش، تایم‌اوت بلندتر برای دانلود سورس ----
    location /api/ {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 300s;
        proxy_buffering off;   # برای دانلود سورس (chunked) ضروری است
    }

    # ---- صفحات (SSR/ISR): کش چندثانیه‌ای سرور برای TTFB پایدار ----
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection $connection_upgrade;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 60s;
        proxy_cache rental_cache;
        proxy_cache_valid 200 30s;
        proxy_cache_use_stale error timeout updating;
        add_header X-Cache-Status $upstream_cache_status;
    }
}
NGINX

sudo ln -sf /etc/nginx/sites-available/rental /etc/nginx/sites-enabled/rental
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx

echo "==> [5/5] پینگ sitemap و بررسی سلامت..."
sleep 3
curl -fsS -o /dev/null -w "homepage: HTTP %{http_code} — %{time_total}s\n" http://127.0.0.1:${PORT}/ || true
curl -fsS -o /dev/null -w "sitemap:  HTTP %{http_code}\n" http://127.0.0.1:${PORT}/sitemap.xml || true

echo ""
echo "✅ استقرار کامل شد."
echo "   سرویس:   sudo systemctl status ${SERVICE_NAME}"
echo "   لاگ:     sudo journalctl -u ${SERVICE_NAME} -f"
echo "   SSL:     sudo certbot --nginx -d ren.ofoghplus.ir"
echo ""
echo "میان‌برهای بعدی (بدون نصب مجدد nginx):"
echo "   bash scripts/deploy-production.sh   # rebuild + restart"
