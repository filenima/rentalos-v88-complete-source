'use strict';

/* ═════════════════════════════════════════════════════════════════════════════
 *  Rental OS — Offline Desktop Shell (Electron main process, CommonJS)
 * ─────────────────────────────────────────────────────────────────────────────
 *  معماری — چرا هیچ پنجرهٔ CMD/PowerimmerShell باز نمی‌شود:
 *
 *    فایل server.js خروجی standalone خود Next.js، با require() «درون همان
 *    پروسهٔ» الکترون اجرا می‌شود (نه با child_process). یعنی:
 *      ✅ هیچ node.exe جدا و هیچ پنجرهٔ کنسولی وجود ندارد؛
 *      ✅ کرش سرور همان لحظه در main قابل تشخیص و نمایش است؛
 *      ✅ یک فایل اجرایی واحد (Rental OS.exe) همه‌چیز را همراه دارد.
 *
 *    RentalOS.exe (Electron main)
 *      ├─ require(resources/server/standalone/server.js)   ← سرور Next، درون‌پروسه‌ای
 *      │    listens on 127.0.0.1:4317 (fallback 4318..4327)
 *      │    DATABASE_URL → %APPDATA%/rentalos-offline/db/custom.db
 *      ├─ BrowserWindow (1600×900, RTL web app, preload bridge)
 *      ├─ Splash window (فارسی، بدون فلش سفید)
 *      └─ Tray (نمایش برنامه / خروج از برنامه) — مثل نرم‌افزارهای حسابداری
 * ═════════════════════════════════════════════════════════════════════════════ */

const path = require('path');
const fs = require('fs');
const http = require('http');
const net = require('net');
const {
  app,
  BrowserWindow,
  Tray,
  Menu,
  dialog,
  shell,
  clipboard,
  nativeImage,
} = require('electron');

/* ────────────────────────────── constants ───────────────────────────────── */

const APP_TITLE = 'Rental OS';
const BASE_PORT = 4317; // 4317 … 4327
const LAST_PORT = 4327;
const HOST = '127.0.0.1';
const SERVER_TIMEOUT_MS = 60 * 1000; // مهلت پاسخ‌دادن سرور
const POLL_INTERVAL_MS = 400;
const POLL_TIMEOUT_MS = 2500; // timeout هر poll
const LOG_MAX_BYTES = 2 * 1024 * 1024; // 2MB → چرخش لاگ
const BG_COLOR = '#04211e'; // پس‌زمینهٔ تیرهٔ برند — بدون فلش سفید

const IS_DEV = !app.isPackaged;

/* ──────────────────────────────── state ─────────────────────────────────── */

let splash = null;
let mainWindow = null;
let tray = null;
let isQuitting = false;
let serverPort = null;
let trayHintShown = false;
let crashDialogAt = 0;
let loadingErrorShown = false;

/* ─────────────────────────────── logging ────────────────────────────────── */

function userDataDir() {
  return app.getPath('userData'); // %APPDATA%\rentalos-offline
}

function logPath() {
  return path.join(userDataDir(), 'rentalos.log');
}

/** چرخش لاگ: اگر از ۲ مگابایت گذشت، فایل فعلی به rentalos.log.old منتقل می‌شود */
function rotateLogIfNeeded() {
  try {
    const file = logPath();
    if (fs.existsSync(file) && fs.statSync(file).size > LOG_MAX_BYTES) {
      const old = file + '.old';
      if (fs.existsSync(old)) fs.unlinkSync(old);
      fs.renameSync(file, old);
    }
  } catch {
    /* ignore */
  }
}

function log(level, message, extra) {
  const line =
    `[${new Date().toISOString()}] [${level}] ${message}` +
    (extra !== undefined
      ? ' ' + (() => { try { return JSON.stringify(extra); } catch { return String(extra); } })()
      : '') + '\n';
  try {
    fs.mkdirSync(userDataDir(), { recursive: true });
    fs.appendFileSync(logPath(), line, 'utf8');
  } catch {
    /* ignore */
  }
  if (IS_DEV || process.env.RENTALOS_VERBOSE === '1') {
    (level === 'error' ? console.error : console.log)(line.trim());
  }
}

