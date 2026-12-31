# ═════════════════════════════════════════════════════════════════════════════
#  Rental OS — Offline Desktop Build (setup.exe) — Windows PowerShell edition
#  معادل build-offline.sh برای ساخت «روی ویندوز» (برای توسعه‌دهنده، نه کاربر)
# ─────────────────────────────────────────────────────────────────────────────
#  اجرا از ریشهٔ ریپو در PowerShell:
#
#      powershell -ExecutionPolicy Bypass -File offline-app\scripts\build-offline.ps1
#      powershell ... -File offline-app\scripts\build-offline.ps1 -Yes     # بدون سؤال
#
#  خروجی:  offline-app\dist\RentalOS-Setup-5.0.0.exe
# ═════════════════════════════════════════════════════════════════════════════
#requires -Version 5.1
[CmdletBinding()]
param(
    [switch]$Yes
)

$ErrorActionPreference = 'Stop'
$Root     = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$Offline  = Join-Path $Root 'offline-app'
$Server   = Join-Path $Offline 'server'
$Standalone = Join-Path $Server 'standalone'
$NextBin  = Join-Path $Root 'node_modules\.bin\next.cmd'
$VcrUrl   = 'https://aka.ms/vs/17/release/vc_redist.x64.exe'

function Write-Step { param($En, $Fa) Write-Host ''; Write-Host ([char]0x25B6) $En -ForegroundColor Cyan; if ($Fa) { Write-Host ([char]0x25B6) $Fa -ForegroundColor Cyan } }
function Write-Ok   { param($En, $Fa) Write-Host ([char]0x2714) $En -ForegroundColor Green; if ($Fa) { Write-Host ([char]0x2714) $Fa -ForegroundColor Green } }
function Write-Warn2 { param($En, $Fa) Write-Host ([char]0x26A0) $En -ForegroundColor Yellow; if ($Fa) { Write-Host ([char]0x26A0) $Fa -ForegroundColor Yellow } }
function Die { param($Msg) Write-Host ''; Write-Host ([char]0x2716) "ERROR / $Msg" -ForegroundColor Red; Write-Host ''; exit 1 }

# ═════════════════════════════ 0) preflight ═════════════════════════════════
Write-Step "Rental OS offline build — preflight" "پیش‌بررسی"

if (-not (Test-Path (Join-Path $Root 'package.json'))) { Die "run from the repo that contains the main package.json (got: $Root)" }
if (-not (Test-Path $NextBin)) { Die "next.cmd not found at $NextBin — run 'npm install' in the repo root first" }
if (-not (Test-Path (Join-Path $Root 'db\custom.db'))) { Die "db\custom.db not found — the pristine database template is required" }
if (-not (Test-Path (Join-Path $Root 'prisma\schema.prisma'))) { Die "prisma\schema.prisma not found" }
try { $nodeVer = (& node --version) } catch { Die "node not found — install Node.js 20+ first" }
$nodeMajor = [int]($nodeVer -replace '[^0-9].*$', '')
if ($nodeMajor -lt 20) { Die "Node.js >= 20 required (found $nodeVer)" }
Write-Ok "prerequisites OK — Node $nodeVer" "پیش‌نیازها آماده است"

# اگر سرور dev روی ۳۰۰۰ روشن است هشدار بده
$devRunning = $false
try {
    $tcp = New-Object System.Net.Sockets.TcpClient
    $tcp.Connect('127.0.0.1', 3000)
    $devRunning = $true
    $tcp.Close()
} catch { }
if ($devRunning -and -not $Yes) {
    Write-Warn2 "Dev server detected on :3000 — 'next build' shares the .next folder." "سرور dev روی پورت 3000 روشن است."
    $reply = Read-Host "Continue anyway? / ادامه بدهم؟ [y/N]"
    if ($reply -notmatch '^[Yy]$') { Die "Aborted — stop the dev server and re-run." }
}

