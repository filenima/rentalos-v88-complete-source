#!/bin/bash
# dev-supervisor.sh — سوپروایزر دائمی سرور dev «Rental OS» (v5)
# =============================================================================
# FIX(v5-stability — ریشهٔ «سایت گیر می‌کند / بالا نمی‌آید»):
#  ۱) باگ تکرار پروسه: قبلاً اگر health-check در میانهٔ کامپایل طولانی
#     تایم‌اوت می‌شد (رفتار عادی dev)، سوپروایزر فکر می‌کرد سرور مرده و
#     یک «next dev» دوم لانچ می‌کرد که با EADDRINUSE کرش می‌کرد و حلقهٔ
#     بی‌نهایت «next dev exited rc=0» می‌ساخت + dev.log مدام خالی می‌شد.
#     حالا قبل از لانچ، وجودِ خودِ پروسه چک می‌شود (pgrep) — پروسهٔ زنده
#     یعنی «در حال کامپایل»، نه «مرده».
#  ۲) بازیافت حافظهٔ پیش‌رونده: آستانهٔ ۲۶۵۰MB عملاً هر ۲ دقیقه ری‌استارت
#     می‌زد و درخواست‌های در-جریان کاربر را می‌کشت (لودر ابدی). حالا:
#     - آستانه به ۳۴۵۰MB رفت (فقط نزدیک OOM واقعی کرنل)
#     - هر ۳ دقیقه چک می‌شود
#     - اگر کاربری «همین حالا» متصل است (اتصال ESTABLISHED روی ۳۰۰۰)
#       هرگز ری‌استارت نمی‌زنیم — فقط وقتی سایت بیکار است.
#  ۳) dev.log فقط هنگام راه‌اندازی واقعی (پروسهٔ مرده) خالی می‌شود.
# =============================================================================

ROOT="/home/z/my-project"
LOG="$ROOT/supervisor.log"
DEVLOG="$ROOT/dev.log"
# FIX(v8): آستانهٔ ۳۴۵۰ دیر بود — کرنل در ~۳.۰۸GB (قبل از رسیدن چک ۳‌دقیقه‌ای)
# OOM-kill می‌زد. آستانهٔ ۲۹۵۰ + چک هر ۶۰s = ری‌استارت کنترل‌شده قبل از مرگ.
# نکته: حالت پایدار پس از کامپایل /app حدود ~۲.۷GB است — آستانه باید بالاتر
# از آن باشد وگرنه سرورِ سالمِ در حال کار مدام ری‌استارت می‌شود.
RSS_RECYCLE_LIMIT_MB=2950   # فقط وقتی بیکار است (کاربر متصل ≠ ری‌استارت)
MEM_CHECK_INTERVAL=60       # هر ۶۰ ثانیه — واکنش سریع به رشد حافظه
log() { echo "[$(date '+%F %H:%M:%S')] $*" >> "$LOG"; }

LOCK=/tmp/rentalos-dev-supervisor.lock
if [ -f "$LOCK" ] && kill -0 "$(cat $LOCK)" 2>/dev/null; then
  log "another supervisor alive (pid $(cat $LOCK)) — exiting"
  exit 0
fi
echo $$ > "$LOCK"
log "=== supervisor v5 started (pid $$) ==="

bash "$ROOT/scripts/dev-services.sh" >> "$LOG" 2>&1
LAST_MINI_CHECK=$(date +%s)
LAST_MEM_CHECK=$(date +%s)
# FIX(v7): WARMED باید بعد از «هر» ری‌استارت سرور ریست شود — قبلاً فقط
# یک‌بار در عمرِ سوپروایزر گرم می‌شد؛ سرورِ تازه‌ری‌استارت‌شده سرد می‌ماند و
# اولین کاربر کامپایل سنگین /app را می‌کشید (ریشهٔ «در حال آماده‌سازی» ابدی).
LAST_KNOWN_PID=""
WARMED=""

next_pid() { pgrep -f "next-server" | head -1; }

next_rss_mb() {
  local pid; pid=$(next_pid)
  [ -n "$pid" ] || { echo 0; return; }
  awk '/VmRSS/ {print int($2/1024)}' "/proc/$pid/status" 2>/dev/null || echo 0
}