/* ──────────────────────────── small utilities ───────────────────────────── */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** مسیر ویندوزی را به file: URL سازگار با Prisma تبدیل می‌کند (اسلش‌هایforward) */
function toPrismaFileUrl(absolutePath) {
  return 'file:' + absolutePath.replace(/\\/g, '/');
}

/* ─────────────────────────── path resolution ────────────────────────────── */

/**
 * ریشهٔ payload سرور:
 *  - بسته‌بندی‌شده:  <InstallDir>\resources\server
 *  - حالت توسعه:    offline-app/server (خروجی build-offline.sh)
 */
function serverRoot() {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, 'server');
  }
  return path.join(__dirname, '..', 'server');
}

function standaloneServerJs() {
  return path.join(serverRoot(), 'standalone', 'server.js');
}

function pristineDbPath() {
  return path.join(serverRoot(), 'db', 'pristine.db');
}

function userDbPath() {
  return path.join(userDataDir(), 'db', 'custom.db');
}

/* ──────────────────────────── HTML templates ────────────────────────────── */

/** لوگوی R — همان SVG که آیکون از آن ساخته می‌شود */
const R_MARK_SVG = `
  <path d="M176 132 L176 380" stroke="#ffffff" stroke-width="58" stroke-linecap="round"/>
  <path d="M176 160 L258 160 A76 76 0 0 1 258 312 L176 312" stroke="#ffffff" stroke-width="58" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
  <path d="M262 314 L344 382" stroke="#ffffff" stroke-width="58" stroke-linecap="round"/>
`;

function splashHtml(version) {
  return `<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<title>راه‌اندازی Rental OS</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  html,body{height:100%}
  body{
    background:radial-gradient(1200px 800px at 70% -10%,#0a3a34 0%,${BG_COLOR} 55%,#02100e 100%);
    color:#e6fffa;font-family:Vazirmatn,'Segoe UI',Tahoma,Arial,sans-serif;
    display:flex;flex-direction:column;align-items:center;justify-content:center;
    height:100vh;overflow:hidden;user-select:none;cursor:default;
  }
  .logo-wrap{position:relative;width:148px;height:148px;margin-bottom:34px}
  .ring{position:absolute;inset:10px;border:1.5px solid rgba(45,212,191,.28);border-radius:50%}
  .ring.two{inset:-6px;border-color:rgba(245,158,11,.16)}
  .orbit{position:absolute;inset:0;animation:spin 3.2s linear infinite}
  .orbit .dot{position:absolute;width:9px;height:9px;border-radius:50%;background:#f59e0b;top:-3px;left:50%;margin-left:-4.5px;box-shadow:0 0 12px #f59e0b}
  .orbit.two{animation-duration:5.1s;animation-direction:reverse}
  .orbit.two .dot{width:6px;height:6px;background:#2dd4bf;top:auto;bottom:-2px;margin-left:-3px;box-shadow:0 0 10px #2dd4bf}
  @keyframes spin{to{transform:rotate(360deg)}}
  .logo{position:absolute;inset:26px;border-radius:28px;
    background:linear-gradient(135deg,#14b8a6 0%,#0d9488 55%,#0f766e 100%);
    display:flex;align-items:center;justify-content:center;
    box-shadow:0 18px 50px rgba(13,148,136,.35),inset 0 1px 0 rgba(255,255,255,.25)}
  .logo svg{width:64px;height:64px;overflow:visible}
  h1{font-size:26px;font-weight:800;letter-spacing:.5px;margin-bottom:9px}
  h1 b{color:#2dd4bf}
  .status{font-size:13.5px;color:#99f6e4;opacity:.95;min-height:21px;text-align:center}
  .ellipsis::after{content:'';animation:dots 1.4s steps(4,end) infinite}
  @keyframes dots{0%{content:''}25%{content:'.'}50%{content:'..'}75%{content:'...'}}
  .progress-wrap{width:232px;height:5px;border-radius:99px;background:rgba(45,212,191,.14);margin-top:30px;overflow:hidden}
  .progress{height:100%;width:4%;border-radius:99px;background:linear-gradient(90deg,#0d9488,#2dd4bf,#f59e0b);transition:width .38s ease}
  .meta{position:absolute;bottom:26px;left:0;right:0;text-align:center}
  .ver{font-size:12px;color:#5eead4;opacity:.85;direction:ltr}
  .copy{font-size:11px;color:#2f6f66;margin-top:5px}
  .status.error{color:#fbbf24}
</style>
</head>
<body>
  <div class="logo-wrap">
    <div class="ring"></div><div class="ring two"></div>
    <div class="orbit"><div class="dot"></div></div>
    <div class="orbit two"><div class="dot"></div></div>
    <div class="logo"><svg viewBox="0 0 512 512" fill="none">${R_MARK_SVG}</svg></div>
  </div>
  <h1>Rental <b>OS</b></h1>
  <div class="status ellipsis" id="status">در حال راه‌اندازی Rental OS</div>
  <div class="progress-wrap"><div class="progress" id="progress"></div></div>
  <div class="meta">
    <div class="ver">Version ${version}</div>
    <div class="copy">© ۱۴۰۴ Rental OS — سامانهٔ مدیریت اجارهٔ تجهیزات</div>
  </div>
<script>
  window.updateProgress = function (pct, text) {
    var bar = document.getElementById('progress');
    if (bar) bar.style.width = Math.max(4, Math.min(100, pct)) + '%';
    var st = document.getElementById('status');
    if (st && text) st.textContent = text;
  };
  window.bootError = function (msg) {
    var st = document.getElementById('status');
    if (st) { st.textContent = msg; st.classList.remove('ellipsis'); st.classList.add('error'); }
  };
</script>
</body>
</html>`;
}

