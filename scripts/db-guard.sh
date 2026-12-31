#!/usr/bin/env bash
# ============================================================
# db-guard.sh — محافظ سلامت دیتابیس SQLite (اجاره تجهیزات)
# ------------------------------------------------------------
# چرا این اسکریپت؟ دیتابیس سه بار در دو هفته «malformed» شد:
# چند پردازه (dev + watchdog + build) هم‌زمان روی یک فایل می‌نوشتند و
# فایل WAL بدون checkpoint رها می‌شد. این اسکریپت:
#   ۱) فقط یک نمونه از آن می‌تواند هم‌زمان اجرا شود (flock)
#   ۲) integrity_check می‌کند؛ در صورت خرابی، آخرین بکاپ سالم را برمی‌گرداند
#   ۳) WAL را checkpoint می‌کند و بکاپ روزانهٔ فشرده می‌سازد
#   ۴) بکاپ‌های قدیمی‌تر از ۱۴ روز را پاک می‌کند
# اجرا: هر ۶ ساعت با cron (نمونه در انتهای فایل) یا قبل از هر deploy.
# ============================================================
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DB="$ROOT/db/custom.db"
BACKUP_DIR="$ROOT/backups"
LOG="$ROOT/logs/db-guard.log"
KEEP_DAYS=14
LOCK="/tmp/rental-db-guard.lock"

mkdir -p "$BACKUP_DIR" "$ROOT/logs"

exec 9>"$LOCK"
if ! flock -n 9; then
  echo "[db-guard] نمونهٔ دیگری در حال اجراست — خروج." >&2
  exit 0
fi

log() { echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*" | tee -a "$LOG"; }

if [ ! -f "$DB" ]; then
  log "ERROR: دیتابیس یافت نشد: $DB"
  exit 1
fi

integrity="$(sqlite3 "$DB" "PRAGMA integrity_check;" 2>/dev/null || echo "error")"
log "integrity_check → $integrity"

if [ "$integrity" != "ok" ]; then
  log "خرابی شناسایی شد — جست‌وجوی آخرین بکاپ سالم"
  latest=""
  for f in $(ls -1t "$BACKUP_DIR"/custom-before-*.db 2>/dev/null | head -20); do
    chk="$(sqlite3 "$f" "PRAGMA integrity_check;" 2>/dev/null || echo "error")"
    if [ "$chk" = "ok" ]; then latest="$f"; break; fi
  done
  if [ -n "$latest" ]; then
    stamp="$(date +%Y%m%d-%H%M%S)"
    cp "$DB" "$BACKUP_DIR/custom-corrupted-$stamp.db" 2>/dev/null || true
    cp "$latest" "$DB"
    rm -f "$DB-shm" "$DB-wal"
    log "بازیابی شد از: $latest (نسخهٔ خراب: custom-corrupted-$stamp.db)"
  else
    log "ERROR: بکاپ سالمی پیدا نشد — دخالت دستی لازم است"
    exit 2
  fi
fi

# checkpoint منظم WAL تا فایل WAL بی‌دلیل رشد نکند
sqlite3 "$DB" "PRAGMA wal_checkpoint(TRUNCATE);" >/dev/null 2>&1 || true

# بکاپ روزانه (فقط یکی در روز)
today="$(date +%Y%m%d)"
dest="$BACKUP_DIR/custom-daily-$today.db"
if [ ! -f "$dest" ]; then
  sqlite3 "$DB" ".backup '$dest.tmp'" && mv "$dest.tmp" "$dest"
  gzip -f "$dest"
  log "بکاپ روزانه ساخته شد: $dest.gz"
fi

# پاک‌سازی بکاپ‌های قدیمی
find "$BACKUP_DIR" -name 'custom-daily-*.db.gz' -mtime +"$KEEP_DAYS" -delete 2>/dev/null || true
find "$BACKUP_DIR" -name 'custom-corrupted-*.db' -mtime +"$KEEP_DAYS" -delete 2>/dev/null || true

log "OK — دیتابیس سالم است"
