#!/bin/bash
# رنتال v82 — بستهٔ کامل سورس (۲۴ دسامبر — دور «دانلود پایدار»)
# سیاست‌های v82 نسبت به v81 (مهم‌ترین):
#  • WITHOUT-DB: هیچ فایل ‎*.db‎ (custom.db / pristine.db / wal / shm) داخل
#    بسته نیست — به‌جای آن db/README.md (راهنمای bun install + db push) و
#    db/blog-backup.json.gz (بیمهٔ ~۹۴۰ مقاله — auto-restore در بوت اول).
#    نتیجه: بسته از ~۳۶MB به ~۱۸MB رسید → ریشهٔ «تا وسطاش دانلود میشه بعد
#    failed» (قطعِ تایم‌اوت/پروکسی روی پاسخ‌های حجیم) عملاً حذف می‌شود.
#  • WITH .env.example (الگوی بدون راز — DATABASE_URL / JWT_SECRET /
#    ZARINPAL_MERCHANT_ID و…). فایل ‎.env‎ واقعی هرگز داخل بسته نیست.
#  • دانلود تکه‌ای ۲MB + Range/206 + ادامهٔ دقیق پس از قطعی (DL-1)
#    از طریق /api/download-source (بدون تغییر رفتار کاربر).
#  • مسیر مستقیم نسخه‌دار: /api/download-source/rentalos-v82-complete-source.zip
set -e
cd /home/z/my-project
V=82
OUT="download/rentalos-v${V}-complete-source.zip"
rm -f "$OUT"

echo "=== 1) BUILD ZIP (excludes: node_modules/.next/.git/db/*.db/uploads-source/logs) ==="
zip -r -q "$OUT" . \
  -x "node_modules/*" \
  -x ".next/*" \
  -x ".next-cache/*" \
  -x ".turbo/*" \
  -x "*.log" \
  -x "download/*" \
  -x "upload/*" \
  -x "public/source/*" \
  -x "public/uploads/tmp/*" \
  -x "backups/*" \
  -x "private-uploads/*" \
  -x ".git/*" \
  -x "tool-results/*" \
  -x "agent-ctx/*" \
  -x "examples/*" \
  -x "offline-app/node_modules/*" \
  -x ".DS_Store" \
  -x "*/.DS_Store" \
  -x ".source-dev-key" \
  -x "*.zip" \
  -x "db/*" \
  -x "db/corrupt-backup-*" \
  -x "db/corrupt-backup-*/*" \
  -x "scripts/tmp/*" \
  -x ".tmp-work/*" \
  -x "tests/*" \
  -x ".zscripts/*" \
  -x "skills/*" \
  -x "mini-services/*/node_modules/*" \
  -x "mini-services/*/bun.lock" \
  -x "*.pid" \
  -x ".source-sha256" \
  -x "*.webm" \
  -x "*.mp4" \
  -x "dist-*/**" \
  -x "scripts/_agent-task-*.md" \
  -x "scripts/_count-cities.ts" \
  -x "scripts/_list-cities.ts" \
  -x "scripts/_list-slugs.ts" \
  -x "scripts/validate-batches.js" \
  -x "mint.mjs" \
  -x "mint2.mjs" \
  -x "mint-sa.mjs.ts" \
  -x "docs/agent*" \
  -x "supervisor.log.*" \
  -x "tsconfig.w1a-*.json" \
  -x "tsconfig.v4check.json" \
  -x "tsconfig.task8-*.json" \
  -x "tsconfig.rental-scope.json" \
  -x "tsconfig.t3a-check.json" \
  -x ".source-manifest.json" \
  -x ".source-expired" \
  -x ".env"

echo "=== 2) ADD db/ (README + blog backup — NO *.db) ==="
zip -q "$OUT" db/README.md
[ -f db/blog-backup.json.gz ] && zip -q "$OUT" db/blog-backup.json.gz

echo "=== 3) VERIFY ZIP CONTENTS ==="
python3 - << 'PYEOF'
import zipfile, sys
z = zipfile.ZipFile("download/rentalos-v82-complete-source.zip")
names = z.namelist()
bad = z.testzip()
print("crc testzip:", "OK" if bad is None else f"CORRUPT: {bad}")

# فایل‌های حیاتی
for critical in ["db/README.md", "db/blog-backup.json.gz", ".env.example",
                 "package.json", "bun.lock", "next.config.ts", "tsconfig.json",
                 "tailwind.config.ts", "postcss.config.mjs", "components.json",
                 "eslint.config.mjs", "Caddyfile", "proxy.ts", "instrumentation.ts",
                 "prisma/schema.prisma", "prisma/schema.postgres.prisma",
                 "lib/source-zip.ts", "lib/source-download.ts",
                 "components/download/source-downloader.tsx",
                 "app/download/page.tsx",
                 "app/api/download-source/route.ts",
                 "app/api/download-source/chunk/route.ts",
                 "app/api/download-source/manifest/route.ts",
                 "app/api/download-source/[file]/route.ts",
                 "scripts/package-source-v82.sh"]:
    print(("OK  " if critical in names else "MISS") + " " + critical)

# ممنوعه‌ها — هیچ‌کدام نباید باشد
forbidden_prefixes = ("node_modules/", ".next/", ".git/", "download/", "upload/",
                      "public/source/", "db/custom", "db/pristine",
                      "tool-results/", "agent-ctx/", "backups/", "skills/",
                      ".zscripts/", "tests/", "examples/", "scripts/tmp/")
forbidden_exact = {".env", "db/custom.db", "db/pristine.db", "db/custom.db-wal", "db/custom.db-shm"}
leaks = [n for n in names if n in forbidden_exact or n.startswith(forbidden_prefixes)]
if leaks:
    print("FORBIDDEN LEAKS:", leaks[:20]); sys.exit(1)
print("no forbidden paths — OK")

db_files = [n for n in names if n.startswith("db/")]
print("db/ inside zip:", db_files)
uploads = [n for n in names if n.startswith("public/uploads/")]
print("public/uploads files inside zip:", len(uploads))
print("total files:", len(names))
PYEOF

echo "=== 4) UNZIP INTEGRITY TEST (full CRC) ==="
unzip -t -qq "$OUT" > /dev/null && echo "unzip -t: OK"

echo "=== 5) COPY to upload/ and download/ + refresh latest ==="
cp -f "$OUT" "upload/rentalos-v${V}-complete-source.zip"
# OUT از ابتدا داخل download/ ساخته شده — کپی روی خودش لازم نیست
# نسخهٔ latest برای دانلود تکه‌ای هم تازه شود
cp -f "$OUT" "download/rental-source-latest.zip"
# کش مانیفست قدیمی پاک شود تا سرور مانیفست v82 (حجم/sha256) را بازسازی کند
rm -f download/.source-manifest.json download/.source-sha256 download/.source-expired

SIZE=$(stat -c%s "$OUT")
SHA=$(sha256sum "$OUT" | cut -d' ' -f1)
echo "=== v82 DONE ==="
echo "file:  $OUT"
echo "size:  $SIZE bytes ($((SIZE / 1024 / 1024)) MB)"
echo "sha256: $SHA"
echo "copies: upload/rentalos-v${V}-complete-source.zip , download/rental-source-latest.zip"