/** صفحهٔ خطای داخلی (فارسی) با دکمهٔ تلاش مجدد + تلاش خودکار تا ۱۰ ثانیه */
function errorPageHtml(targetUrl, code, description) {
  const safeUrl = String(targetUrl || '').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return `<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<title>خطا — Rental OS</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{
    min-height:100vh;display:flex;align-items:center;justify-content:center;
    background:radial-gradient(1100px 700px at 75% -10%,#0a3a34 0%,${BG_COLOR} 55%,#02100e 100%);
    color:#e6fffa;font-family:Vazirmatn,'Segoe UI',Tahoma,Arial,sans-serif;
  }
  .card{max-width:520px;text-align:center;padding:40px 36px;border-radius:22px;
    background:rgba(4,42,38,.55);border:1px solid rgba(45,212,191,.18);
    box-shadow:0 30px 80px rgba(0,0,0,.45)}
  .icon{width:76px;height:76px;margin:0 auto 22px;border-radius:50%;
    background:rgba(245,158,11,.12);border:1.5px solid rgba(245,158,11,.35);
    display:flex;align-items:center;justify-content:center;font-size:34px}
  h1{font-size:20px;font-weight:800;margin-bottom:10px}
  p{font-size:14px;line-height:2;color:#99f6e4}
  .btn{display:inline-block;margin-top:26px;padding:12px 38px;border:0;border-radius:12px;cursor:pointer;
    font-family:inherit;font-size:15px;font-weight:700;color:#04211e;
    background:linear-gradient(135deg,#2dd4bf,#0d9488 60%,#0f766e);
    box-shadow:0 12px 30px rgba(13,148,136,.35)}
  .btn:hover{filter:brightness(1.08)}
  .btn:active{transform:translateY(1px)}
  .tech{margin-top:22px;font-size:11.5px;color:#2f6f66;direction:ltr;word-break:break-all}
  .count{color:#f59e0b;font-size:12.5px;margin-top:14px}
</style>
</head>
<body>
  <div class="card">
    <div class="icon">⚠️</div>
    <h1>اتصال به برنامه برقرار نشد</h1>
    <p>سرور داخلی Rental OS پاسخ نداد.<br>این مشکل معمولاً موقتی است — لطفاً دوباره تلاش کنید.<br>اگر تکرار شد، برنامه را از منوی استارت مجدداً اجرا کنید.</p>
    <button class="btn" id="retry">تلاش دوباره</button>
    <div class="count" id="count"></div>
    <div class="tech">Target: ${safeUrl}${code ? ` — Error ${code}` : ''}${description ? `<br>${String(description).replace(/</g, '&lt;')}` : ''}</div>
  </div>
<script>
  var target = ${JSON.stringify(String(targetUrl || ''))};
  var remain = 10;
  var el = document.getElementById('count');
  var timer = setInterval(function () {
    remain--;
    if (remain <= 0) { clearInterval(timer); if (el) el.textContent = 'در حال تلاش دوباره…'; location.replace(target); return; }
    if (el) el.textContent = 'تلاش دوبارهٔ خودکار تا ' + remain + ' ثانیه دیگر…';
  }, 1000);
  document.getElementById('retry').addEventListener('click', function () { clearInterval(timer); location.replace(target); });
</script>
</body>
</html>`;
}

