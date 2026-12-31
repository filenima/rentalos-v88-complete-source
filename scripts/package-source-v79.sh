#!/bin/bash
# رنتال v79 — بستهٔ کامل سورس (۲۱ دسامبر — دور «بقا وبلاگ + سلامت DB»)
# تغییرات v79 نسبت به v78 (مهم‌ترین):
#  • FIX(BLOG-SURVIVAL — P0): ریشهٔ «وبلاگ روی سرور من نمی‌آید» پیدا و
#    رفع شد: (۱) DB داخل بستهٔ v78 خراب بود (malformed schema — کپی خام
#    بدون wal-checkpoint)؛ (۲) فایل بیمهٔ مقالات db/blog-backup.json.gz هرگز
#    داخل بسته نبود (در ZIP_EXCLUDES افتاده بود) پس auto-restore منبع نداشت.
#    اکنون: wal-checkpoint قبل از کپی + صحت‌سنجی integrity_check + سه فایل
#    حیاتی db/ داخل بسته: custom.db (سالم) + blog-backup.json.gz (۹۴۲ مقاله)
#    + pristine.db (قالب سالم برای بازسازی خودکار).
#  • FIX(lead-form): کامپوننت ./lead-form که در ۱۰ فایل import شده بود ولی
#    در بستهٔ v78 نبود (Module not found) — ساخته شد (fa + en + ۸ re-export).
#  • FIX(newsletter-form): ماژول gمشودگی import در لندینگ ساخته شد.
#  • REWRITE(9-post): ۹ مقالهٔ قدیمی نرم‌افزار حسابداری → بازنویسی کامل
#    تخصصی اجاره (چارت حساب اجاره‌ای، بستن سال اجاره‌ای، قیمت‌گذاری اجاره،
#    شناسنامهٔ تجهیزات، مجوزهای اجاره، ...) — صفر اشاره به برند قدیمی.
#  • FIX(ogImage): ۱۰۷ ogImage گمشده → به coverImage سالم نگاشت شد.
#  • DL-RETRY: سقف تلاش مجدد دانلودِ هر تکه ۳ → ۱۲ (backoff 1s..8s).
#  • ADMIN: رمز سوپرادمین ریست شد: superadmin / Rental@1404
set -e
cd /home/z/my-project
OUT="download/rentalos-v79-complete-source.zip"
rm -f "$OUT"

python3 - << 'PYEOF'
import sqlite3, shutil, sys
# ۱) wal-checkpoint روی DB اصلی (بدون این، کپی خام = فایل خراب در ZIP)
try:
    con = sqlite3.connect('db/custom.db')
    con.execute("PRAGMA wal_checkpoint(TRUNCATE)")
    con.close()
    print("WAL checkpoint done")
except Exception as e:
    print("checkpoint warn:", e)

# ۲) صحت‌سنجی — اگر DB خراب باشد بسته ساخته نمی‌شود (هرگز DB خراب پکیج نکن)
con = sqlite3.connect('db/custom.db')
ok = con.execute('PRAGMA integrity_check').fetchone()[0]
posts = con.execute('SELECT COUNT(*) FROM BlogPost').fetchone()[0]
con.close()
print(f"integrity: {ok} | BlogPost: {posts}")
if ok != 'ok':
    print("FATAL: db/custom.db is corrupt — refusing to package. Restore from backups/ first.")
    sys.exit(1)
if posts < 900:
    print(f"FATAL: expected 942 posts, found {posts} — refusing to package.")
    sys.exit(1)
PYEOF

zip -r -q "$OUT" . \
  -x "node_modules/*" \
  -x ".next/*" \
  -x ".turbo/*" \
  -x "*.log" \
  -x "download/*" \
  -x "upload/*" \
  -x "public/source/*" \
  -x "backups/*" \
  -x "public/uploads/*" \
  -x "private-uploads/*" \
  -x ".git/*" \
  -x "tool-results/*" \
  -x "agent-ctx/*" \
  -x "examples/*" \
  -x "offline-app/*" \
  -x ".DS_Store" \
  -x ".source-dev-key" \
  -x "*.zip" \
  -x "db/custom.db" \
  -x "db/custom.db-shm" \
  -x "db/custom.db-wal" \
  -x "db/custom-corrupted-*" \
  -x "db/corrupt-backup-*" \
  -x "db/corrupt-backup-*/*" \
  -x "db/pristine.db" \
  -x "db/blog-backup.json.gz" \
  -x "scripts/tmp/*" \
  -x ".tmp-work/*" \
  -x "tests/*" \
  -x "mini-services/*/node_modules/*" \
  -x "mini-services/*/bun.lock" \
  -x "scripts-tmp/*" \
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
  -x ".zscripts/*" \
  -x "docs/agent*" \
  -x "supervisor.log*" \
  -x "supervisor.log.*" \
  -x "tsconfig.w1a-*.json" \
  -x "tsconfig.v4check.json" \
  -x "tsconfig.task8-*.json" \
  -x "tsconfig.rental-scope.json" \
  -x "tsconfig.t3a-check.json" \
  -x "skills/*" \
  -x ".source-manifest.json" \
  -x ".source-expired"

# FIX(v79): سه فایل حیاتی db/ با اسم درست از ریشه اضافه می‌شوند (نه از staging قدیمی)
zip -q -j "$OUT" db/custom.db
python3 - << 'PYEOF'
import zipfile, os
src = "download/rentalos-v79-complete-source.zip"
tmp = "download/rentalos-v79-tmp.zip"
with zipfile.ZipFile(src, 'r') as zin, zipfile.ZipFile(tmp, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as zout:
    for item in zin.infolist():
        data = zin.read(item.filename)
        if item.filename == "custom.db":
            item.filename = "db/custom.db"
        zout.writestr(item, data)
os.replace(tmp, src)
print("db/custom.db placed inside zip")
PYEOF
zip -q "$OUT" db/blog-backup.json.gz db/pristine.db

echo "=== VERIFY ZIP CONTENTS (critical files) ==="
python3 - << 'PYEOF'
import zipfile
z = zipfile.ZipFile("download/rentalos-v79-complete-source.zip")
names = z.namelist()
for critical in ["db/custom.db", "db/blog-backup.json.gz", "db/pristine.db",
                 "app/services/lead-form.tsx", "app/en/services/lead-form.tsx",
                 "components/landing-v5/newsletter-form.tsx",
                 "lib/blog-auto-restore.ts", "lib/source-zip.ts",
                 "package.json", "prisma/schema.prisma"]:
    print(("OK  " if critical in names else "MISS") + " " + critical)
print("total files:", len(names))
# sanity: DB inside zip readable?
import io, sqlite3
db_bytes = z.read("db/custom.db")
con = sqlite3.connect(":memory:")
con.deserialize(db_bytes)
print("in-zip DB integrity:", con.execute("PRAGMA integrity_check").fetchone()[0])
print("in-zip BlogPost count:", con.execute("SELECT COUNT(*) FROM BlogPost").fetchone()[0])
PYEOF

ls -la "$OUT"
echo "ZIP_DONE"
