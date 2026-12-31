#!/usr/bin/env python3
# ============================================================
# db-guard.py — محافظ سلامت دیتابیس SQLite (بدون وابستگی به sqlite3 CLI)
# ------------------------------------------------------------
# دیتابیس چند بار «malformed» شد (چند پردازهٔ هم‌زمان + WAL رهاشده).
# این اسکریپت:
#   ۱) فقط یک نمونهٔ هم‌زمان (فایل قفل)
#   ۲) integrity_check؛ در صورت خرابی آخرین بکاپ سالم را برمی‌گرداند
#   ۳) WAL checkpoint + بکاپ روزانهٔ فشرده
#   ۴) پاک‌سازی بکاپ‌های قدیمی‌تر از ۱۴ روز
# اجرا: python3 scripts/db-guard.py   (هر ۶ ساعت با cron)
# ============================================================
import os
import sys
import glob
import gzip
import shutil
import sqlite3
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DB = ROOT / "db" / "custom.db"
BACKUP_DIR = ROOT / "backups"
LOG = ROOT / "logs" / "db-guard.log"
LOCK = Path("/tmp/rental-db-guard.lock")
KEEP_DAYS = 14

BACKUP_DIR.mkdir(exist_ok=True)
LOG.parent.mkdir(exist_ok=True)


def log(msg: str) -> None:
    line = f"[{time.strftime('%Y-%m-%d %H:%M:%S')}] {msg}"
    print(line)
    with LOG.open("a", encoding="utf-8") as f:
        f.write(line + "\n")


def integrity(db_path: Path) -> str:
    try:
        con = sqlite3.connect(str(db_path))
        try:
            return con.execute("PRAGMA integrity_check").fetchone()[0]
        finally:
            con.close()
    except Exception as exc:  # noqa: BLE001
        return f"error: {exc}"


def lock() -> bool:
    try:
        fd = os.open(str(LOCK), os.O_CREAT | os.O_EXCL | os.O_WRONLY)
        os.write(fd, str(os.getpid()).encode())
        os.close(fd)
        return True
    except FileExistsError:
        return False


def unlock() -> None:
    try:
        LOCK.unlink()
    except FileNotFoundError:
        pass


def backup_daily() -> None:
    today = time.strftime("%Y%m%d")
    dest = BACKUP_DIR / f"custom-daily-{today}.db"
    if dest.exists() or dest.with_suffix(".db.gz").exists():
        return
    src = sqlite3.connect(str(DB))
    out = sqlite3.connect(str(dest))
    try:
        src.backup(out)
    finally:
        out.close()
        src.close()
    with open(dest, "rb") as f_in, gzip.open(str(dest) + ".gz", "wb") as f_out:
        shutil.copyfileobj(f_in, f_out)
    dest.unlink()
    log(f"بکاپ روزانه ساخته شد: {dest.name}.gz")


def cleanup() -> None:
    cutoff = time.time() - KEEP_DAYS * 86400
    for pattern in ("custom-daily-*.db.gz", "custom-corrupted-*.db"):
        for f in glob.glob(str(BACKUP_DIR / pattern)):
            if os.path.getmtime(f) < cutoff:
                os.remove(f)


def main() -> int:
    if not lock():
        log("نمونهٔ دیگری در حال اجراست — خروج")
        return 0
    try:
        if not DB.exists():
            log(f"ERROR: دیتابیس یافت نشد: {DB}")
            return 1
        status = integrity(DB)
        log(f"integrity_check → {status}")
        if status != "ok":
            log("خرابی شناسایی شد — جست‌وجوی آخرین بکاپ سالم")
            candidates = sorted(
                glob.glob(str(BACKUP_DIR / "custom-before-*.db"))
                + glob.glob(str(BACKUP_DIR / "custom-daily-*.db")),
                key=os.path.getmtime,
                reverse=True,
            )
            latest = None
            for cand in candidates:
                if integrity(Path(cand)) == "ok":
                    latest = cand
                    break
            if not latest:
                log("ERROR: بکاپ سالمی پیدا نشد — دخالت دستی لازم است")
                return 2
            stamp = time.strftime("%Y%m%d-%H%M%S")
            shutil.copy2(DB, BACKUP_DIR / f"custom-corrupted-{stamp}.db")
            shutil.copy2(latest, DB)
            for suffix in ("-shm", "-wal"):
                p = Path(str(DB) + suffix)
                if p.exists():
                    p.unlink()
            log(f"بازیابی شد از: {latest} (نسخهٔ خراب: custom-corrupted-{stamp}.db)")
        con = sqlite3.connect(str(DB))
        try:
            con.execute("PRAGMA wal_checkpoint(TRUNCATE)")
        finally:
            con.close()
        backup_daily()
        cleanup()
        log("OK — دیتابیس سالم است")
        return 0
    finally:
        unlock()


if __name__ == "__main__":
    sys.exit(main())