# ═══════════════════════ 1) ensure output:'standalone' ══════════════════════
$nextConfig = Get-ChildItem -Path $Root -File -Include 'next.config.ts','next.config.mjs','next.config.js' -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $nextConfig) {
    $nextConfig = Get-ChildItem -Path $Root -Filter 'next.config.*' | Where-Object { $_.Name -match '^next\.config\.(ts|mjs|js)$' } | Select-Object -First 1
}
if (-not $nextConfig) { Die "next.config.* not found in $Root" }

$modifiedConfig = $false
if (Select-String -Path $nextConfig.FullName -Pattern "output:\s*['`"]standalone['`"]" -Quiet) {
    Write-Ok "next.config has output:'standalone' — no change needed"
} else {
    Write-Warn2 "$($nextConfig.Name) lacks output:'standalone' — adding it TEMPORARILY (auto-reverted)" "موقتاً اضافه می‌شود و بعد برگردانده می‌شود"
    Copy-Item $nextConfig.FullName "$($nextConfig.FullName).rentalos-bak" -Force
    $insert = @'
const fs = require('fs');
const p = process.argv[1];
let s = fs.readFileSync(p, 'utf8');
if (!/output:\s*["']standalone["']/.test(s)) {
  const re1 = /(const\s+\w*[Nn]ext[Cc]onfig[^=]*=\s*\{)/;
  const re2 = /(export\s+default\s*\{)/;
  if (re1.test(s))      s = s.replace(re1, '$1\n  output: "standalone", // rentalos-offline build: temporary');
  else if (re2.test(s)) s = s.replace(re2, '$1\n  output: "standalone",');
  else { console.error('could not locate config object'); process.exit(1); }
  fs.writeFileSync(p, s);
  console.log('standalone added');
}
'@
    $tmpJs = Join-Path $env:TEMP "rentalos-nextconfig-$PID.js"
    Set-Content -Path $tmpJs -Value $insert -Encoding UTF8
    & node $tmpJs $nextConfig.FullName
    if ($LASTEXITCODE -ne 0) { Die "failed to add output:'standalone' to $($nextConfig.Name)" }
    Remove-Item $tmpJs -Force -ErrorAction SilentlyContinue
    $modifiedConfig = $true
}
try {
    # ═════════════════════════════ 2) next build ═════════════════════════════
    Write-Step "Building the Next.js production bundle (standalone)" "ساخت نسخهٔ production وب‌اپ — چند دقیقه صبر کنید…"
    Push-Location $Root
    $env:NODE_ENV = 'production'
    $env:NODE_OPTIONS = '--max-old-space-size=3072'
    $env:NEXT_TELEMETRY_DISABLED = '1'
    & $NextBin build
    $code = $LASTEXITCODE
    Pop-Location
    if ($code -ne 0) { Die "next build failed — fix the build errors above and re-run" }
    if (-not (Test-Path (Join-Path $Root '.next\standalone\server.js'))) { Die ".next\standalone\server.js missing — standalone output was not produced" }
    Write-Ok "Next.js standalone build is ready" "بیلد وب‌اپ آماده شد"

    # ═════════════════════════════ 3) stage server ═══════════════════════════
    Write-Step "Staging the server payload" "آماده‌سازی payload سرور"
    if (Test-Path $Server) { Remove-Item -Recurse -Force $Server }
    New-Item -ItemType Directory -Force -Path (Join-Path $Standalone '.next') | Out-Null

    Copy-Item -Recurse -Force (Join-Path $Root '.next\standalone\*') $Standalone
    Copy-Item -Recurse -Force (Join-Path $Root '.next\static') (Join-Path $Standalone '.next\static')
    if (Test-Path (Join-Path $Root 'public')) {
        Copy-Item -Recurse -Force (Join-Path $Root 'public') $Standalone
        Write-Ok "public/ copied (incl. uploads referenced by the DB)"
    }

    # بهداشت env — پوستهٔ الکترون هنگام اجرا DATABASE_URL را ست می‌کند
    $envNote = @'
# Rental OS offline — runtime environment is injected by the Electron shell.
# DATABASE_URL is set at runtime (per-user database in %APPDATA%/rentalos-offline).
# This file intentionally contains no absolute paths.
'@
    Set-Content -Path (Join-Path $Standalone '.env') -Value $envNote -Encoding UTF8
    Write-Ok "Server payload staged" "payload سرور کپی شد"

    # ══════════════════════ 4) pristine database + schema ════════════════════
    Write-Step "Preparing the pristine database template" "تهیهٔ دیتابیس اولیه"
    New-Item -ItemType Directory -Force -Path (Join-Path $Server 'db') | Out-Null

    $dbUrl = 'file:' + (($Root -replace '\\', '/') + '/db/custom.db')
    $checkpoint = 'const { PrismaClient } = require("@prisma/client");' +
                  'const db = new PrismaClient();' +
                  'db.$queryRawUnsafe("PRAGMA wal_checkpoint(TRUNCATE)")' +
                  '.then(() => { console.log("wal checkpointed"); return db.$disconnect(); })' +
                  '.catch((e) => { console.error("checkpoint failed:", e.message); process.exit(1); });'
    Push-Location $Root
    $env:DATABASE_URL = $dbUrl
    & node -e $checkpoint
    $cpCode = $LASTEXITCODE
    Pop-Location
    if ($cpCode -eq 0) { Write-Ok "SQLite WAL checkpointed (clean snapshot)" } else { Write-Warn2 "WAL checkpoint skipped — copying sidecar files too" }

    Copy-Item (Join-Path $Root 'db\custom.db') (Join-Path $Server 'db\pristine.db') -Force
    foreach ($side in @('-wal', '-shm')) {
        $src = Join-Path $Root "db\custom.db$side"
        if (Test-Path $src) { Copy-Item $src (Join-Path $Server "db\pristine.db$side") -Force }
    }
    Copy-Item (Join-Path $Root 'prisma\schema.prisma') (Join-Path $Server 'db\schema.prisma') -Force
    Write-Ok "Pristine database ready: $Server\db\pristine.db" "دیتابیس اولیه آماده شد"

    # ══════════════ 5) sharp binary for Windows (best-effort) ════════════════
    $sharpPkg = Join-Path $Standalone 'node_modules\sharp\package.json'
    if (Test-Path $sharpPkg) {
        $sharpVer = (Get-Content $sharpPkg -Raw | ConvertFrom-Json).version
        Write-Step "Adding @img/sharp-win32-x64@$sharpVer (Windows image optimization)" "افزودن باینری sharp ویندوزی"
        $tmpd = Join-Path $env:TEMP "rentalos-sharp-$PID"
        New-Item -ItemType Directory -Force -Path $tmpd | Out-Null
        Push-Location $tmpd
        & npm init -y 2>&1 | Out-Null
        & npm install --no-audit --no-fund --silent "@img/sharp-win32-x64@$sharpVer" 2>&1 | Out-Null
        $sharpCode = $LASTEXITCODE
        Pop-Location
        if ($sharpCode -eq 0 -and (Test-Path (Join-Path $tmpd 'node_modules\@img\sharp-win32-x64'))) {
            New-Item -ItemType Directory -Force -Path (Join-Path $Standalone 'node_modules\@img') | Out-Null
            Copy-Item -Recurse -Force (Join-Path $tmpd 'node_modules\@img\sharp-win32-x64') (Join-Path $Standalone 'node_modules\@img\')
            Write-Ok "Windows sharp binary staged"
        } else {
            Write-Warn2 "Could not stage @img/sharp-win32-x64 — app still works; next/image may fail to optimize." "sharp ویندوزی اضافه نشد — اپ کار می‌کند"
        }
        Remove-Item -Recurse -Force $tmpd -ErrorAction SilentlyContinue
    } else {
        Write-Warn2 "sharp not present in standalone output — skipping win32 sharp step"
    }

    # ═══════════════════════ 6) VC++ redistributable ═════════════════════════
    $vcr = Join-Path $Offline 'build\vc_redist.x64.exe'
    if (-not (Test-Path $vcr) -or ((Get-Item $vcr).Length -lt 1000000)) {
        Write-Step "Downloading VC++ Redistributable x64 (bundled into the installer)" "دانلود Visual C++ Redistributable"
        try {
            [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
            Invoke-WebRequest -UseBasicParsing -Uri $VcrUrl -OutFile $vcr
        } catch {
            Die "Download failed — manually download $VcrUrl and place it at offline-app\build\vc_redist.x64.exe, then re-run"
        }
    }
    Write-Ok "VC++ Redistributable ready" "VC++ Redistributable آماده است"

    # ═════════════════════════════ 7) icons ══════════════════════════════════
    if (-not ((Test-Path (Join-Path $Offline 'build\icon.ico')) -and (Test-Path (Join-Path $Offline 'src\assets\tray.png')))) {
        Write-Step "Generating app icons"
        Push-Location $Offline
        & node scripts\make-icon.mjs
        if ($LASTEXITCODE -ne 0) { Pop-Location; Die "icon generation failed" }
        Pop-Location
    }
    Write-Ok "Icons ready"

    # ═══════════════════ 8) electron-builder → setup.exe ═════════════════════
    Write-Step "Installing electron + electron-builder (first run downloads ~150MB)" "نصب ابزار بسته‌بندی — دفعهٔ اول سنگین است"
    Push-Location $Offline
    & npm install --no-audit --no-fund
    $npmCode = $LASTEXITCODE
    if ($npmCode -ne 0) {
        Pop-Location
        Write-Warn2 "npm install failed. If electron download is blocked, try:" "نصب شکست خورد — میرور:"
        Write-Host '   $env:ELECTRON_MIRROR="https://npmmirror.com/mirrors/electron/"; npm install --no-audit --no-fund'
        Die "npm install failed in offline-app\"
    }

    Write-Step "Building the NSIS installer (RentalOS-Setup-5.0.0.exe)" "ساخت setup.exe — چند دقیقه صبر کنید…"
    & npm run dist
    $distCode = $LASTEXITCODE
    Pop-Location
    if ($distCode -ne 0) { Die "electron-builder failed — see output above" }

    $setup = Join-Path $Offline 'dist\RentalOS-Setup-5.0.0.exe'
    if (-not (Test-Path $setup)) {
        $alt = Get-ChildItem (Join-Path $Offline 'dist') -Filter 'RentalOS-Setup-*.exe' -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($alt) { $setup = $alt.FullName } else { Die "expected offline-app\dist\RentalOS-Setup-5.0.0.exe but it was not found" }
    }
} finally {
    # بازگرداندن next.config در هر صورت (حتی بعد از خطا)
    if ($modifiedConfig -and (Test-Path "$($nextConfig.FullName).rentalos-bak")) {
        Move-Item "$($nextConfig.FullName).rentalos-bak" $nextConfig.FullName -Force
        Write-Host "restored original $($nextConfig.Name)"
    }
}

Write-Host ''
Write-Host ([char]0x2714) ' Offline desktop build finished successfully!' -ForegroundColor Green
Write-Host ([char]0x2714) ' ساخت نسخهٔ آفلاین با موفقیت کامل شد!' -ForegroundColor Green
Write-Host ''
Write-Host "  Installer:  $setup"
Write-Host "  Size:       $([math]::Round((Get-Item $setup).Length / 1MB, 1)) MB"
Write-Host "  Portable:   cd offline-app; npm run dist:portable"
Write-Host ''
Write-Host '  Ship RentalOS-Setup-5.0.0.exe to users — a single, self-contained installer.'
Write-Host '  این فایل را به کاربر بدهید — مثل هلو/محک، فقط setup.exe.'
Write-Host ''
