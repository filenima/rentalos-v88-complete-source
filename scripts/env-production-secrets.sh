#!/bin/bash
# env-production-secrets.sh (v87) — ساخت کلیدهای تولید لازم برای build/start
# پیش‌نیاز: اجرا از ریشهٔ پروژه. مقدارهای قبلی .env حفظ می‌شوند.
# خروجی: فقط نام متغیرها چاپ می‌شود (هرگز مقدارها).
set -euo pipefail
cd "$(dirname "$0")/.."

ENV_FILE=".env"
[ -f "$ENV_FILE" ] || : > "$ENV_FILE"
cp "$ENV_FILE" "$ENV_FILE.bak.$(date +%s)"

add_once() {
  local key="$1" value="$2"
  if grep -qE "^${key}=" "$ENV_FILE"; then
    echo "keep  $key"
  else
    printf '%s=%s\n' "$key" "$value" >> "$ENV_FILE"
    echo "set   $key"
  fi
}

add_once JWT_SECRET "$(openssl rand -hex 32)"
add_once ENCRYPTION_KEY "$(openssl rand -hex 32)"
add_once PII_SALT "$(openssl rand -hex 16)"
add_once API_KEY_SALT "$(openssl rand -hex 16)"
add_once LICENSE_SALT "$(openssl rand -hex 16)"
add_once CHAT_INTERNAL_SECRET "$(openssl rand -hex 16)"
add_once SOURCE_DOWNLOAD_KEY "rentalos-owner-2024"
add_once ENABLE_SOURCE_DOWNLOAD "1"

echo "done — .env updated ($(grep -cE '^[A-Z_]+=' "$ENV_FILE") vars)"