# آیا کاربری همین حالا به سرور متصل است؟ (اتصال TCP برقرار روی ۳۰۰۰)
has_active_users() {
  ss -tn state established 2>/dev/null | grep -q ':3000' && return 0 || return 1
}

while true; do
  pid=$(next_pid)

  # FIX(v7): اگر PID عوض شد یعنی سرور ری‌استارت شده → کش گرم بی‌اعتبار است
  if [ -n "$LAST_KNOWN_PID" ] && [ "$pid" != "$LAST_KNOWN_PID" ]; then
    log "server restarted (pid $LAST_KNOWN_PID → ${pid:-none}) — resetting warm state"
    WARMED=""
  fi
  LAST_KNOWN_PID="$pid"

  if [ -n "$pid" ]; then
    # ===== پروسهٔ سرور زنده است =====
    code=$(curl -s -o /dev/null -w "%{http_code}" -m 8 http://127.0.0.1:3000/api/health 2>/dev/null)
    now=$(date +%s)

    if [ "$code" = "200" ]; then
      # --- گرم‌کردن /app پس از هر بوت (v5): گراف سنگین AppShell حین
      # --- کامپایل تا ~۳.۳GB رم می‌گیرد؛ اگر اولین بازدید کاربر آن را
      # --- کامپایل کند، سرور OOM می‌میرد و کاربر خطای chunk می‌بیند.
      # --- گرم‌کردن در بیکاریِ بوت، این انفجار را به لحظهٔ ری‌استارت منتقل
      # --- می‌کند. فقط یک‌بار در هر عمرِ پروسه.
      if [ -z "$WARMED" ]; then
        WARMED=1
        # FIX(v8-warm): گرم‌کردن حافظه-آگاه با شکستن خودکار حلقهٔ OOM —
        # ریشهٔ حلقهٔ ری‌استارت: warm روی «همهٔ» مسیرهای سنگین، RSS را از
        # ~۳GB می‌گذراند → کرنل OOM-kill می‌زند → ری‌استارت → warm دوباره…
        # قواعد جدید:
        #  ۱) فقط مسیرهای حیاتی و سبک گرم می‌شوند (گیت دمو + صفحهٔ اپ)
        #  ۲) قبل از «هر» درخواست، MemAvailable چک می‌شود؛ < ۱۲۰۰MB = توقف کل
        #  ۳) اگر سرور ظرف ۵ دقیقه دوبار ری‌استارت شده باشد، warm به مدت
        #     ۱۰ دقیقه غیرفعال می‌ماند (شکستن حلقهٔ OOM)
        RESTART_TIMES_FILE="/tmp/rentalos-restart-times"
        now_s=$(date +%s)
        recent=$(awk -v t="$now_s" '$1 > t-300' "$RESTART_TIMES_FILE" 2>/dev/null | wc -l)
        if [ "$recent" -ge 2 ]; then
          log "warm paused: $recent restarts in 5min (OOM-loop breaker) — cooling down"
          echo "$((now_s + 600))" > /tmp/rentalos-warm-paused-until
        fi
        if [ -f /tmp/rentalos-warm-paused-until ] && [ "$(cat /tmp/rentalos-warm-paused-until 2>/dev/null)" -gt "$now_s" ]; then
          log "warm still paused (until $(cat /tmp/rentalos-warm-paused-until)) — skipping"
        else
          log "warming critical routes (memory-aware) in background"
          (
            sleep 8
            # warm_one <route> [min_avail_mb] — پیش‌فرض ۱۲۰۰MB
            warm_one() {
              local route="$1"; local min_mb="${2:-1200}"
              # حافظهٔ آزاد قبل از هر درخواست — اگر کم است، کل warm متوقف شود
              avail=$(awk '/MemAvailable/ {print int($2/1024)}' /proc/meminfo 2>/dev/null || echo 9999)
              if [ "${avail:-9999}" -lt "$min_mb" ]; then
                log "warm aborted: low memory (${avail}MB < ${min_mb}MB) before $route"
                exit 0
              fi
              curl -s -o /dev/null -m 90 "http://127.0.0.1:3000$route"
              sleep 5
            }
            # ۱) گیت سبک دمو/تریال/ورود (v8: مسیر /auth — بحرانی‌ترین مسیر
            # بازدیدکنندهٔ جدید؛ با کش دیسکِ بزرگ، بوتِ خودِ سرور ~۱.۹GB می‌گیرد
            # → آستانهٔ ۸۵۰MB کافی است چون کامپایل از کش تدریجی/ارزان است)
            warm_one "/auth?start=demo" 850
            # ۲) پوستهٔ اپ — بعد از /auth (چانک‌های مشترک آماده‌اند → کامپایل
            # تدریجی‌تر و ارزان‌تر: تست واقعی ۱۱.۹s از سرور تازه). فقط اگر
            # حافظهٔ کافی آزاد است (آستانهٔ ۱۵۰۰MB) — وگرنه اولین کاربرِ وارد‌شده
            # آن را با سرورِ سبک‌تر کامپایل می‌کند.
            warm_one "/app" 1400
            # ۳) لندینگ (اولین برخورد بازدیدکننده) — کم‌اولویت
            warm_one "/" 800
            log "warm routes done"
          ) &
        fi
      fi
      # --- بازیافت حافظه — فقط وقتی بیکار و واقعاً نزدیک OOM ---
      if [ $((now - LAST_MEM_CHECK)) -gt $MEM_CHECK_INTERVAL ]; then
        LAST_MEM_CHECK=$now
        RSS=$(next_rss_mb)
        if [ "$RSS" -gt "$RSS_RECYCLE_LIMIT_MB" ]; then
          if has_active_users; then
            log "mem high (RSS=${RSS}MB) but users active — defer recycle"
          else
            log "memory recycle: RSS=${RSS}MB > ${RSS_RECYCLE_LIMIT_MB}MB and idle — controlled restart"
            pkill -f "next dev -p 3000" 2>/dev/null
            pkill -f "next-server" 2>/dev/null
            sleep 2
          fi
        else
          log "memcheck ok: RSS=${RSS}MB health=200"
        fi
      fi
    else
      # پروسه زنده ولی health جواب نداد → کامپایل طولانی است؛ فقط صبر.
      log "server alive (pid $pid) but health=${code:-timeout} — compiling, waiting"
    fi

    # هر ۵ دقیقه mini-services چک شوند
    if [ $((now - LAST_MINI_CHECK)) -gt 300 ]; then
      bash "$ROOT/scripts/dev-services.sh" >> "$LOG" 2>&1
      LAST_MINI_CHECK=$now
    fi

    sleep 10
    continue
  fi

  # ===== پروسهٔ سرور واقعاً مرده است — راه‌اندازی =====
  log "next-server process not found — starting next dev"
  # FIX(v8): ثبت زمان ری‌استارت برای شکستن حلقهٔ OOM (اگر دوبار در ۵ دقیقه
  # ری‌استارت شده باشد، warm بعدی ۱۰ دقیقه عقب می‌افتد)
  echo "$(date +%s)" >> /tmp/rentalos-restart-times
  tail -20 /tmp/rentalos-restart-times > /tmp/rentalos-restart-times.tmp 2>/dev/null && mv /tmp/rentalos-restart-times.tmp /tmp/rentalos-restart-times
  : > "$DEVLOG"
  cd "$ROOT" || exit 1
  env NODE_OPTIONS='--max-old-space-size=1536' TURBOPACK_MAX_WORKERS=1 NEXT_TELEMETRY_DISABLED=1 \
    bunx next dev -p 3000 -H 0.0.0.0 >> "$DEVLOG" 2>&1 &
  log "launched next dev (bg pid $!)"
  # چرخهٔ بعدی (۱۰ ثانیه بعد) سلامت را چک می‌کند — بدون wait که با
  # زنجیرهٔ bunx→node→next-server گره می‌خورد (باگ v5: wait زود برمی‌گشت
  # و لانچ تکراری EADDRINUSE می‌ساخت)
  sleep 10
done
