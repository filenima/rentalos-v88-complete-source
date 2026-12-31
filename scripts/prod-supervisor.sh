#!/bin/bash
# prod-supervisor.sh — نگهبان سرور production «Rental OS» (v86)
# =============================================================================
# چرا این نگهبان لازم است:
#  ۱) سندباکس پلتفرم به‌طور دوره‌ای node_modules را پاک می‌کند (فضای دیسک).
#     سرورِ در حال اجرا معمولاً زنده می‌ماند (ماژول‌ها در حافظه‌اند)، اما
#     ری‌استارت بعدی می‌میرد. نگهبان با bun install (≈۲۰ ثانیه) بازمی‌سازاند.
#  ۲) اگر پروسهٔ next-server بمیرد (کرش/OOM)، دوباره next start می‌زند.
#  ۳) گارد حافظه: production باید ~۳۰۰-۷۰۰MB باشد؛ اگر بیش از ۱۵۰۰MB شد
#     (نشتی)، فقط وقتی کاربری متصل نیست ری‌استارت کنترل‌شده می‌زند.
# بیلد: .next آماده است (BUILD_ID) — این نگهبان فقط «اجرا» را زنده نگه می‌دارد.
# =============================================================================

ROOT="/home/z/my-project"
LOG="$ROOT/supervisor.log"
PRODLOG="$ROOT/prod.log"
HEAP="512"

log() { echo "[$(date '+%F %H:%M:%S')] [prod] $*" >> "$LOG"; }

LOCK=/tmp/rentalos-prod-supervisor.lock
if [ -f "$LOCK" ] && kill -0 "$(cat $LOCK)" 2>/dev/null; then
  log "another prod supervisor alive (pid $(cat $LOCK)) — exiting"
  exit 0
fi
echo $$ > "$LOCK"
log "=== prod supervisor v86 started (pid $$) ==="

next_pid() { pgrep -f "next-server" | head -1; }

next_rss_mb() {
  local pid; pid=$(next_pid)
  [ -n "$pid" ] || { echo 0; return; }
  awk '/VmRSS/ {print int($2/1024)}' "/proc/$pid/status" 2>/dev/null || echo 0
}

has_active_users() {
  ss -tn state established 2>/dev/null | grep -q ':3000' && return 0 || return 1
}

deps_ok() { [ -x "$ROOT/node_modules/.bin/next" ]; }

start_server() {
  cd "$ROOT" || return 1
  setsid nohup env NODE_OPTIONS="--max-old-space-size=$HEAP" \
    ./node_modules/.bin/next start -p 3000 >> "$PRODLOG" 2>&1 < /dev/null &
  log "launched next start (bg pid $!)"
}

reinstall_deps() {
  log "node_modules pruned by platform — reinstalling (bun)"
  cd "$ROOT" || return 1
  if bun install --frozen-lockfile >> "$LOG" 2>&1; then
    log "deps reinstalled ok"
  else
    log "deps reinstall FAILED — retry next cycle"
    return 1
  fi
}

LAST_MEM_CHECK=$(date +%s)

while true; do
  # ─── ۱) سلامت وابستگی‌ها ───
  if ! deps_ok; then
    reinstall_deps
  fi

  # ─── ۲) سلامت سرور ───
  pid=$(next_pid)
  if [ -z "$pid" ]; then
    if deps_ok; then
      log "next-server not found — starting production server"
      start_server
      sleep 8
    fi
  fi

  # ─── ۳) گارد حافظه (هر ۶۰s) ───
  now=$(date +%s)
  if [ $((now - LAST_MEM_CHECK)) -ge 60 ]; then
    LAST_MEM_CHECK=$now
    rss=$(next_rss_mb)
    pid=$(next_pid)
    if [ -n "$pid" ] && [ "$rss" -gt 1500 ] && ! has_active_users; then
      log "memory guard: RSS=${rss}MB > 1500 and idle — controlled restart"
      kill "$pid" 2>/dev/null
      sleep 3
    else
      log "memcheck ok: RSS=${rss}MB health=$(curl -s -o /dev/null -m 5 -w '%{http_code}' http://localhost:3000/ 2>/dev/null || echo 000)"
    fi
  fi

  sleep 20
done
