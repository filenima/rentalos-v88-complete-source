#!/bin/bash
# رنتال v80 — بستهٔ کامل سورس (۲۲ دسامبر — دور «تصویر کالا + موجودیت تعدادی + پنل کاربر تمیز»)
# تغییرات v80 نسبت به v79 (مهم‌ترین):
#  • FIX(عکس کالا — P0): imageUrl از createProductSchema حذف شده بود و zod آن
#    را strip می‌کرد → هر کالای جدید بدون عکس ذخیره می‌شد. اکنون با sanitizeImageUrl
#    مرکزی ذخیره می‌شود (مسیر داخلی /uploads/ یا آدرس https بیرونی) + unit اختیاری.
#  • FIX(موجودی تجهیزات — درخواست مالک): فیلدهای quantity/quantityRented به مدل
#    Equipment (هر دو schema) اضافه شد؛ فرم، جدول و API ایجاد/ویرایش پشتیبانی کامل —
#    «شاید از ی تجهیز تعداد بالایی داشته باشن».
#  • FIX(پنل کاربر — درخواست مالک): «مدیریت وبلاگ سایت» و «مدیریت سایت و سئو» و
#    «انبار و اقلام» از سایدبار کاربر حذف شدند (فقط پنل ادمین؛ انبار با تجهیزات ادغام).
#    برچسب تجهیزات → «تجهیزات و موجودی اجاره»؛ ویترین → «ویترین اجاره تجهیزات».
#  • FIX(پس‌زمینهٔ اسلایدر/هیرو — P0): صفحهٔ اصلی در production استاتیک prerender
#    می‌شد و تغییرات ادمین هرگز دیده نمی‌شد → ISR ۳۰ ثانیه + revalidatePath فوری
#    در ذخیرهٔ hero-media و site-content.
#  • FIX(متن‌های حسابداری قدیمی): ویترین و فرم‌های کالا به بافت «اجاره تجهیزات»
#    بازنویسی شدند؛ پیشنویس صرفاً-حسابداری «دفتر روزنامه و دفتر کل» با مثال‌های
#    اجاره بازنویسی شد (عنوان/چکیده/کلیدواژه/مقدمه).
#  • CLEANUP(کد مرده): ۱۱ tsconfig موقت + scripts-tmp (۱۰۰ فایل) + اسکریپت‌های
#    _tmp حذف شدند.
#  • PACKAGING: public/uploads این‌بار داخل بسته است (دیتابیس به تصاویر ارجاع
#    می‌دهد؛ بدون آنها عکس تجهیزات روی سرور ۴۰۴ می‌شد).
set -e
cd /home/z/my-project
OUT="download/rentalos-v80-complete-source.zip"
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

# ۲) صحت‌سنجی — اگر DB خراب باشد بسته ساخته نمی‌شود
con = sqlite3.connect('db/custom.db')
ok = con.execute('PRAGMA integrity_check').fetchone()[0]
posts = con.execute('SELECT COUNT(*) FROM BlogPost').fetchone()[0]
eq_qty = con.execute("SELECT COUNT(*) FROM pragma_table_info('Equipment') WHERE name IN ('quantity','quantityRented')").fetchone()[0]
con.close()
print(f"integrity: {ok} | BlogPost: {posts} | Equipment quantity cols: {eq_qty}")
if ok != 'ok':
    print("FATAL: db/custom.db is corrupt — refusing to package.")
    sys.exit(1)
if posts < 900:
    print(f"FATAL: expected 942 posts, found {posts} — refusing to package.")
    sys.exit(1)
if eq_qty < 2:
    print("FATAL: Equipment quantity/quantityRented missing — run db:push first.")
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
  -x "db/custom-checkpoint.db" \
  -x "db/corrupt-backup-*" \
  -x "db/corrupt-backup-*/*" \
  -x "scripts/tmp/*" \
  -x ".tmp-work/*" \
  -x "tests/*" \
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
  -x ".zscripts/*" \
  -x "docs/agent*" \
  -x "supervisor.log.*" \
  -x "tsconfig.w1a-*.json" \
  -x "tsconfig.v4check.json" \
  -x "tsconfig.task8-*.json" \
  -x "tsconfig.rental-scope.json" \
  -x "tsconfig.t3a-check.json" \
  -x "skills/*" \
  -x ".source-manifest.json" \
  -x ".source-expired"
# توجه: public/uploads «عمداً» داخل بسته می‌ماند (v80) — تصاویر آپلودی تجهیزات/هیرو

# سه فایل حیاتی db/ با اسم درست از ریشه اضافه می‌شوند
zip -q -j "$OUT" db/custom.db
python3 - << 'PYEOF'
import zipfile, os
src = "download/rentalos-v80-complete-source.zip"
tmp = "download/rentalos-v80-tmp.zip"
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
z = zipfile.ZipFile("download/rentalos-v80-complete-source.zip")
names = z.namelist()
for critical in ["db/custom.db", "db/blog-backup.json.gz", "db/pristine.db",
                 "app/services/lead-form.tsx", "app/en/services/lead-form.tsx",
                 "components/landing-v5/newsletter-form.tsx",
                 "lib/blog-auto-restore.ts", "lib/source-zip.ts",
                 "components/modules/rental-equipment.tsx",
                 "lib/schemas.ts", "app/api/products/route.ts",
                 "lib/nav-config.ts", "app/page.tsx",
                 "package.json", "prisma/schema.prisma", "prisma/schema.postgres.prisma"]:
    print(("OK  " if critical in names else "MISS") + " " + critical)
uploads = [n for n in names if n.startswith("public/uploads/")]
print("public/uploads files inside zip:", len(uploads))
print("total files:", len(names))
# sanity: DB داخل بسته خوانا؟
import io, sqlite3
db_bytes = z.read("db/custom.db")
con = sqlite3.connect(":memory:")
con.deserialize(db_bytes)
print("BlogPost in packaged DB:", con.execute("SELECT COUNT(*) FROM BlogPost").fetchone()[0])
print("Equipment quantity cols:", con.execute("SELECT COUNT(*) FROM pragma_table_info('Equipment') WHERE name IN ('quantity','quantityRented')").fetchone()[0])
con.close()
PYEOF

echo "=== COPY to upload/ and download/ ==="
cp -f "$OUT" "upload/rentalos-v80-complete-source.zip"
cp -f "$OUT" "download/rentalos-v80-complete-source.zip"
# نسخهٔ latest برای دانلود تکه‌ای هم تازه شود
cp -f "$OUT" "download/rental-source-latest.zip"
rm -f download/.source-manifest.json download/.source-sha256
ls -la "$OUT" "upload/rentalos-v80-complete-source.zip"
echo "v80 packaging DONE"
