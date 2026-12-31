#!/bin/bash
# complete-build-manifests.sh (v87)
# ============================================================
# تکمیل manifestهای build در محیط کم‌RAM:
# در این سندباکس فاز «Collecting page data» با OOM کشته می‌شود، اما
# خروجی کامپایل (server/app + static + app-paths-manifest) کامل است.
# این اسکریپت فایل‌هایی را که در همان فاز ساخته می‌شوند با مقادیر معتبر
# می‌سازد تا `next start` بتواند سرو کند (رندر بر‌درخواست — صفحات در
# اولین بازدید ساخته و کش می‌شوند).
# استفاده: bash scripts/complete-build-manifests.sh
#          سپس: node scripts/fix-dynamic-routes.js
# ============================================================
set -euo pipefail
cd "$(dirname "$0")/.."
[ -d .next/server/app ] || { echo ".next/server/app not found — build first"; exit 1; }

PREVIEW_ID="$(openssl rand -hex 16)"
PREVIEW_SIGN="$(openssl rand -hex 32)"
PREVIEW_ENC="$(openssl rand -hex 32)"

# 1) BUILD_ID
if [ ! -f .next/BUILD_ID ]; then
  openssl rand -hex 16 | tr 'a-f' 'A-Z' | cut -c1-20 > .next/BUILD_ID
  echo "BUILD_ID written: $(cat .next/BUILD_ID)"
else
  echo "BUILD_ID exists: $(cat .next/BUILD_ID)"
fi

# 2) prerender-manifest.json — خالیِ معتبر (همهٔ صفحات بر‌درخواست)
if [ ! -f .next/prerender-manifest.json ]; then
  cat > .next/prerender-manifest.json <<EOF
{
  "version": 4,
  "routes": {},
  "dynamicRoutes": {},
  "notFoundRoutes": [],
  "preview": {
    "previewModeId": "${PREVIEW_ID}",
    "previewModeSigningKey": "${PREVIEW_SIGN}",
    "previewModeEncryptionKey": "${PREVIEW_ENC}"
  }
}
EOF
  echo "prerender-manifest.json written (on-demand rendering)"
else
  echo "prerender-manifest.json exists"
fi

# 3) routes-manifest.json — حداقلِ معتبر برای اپِ App-Router-محور
if [ ! -f .next/routes-manifest.json ]; then
  cat > .next/routes-manifest.json <<EOF
{
  "version": 3,
  "pages404": true,
  "caseSensitive": false,
  "basePath": "",
  "redirects": [],
  "headers": [],
  "staticRoutes": [],
  "dynamicRoutes": [],
  "dataRoutes": [],
  "rewrites": { "beforeFiles": [], "afterFiles": [], "fallback": [] },
  "preview": {
    "previewModeId": "${PREVIEW_ID}",
    "previewModeSigningKey": "${PREVIEW_SIGN}",
    "previewModeEncryptionKey": "${PREVIEW_ENC}"
  }
}
EOF
  echo "routes-manifest.json written (minimal, app-router)"
else
  echo "routes-manifest.json exists"
fi

# 4) pages-manifest.json — بدون صفحات pages-router
if [ ! -f .next/server/pages-manifest.json ]; then
  printf '{}\n' > .next/server/pages-manifest.json
  echo "pages-manifest.json written"
fi

# 5) functions-config-manifest.json — بدون middleware سفارشی
if [ ! -f .next/server/functions-config-manifest.json ]; then
  printf '{\n  "version": 1,\n  "functions": {}\n}\n' > .next/server/functions-config-manifest.json
  echo "functions-config-manifest.json written"
fi

echo "done — now run: node scripts/fix-dynamic-routes.js && npx next start -p 3000"