function dataUrl(html) {
  return 'data:text/html;charset=utf-8,' + encodeURIComponent(html);
}

/* ─────────────────────────── fatal error dialogs ────────────────────────── */

function showFatalError({ title, message, detail }) {
  log('error', 'FATAL: ' + message, { title, detail: String(detail || '').slice(0, 2000) });
  try {
    const choice = dialog.showMessageBoxSync({
      type: 'error',
      buttons: ['تلاش مجدد', 'خروج'],
      defaultId: 0,
      cancelId: 1,
      noLink: true,
      title: String(title || APP_TITLE),
      message: String(message || 'خطای نامشخص'),
      detail: String(detail || ''),
    });
    if (choice === 0) {
      app.relaunch();
      app.exit(0);
      return;
    }
  } catch {
    /* اگر دیالوگ هم نشد، لاگ نوشته شده است */
  }
  app.exit(1);
}

/* ─────────────────────── port management (4317…4327) ────────────────────── */

function checkPortFree(port) {
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.once('error', () => resolve(false));
    srv.once('listening', () => srv.close(() => resolve(true)));
    srv.listen(port, HOST);
  });
}

async function pickPort() {
  for (let p = BASE_PORT; p <= LAST_PORT; p++) {
    if (await checkPortFree(p)) return p; // eslint-disable-line no-await-in-loop
  }
  return null;
}

/* ───────────────────── first-run database bootstrap ─────────────────────── */

/**
 * دیتابیس کاربر در %APPDATA% نگه داشته می‌شود تا نصب مجدد (بروزرسانی)
 * داده‌ها را پاک نکند. فقط در اولین اجرا از نسخهٔ «پرستین» کپی می‌شود.
 */
function ensureDatabase() {
  const dataDir = path.join(userDataDir(), 'db');
  fs.mkdirSync(dataDir, { recursive: true });
  const dbFile = userDbPath();
  if (!fs.existsSync(dbFile) || fs.statSync(dbFile).size === 0) {
    const pristine = pristineDbPath();
    if (!fs.existsSync(pristine)) {
      throw new Error(`فایل دیتابیس اولیه یافت نشد:\n${pristine}`);
    }
    fs.copyFileSync(pristine, dbFile);
    log('info', 'first run: pristine database copied', { from: pristine, to: dbFile });
  }
  return dbFile;
}

/* ────────────────────── in-process Next.js server ───────────────────────── */

function startInProcessServer(port, dbFile) {
  const standaloneDir = path.dirname(standaloneServerJs());

  if (!fs.existsSync(standaloneServerJs())) {
    throw new Error(
      `سرور داخلی در بستهٔ برنامه یافت نشد:\n${standaloneServerJs()}\n\n` +
      (app.isPackaged
        ? 'نصب ناقص است — لطفاً برنامه را مجدداً نصب کنید.'
        : 'ابتدا build-offline.sh را اجرا کنید تا offline-app/server ساخته شود.')
    );
  }

  // ─── env — قبل از require تنظیم می‌شود چون server.js همان لحظه می‌خواند ───
  process.env.PORT = String(port);
  process.env.HOSTNAME = HOST; // فقط لوکال‌هاست — از بیرون قابل دسترسی نیست
  process.env.NODE_ENV = 'production';
  process.env.DATABASE_URL = toPrismaFileUrl(dbFile);
  process.env.NEXT_TELEMETRY_DISABLED = '1';

  process.chdir(standaloneDir); // server.js خودش هم chdir می‌کند — برای اطمینان

  log('info', 'starting in-process server', {
    port,
    standaloneDir,
    database: process.env.DATABASE_URL,
  });

  try {
    // ═══ این require همان server.js خروجی standalone خود Next.js است ═══
    // هیچ child_process و هیچ پنجرهٔ کنسولی در کار نیست.
    require(standaloneServerJs());
  } catch (err) {
    log('error', 'server require failed', {
      message: err && err.message,
      stack: err && err.stack ? String(err.stack).slice(0, 4000) : undefined,
    });
    throw err;
  }
}

/* ─────────────────────── health polling (400ms) ─────────────────────────── */

function pingServer(port) {
  return new Promise((resolve) => {
    const req = http.get(
      { host: HOST, port, path: '/api/health', timeout: POLL_TIMEOUT_MS },
      (res) => {
        res.resume(); // بدنهٔ پاسخ را دور بریز
        resolve(res.statusCode || 0);
      }
    );
    req.on('timeout', () => {
      req.destroy();
      resolve(0);
    });
    req.on('error', () => resolve(0));
  });
}

/**
 * تا ۶۰ ثانیه هر ۴۰۰ms یک بار /api/health را می‌سنجد.
 * 200 = سالم؛ 503 = سرور بالا است ولی دیتابیس مشکل دارد (پنجره باز می‌شود تا
 * خود اپ خطایش را نشان دهد). پیشرفت روی splash می‌آید.
 */
async function waitForServer(port, onTick) {
  const startedAt = Date.now();
  // eslint-disable-next-line no-constant-condition
  while (true) {
    if (isQuitting) return false;
    const elapsed = Date.now() - startedAt;
    if (elapsed > SERVER_TIMEOUT_MS) return false;

    const statusCode = await pingServer(port); // eslint-disable-line no-await-in-loop
    if (statusCode === 200 || statusCode === 503) {
      log('info', 'server responded', { statusCode, elapsedMs: elapsed });
      return true;
    }
    if (onTick) {
      const pct = Math.min(95, 15 + (elapsed / SERVER_TIMEOUT_MS) * 80);
      onTick(pct, statusCode === 0 ? 'راه‌اندازی سرور داخلی…' : 'اتصال به برنامه…');
    }
    await sleep(POLL_INTERVAL_MS); // eslint-disable-line no-await-in-loop
  }
}

/* ─────────────────────────── splash progress ────────────────────────────── */

function splashProgress(pct, text) {
  if (!splash || splash.isDestroyed()) return;
  try {
    splash.webContents
      .executeJavaScript(
        `window.updateProgress(${Math.round(pct)}, ${JSON.stringify(text || '')})`,
        true
      )
      .catch(() => {});
  } catch {
    /* ignore */
  }
}

function splashError(message) {
  if (!splash || splash.isDestroyed()) return;
  try {
    splash.webContents
      .executeJavaScript(`window.bootError(${JSON.stringify(String(message))})`, true)
      .catch(() => {});
  } catch {
    /* ignore */
  }
}

/* ───────────────────────────── windows / tray ───────────────────────────── */

function createSplash(version) {
  splash = new BrowserWindow({
    width: 420,
    height: 520,
    center: true,
    frame: false,
    resizable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    backgroundColor: BG_COLOR,
    show: true, // بلافاصله — بدون فلش سفید (backgroundColor تیره)
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  splash.setMenuBarVisibility(false);
  splash.loadURL(dataUrl(splashHtml(version))).catch((err) => {
    log('warn', 'splash load failed', { message: err && err.message });
  });
  splash.on('closed', () => {
    splash = null;
  });
}

function mainWindowIcon() {
  const iconPath = path.join(__dirname, 'assets', 'icon.png');
  return fs.existsSync(iconPath) ? iconPath : undefined;
}

function createMainWindow(port) {
  const { screen } = require('electron');
  const work = screen.getPrimaryDisplay().workAreaSize;
  const width = Math.min(1600, Math.max(work.width - 40, 1200));
  const height = Math.min(900, Math.max(work.height - 40, 700));

  mainWindow = new BrowserWindow({
    width,
    height,
    minWidth: 1200,
    minHeight: 700,
    center: true,
    show: false, // تا ready-to-show — بعد از نابودی splash نمایش داده می‌شود
    title: APP_TITLE,
    backgroundColor: BG_COLOR,
    autoHideMenuBar: true,
    icon: mainWindowIcon(),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: false,
      preload: path.join(__dirname, 'preload.js'),
    },
  });

  const base = `http://${HOST}:${port}`;
  const target = `${base}/?desktop=1`;
  loadingErrorShown = false;

  mainWindow.loadURL(target).catch((err) => {
    log('error', 'main window loadURL failed', { message: err && err.message });
  });

  mainWindow.once('ready-to-show', () => {
    if (isQuitting) return;
    try {
      if (splash && !splash.isDestroyed()) splash.destroy();
    } catch {
      /* ignore */
    }
    mainWindow.maximize();
    mainWindow.show();
    mainWindow.focus();
    log('info', 'main window shown', { url: target });
  });

  // خطای بارگذاری صفحهٔ اصلی (سرور موقتاً ناپدید شد و…)
  mainWindow.webContents.on(
    'did-fail-load',
    (event, errorCode, errorDescription, validatedURL, isMainFrame) => {
      if (isQuitting || !isMainFrame || loadingErrorShown) return;
      if (validatedURL && !validatedURL.startsWith(base)) return; // فریم/آدرس خارجی
      loadingErrorShown = true;
      log('warn', 'did-fail-load — showing error page', { errorCode, errorDescription });
      mainWindow.webContents
        .loadURL(dataUrl(errorPageHtml(target, errorCode, errorDescription)))
        .then(() => {
          loadingErrorShown = false; // دکمهٔ retry دوباره فعال باشد
        })
        .catch(() => {});
    }
  );

  // کرش پروسهٔ رندر → یک‌بار reload، دفعهٔ بعد صفحهٔ خطا
  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    if (isQuitting) return;
    log('error', 'renderer gone', { reason: details && details.reason });
    if (!mainWindow.isDestroyed()) {
      if (details && details.reason === 'clean-exit') return;
      mainWindow.webContents.reload().catch(() => {});
    }
  });

  // لینک‌های خارجی (target=_blank) در مرورگر پیش‌فرض ویندوز باز شوند
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) {
      shell.openExternal(url).catch(() => {});
    }
    return { action: 'deny' };
  });

  // ناوبری به بیرون از سرور داخلی ممنوع
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith(base)) {
      event.preventDefault();
      if (/^https?:\/\//i.test(url)) shell.openExternal(url).catch(() => {});
    }
  });

  // بستن پنجره → ماندن در system tray (مثل نرم‌افزارهای حسابداری)
  mainWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      mainWindow.hide();
      showTrayHintOnce();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function focusMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function showTrayHintOnce() {
  if (trayHintShown || !tray) return;
  trayHintShown = true;
  try {
    tray.displayBalloon({
      iconType: 'info',
      title: APP_TITLE,
      content: 'برنامه بسته نشد — Rental OS در پس‌زمینه فعال است و از آیکون کنار ساعت در دسترس است.',
    });
  } catch {
    /* ignore */
  }
}

function trayIconImage() {
  const iconPath = path.join(__dirname, 'assets', 'tray.png');
  if (!fs.existsSync(iconPath)) return undefined;
  const img = nativeImage.createFromPath(iconPath);
  return img.isEmpty() ? undefined : img;
}

function createTray() {
  const icon = trayIconImage();
  if (!icon) {
    log('warn', 'tray icon missing — tray disabled', { path: path.join(__dirname, 'assets', 'tray.png') });
    return;
  }
  tray = new Tray(icon);
  tray.setToolTip(APP_TITLE);
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'نمایش برنامه', click: () => focusMainWindow() },
      { type: 'separator' },
      {
        label: 'خروج از برنامه',
        click: () => {
          app.quit();
        },
      },
    ])
  );
  tray.on('click', () => focusMainWindow());
}

/* ─────────────────────────────── app menu ───────────────────────────────── */

function buildAppMenu(port) {
  const devTools = process.env.RENTALOS_DEVTOOLS === '1';
  const template = [
    {
      label: 'فایل',
      submenu: [
        {
          label: 'خروج',
          accelerator: 'CmdOrCtrl+Q',
          click: () => app.quit(),
        },
      ],
    },
    {
      label: 'نمایش',
      submenu: [
        {
          label: 'بازنگری',
          accelerator: 'CmdOrCtrl+R',
          click: () => {
            if (mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.webContents.reload().catch(() => {});
            }
          },
        },
        ...(devTools
          ? [
              {
                label: 'ابزار توسعه‌دهنده',
                accelerator: 'F12',
                click: () => {
                  if (mainWindow && !mainWindow.isDestroyed()) {
                    mainWindow.webContents.toggleDevTools();
                  }
                },
              },
            ]
          : []),
      ],
    },
    {
      label: 'کمک',
      submenu: [
        {
          label: 'درباره Rental OS',
          click: () => {
            const detail = [
              `نسخهٔ برنامه: ${app.getVersion()}`,
              `الکترون: ${process.versions.electron}`,
              `نود: ${process.versions.node}`,
              `سرور محلی: http://${HOST}:${port}`,
              `محل داده‌ها: ${userDataDir()}`,
            ].join('\n');
            const choice = dialog.showMessageBoxSync({
              type: 'info',
              buttons: ['کپی مسیر لاگ', 'بستن'],
              defaultId: 1,
              cancelId: 1,
              noLink: true,
              title: 'درباره Rental OS',
              message: 'Rental OS — نسخهٔ آفلاین دسکتاپ',
              detail,
            });
            if (choice === 0) {
              clipboard.writeText(logPath());
              dialog.showMessageBoxSync({
                type: 'info',
                buttons: ['بستن'],
                noLink: true,
                message: 'مسیر لاگ کپی شد',
                detail: logPath(),
              });
            }
          },
        },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

/* ──────────────────────────── boot sequence ─────────────────────────────── */

async function boot() {
  const version = app.getVersion();
  rotateLogIfNeeded();
  log('info', '═══ Rental OS desktop starting ═══', {
    version,
    electron: process.versions.electron,
    node: process.versions.node,
    chrome: process.versions.chrome,
    platform: process.platform,
    packaged: app.isPackaged,
    userData: userDataDir(),
  });

  // ۱) splash — بلافاصله، قبل از هر کار سنگین
  createSplash(version);
  splashProgress(6, 'در حال آماده‌سازی پایگاه داده…');

  // ۲) دیتابیس اولین‌بار (کپی پرستین به userData)
  let dbFile;
  try {
    dbFile = ensureDatabase();
  } catch (err) {
    splashError('خطا در آماده‌سازی پایگاه داده');
    showFatalError({
      title: 'خطای پایگاه داده',
      message: 'خطا در راه‌اندازی پایگاه دادهٔ داخلی',
      detail: (err && err.message) || String(err),
    });
    return;
  }

  // ۳) انتخاب پورت آزاد (4317..4327 — اگر نصب دیگری در حال اجراست)
  splashProgress(10, 'بررسی شبکهٔ محلی…');
  const port = await pickPort();
  if (!port) {
    splashError('هیچ پورت محلی آزاد نیست (۴۳۱۷ تا ۴۳۲۷)');
    showFatalError({
      title: 'خطای شبکه',
      message: 'پورت‌های ۴۳۱۷ تا ۴۳۲۷ اشغال هستند.',
      detail:
        'احتمالاً چند نمونهٔ برنامه یا برنامهٔ دیگری این پورت‌ها را گرفته است.\n' +
        'لطفاً برنامه‌های اضافی را ببندید و دوباره تلاش کنید.',
    });
    return;
  }
  serverPort = port;

  // ۴) اجرای سرور Next.js — درون‌پروسه‌ای، بدون هیچ کنسولی
  splashProgress(15, 'راه‌اندازی سرور داخلی…');
  try {
    startInProcessServer(port, dbFile);
  } catch (err) {
    splashError('خطا در راه‌اندازی سرور داخلی');
    showFatalError({
      title: 'خطای سرور داخلی',
      message: 'خطا در راه‌اندازی سرور داخلی Rental OS',
      detail: (err && err.stack) || (err && err.message) || String(err),
    });
    return;
  }

  // ۵) انتظار برای سلامت سرور (هر ۴۰۰ms، حداکثر ۶۰ ثانیه)
  splashProgress(20, 'اتصال به برنامه…');
  const healthy = await waitForServer(port, (pct, text) => splashProgress(pct, text));
  if (isQuitting) return;
  if (!healthy) {
    splashError('سرور داخلی در مهلت ۶۰ ثانیه پاسخ نداد');
    showFatalError({
      title: 'خطای سرور داخلی',
      message: 'سرور داخلی در مهلت ۶۰ ثانیه پاسخ نداد.',
      detail:
        'لاگ کامل در این مسیر است:\n' + logPath() + '\n\n' +
        'پورت: ' + port + '\n' +
        'راه‌حل‌ها: برنامه را یک بار دیگر اجرا کنید؛ اگر تکرار شد لاگ را برای پشتیبانی بفرستید.',
    });
    return;
  }

  splashProgress(100, 'آماده شد');

  // ۶) پنجرهٔ اصلی + tray + منو
  createMainWindow(port);
  createTray();
  buildAppMenu(port);

  log('info', 'boot complete', { port });
}

/* ───────────────────────── app lifecycle wiring ─────────────────────────── */

function main() {
  // سازگاری با ماشین‌های قدیمی/درایور گرافیک خراب (صفحهٔ سیاه کلاسیک الکترون)
  app.disableHardwareAcceleration();

  // هویت ویندوز برای نوتیفیکیشن‌ها/آیکون صحیح
  app.setAppUserModelId(app.isPackaged ? 'ir.rentalos.desktop' : process.execPath);

  // نسخهٔ برنامه در دسترس preload (برای window.rentalos.version)
  process.env.RENTALOS_APP_VERSION = app.getVersion();

  // خطاهای مدیریت‌نشده — لاگ + دیالوگ (با سقف ۳۰ ثانیه ضد اسپم)
  process.on('uncaughtException', (err) => {
    log('error', 'uncaughtException', {
      message: err && err.message,
      stack: err && err.stack ? String(err.stack).slice(0, 4000) : undefined,
    });
    const now = Date.now();
    if (now - crashDialogAt < 30000 || isQuitting) return;
    crashDialogAt = now;
    try {
      const choice = dialog.showMessageBoxSync({
        type: 'error',
        buttons: ['ادامه', 'خروج'],
        defaultId: 0,
        cancelId: 1,
        noLink: true,
        title: 'خطای غیرمنتظره',
        message: 'یک خطای غیرمنتظره در Rental OS رخ داد.',
        detail: ((err && err.message) || String(err)) + '\n\nلاگ: ' + logPath(),
      });
      if (choice === 1) app.exit(1);
    } catch {
      /* ignore */
    }
  });

  process.on('unhandledRejection', (reason) => {
    log('error', 'unhandledRejection', {
      message: reason instanceof Error ? reason.message : String(reason),
      stack: reason instanceof Error && reason.stack ? String(reason.stack).slice(0, 4000) : undefined,
    });
  });

  // اجرای دوم → روی نمونهٔ در حال اجرا فوکوس می‌کند
  app.on('second-instance', () => {
    log('info', 'second instance — focusing existing window');
    focusMainWindow();
  });

  app.on('window-all-closed', () => {
    // برنامه در tray می‌ماند؛ خروج فقط از منوی tray یا «فایل › خروج»
  });

  app.on('before-quit', () => {
    if (isQuitting) return;
    isQuitting = true;
    log('info', 'quitting — cleaning up');
    try {
      if (tray && !tray.isDestroyed()) tray.destroy();
    } catch {
      /* ignore */
    }
    try {
      if (splash && !splash.isDestroyed()) splash.destroy();
    } catch {
      /* ignore */
    }
    // شبکهٔ اطمینان: اگر سوکت‌های سرور پروسه را نگه داشتند، بعد از ۳.۵ ثانیه خروج اجباری
    setTimeout(() => {
      log('warn', 'forced exit (lingering handles)');
      app.exit(0);
    }, 3500).unref();
  });

  app.whenReady().then(boot).catch((err) => {
    showFatalError({
      title: 'خطای راه‌اندازی',
      message: 'خطا در راه‌اندازی Rental OS',
      detail: (err && err.stack) || String(err),
    });
  });
}

/* ─── قفل تک‌نمونه‌ای: نمونهٔ دوم فقط فوکوس می‌کند و بلافاصله خارج می‌شود ─── */
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  main();
}
