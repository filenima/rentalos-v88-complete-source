; ═════════════════════════════════════════════════════════════════════════════
;  Rental OS — Custom NSIS installer logic (electron-builder include)
;  File: offline-app/build/installer.nsh
; ─────────────────────────────────────────────────────────────────────────────
;  محتویات:
;    1) LangString های فارسی (زبان فارسی در NSIS وجود ندارد؛ متن‌های فارسی
;       زیر LANG_ENGLISH ثبت می‌شوند — پوستهٔ جادوگر انگلیسی می‌ماند و پیام‌های
;       اختصاصی ما فارسی‌اند، چون NSIS یونیکد است بدون مشکل نمایش داده می‌شوند)
;    2) نصب بی‌صدای Visual C++ Redistributable 2015-2022 (x64) — «فقط» اگر روی
;       سیستم نصب نباشد (بررسی رجیستری) و فقط اگر build/vc_redist.x64.exe
;       توسط اسکریپت build-offline کنار گذاشته شده باشد.
;    3) یادداشت خوش‌آمد و اتمام نصب به فارسی.
;    4) هنگام حذف برنامه: سؤال دربارهٔ حذف یا نگه‌داشتن داده‌های کاربر
;       (%APPDATA%\rentalos-offline) — پیش‌فرض «نگه‌داشتن» است.
;
;  نکتهٔ مهم برای توسعه‌دهنده:
;    اسکریپت build-offline.sh/.ps1 فایل vc_redist.x64.exe را از
;    https://aka.ms/vs/17/release/vc_redist.x64.exe دانلود و در همین پوشهٔ
;    build/ قرار می‌دهد. بدون آن، کامپایل NSIS روی دستور File خطا می‌دهد.
; ═════════════════════════════════════════════════════════════════════════════

; ─────────────────────────── 1) Persian strings ──────────────────────────────
!macro customHeader
  ; LogicLib برای ${If} — در اسکریپت electron-builder هم هست، دوباره include
  ; کردنش بی‌خطر است (گارد !ifndef دارد).
  !include "LogicLib.nsh"

  LangString RtlWelcomeNote ${LANG_ENGLISH} "به نصب‌کنندهٔ Rental OS خوش آمدید.$\r$\n$\r$\nاین برنامه سامانهٔ مدیریت اجارهٔ تجهیزات را روی رایانهٔ شما نصب می‌کند.$\r$\nلطفاً مراحل جادوگر نصب را دنبال کنید (مسیر پیش‌فرض توصیه می‌شود)."
  LangString RtlFinishNote ${LANG_ENGLISH} "نصب Rental OS با موفقیت کامل شد!$\r$\n$\r$\nبرنامه از منوی استارت یا آیکون دسکتاپ قابل اجراست.$\r$\nگزینهٔ «Run Rental OS» را روشن بگذارید تا برنامه بلافاصله اجرا شود.$\r$\n$\r$\nمحل داده‌های برنامه: %APPDATA%\rentalos-offline$\r$\n(با نصب مجدد/بروزرسانی، داده‌های شما محفوظ می‌ماند)"
  LangString RtlVcInstalling ${LANG_ENGLISH} "در حال بررسی و نصب پیش‌نیازهای سیستمی (Visual C++ Redistributable)…"
  LangString RtlVcOk ${LANG_ENGLISH} "پیش‌نیازهای سیستمی با موفقیت آماده شد."
  LangString RtlVcSkipped ${LANG_ENGLISH} "پیش‌نیاز Visual C++ از قبل روی سیستم موجود است — رد شد."
  LangString RtlVcFailed ${LANG_ENGLISH} "نصب Visual C++ Redistributable نتیجهٔ مورد انتظار نداد (کد خروج غیرصفری)."
  LangString RtlVcFailedBox ${LANG_ENGLISH} "نصب پیش‌نیاز Visual C++ Redistributable کامل نشد.$\r$\n$\r$\nبرنامه معمولاً بدون آن هم کار می‌کند، اما اگر موقع اجرا مشکلی دیدید فایل زیر را به‌صورت دستی اجرا کنید:$\r$\nhttps://aka.ms/vs/17/release/vc_redist.x64.exe"
  LangString RtlUninstDataQ ${LANG_ENGLISH} "اطلاعات برنامه شما (پایگاه دادهٔ اجاره، تنظیمات و لاگ‌ها) حذف نشده و در پوشهٔ AppData باقی مانده است.$\r$\n$\r$\nآیا می‌خواهید اطلاعات نیز به‌طور کامل حذف شود؟$\r$\n(اگر قصد نصب مجدد/بروزرسانی دارید، «نه» را انتخاب کنید)"
!macroend

; ─────────────────────────── 2) welcome message ──────────────────────────────
!macro customInit
  ; در حالت نصب بی‌صدای /S هیچ پیامی نشان نده
  IfSilent rtl_skip_welcome 0
    MessageBox MB_OK|MB_ICONINFORMATION|MB_RIGHT|MB_RTLREADING "$(RtlWelcomeNote)"
  rtl_skip_welcome:
!macroend

; ────────────────────── 3) install: VC++ redist + finish ────────────────────
!macro customInstall
  ; ── بررسی رجیستری: آیا VC++ Runtime (x64) نصب است؟ ──
  ; کلید: HKLM\SOFTWARE\Microsoft\VisualStudio\14.0\VC\Runtimes\x64 → Version
  ; (نصب‌کنندهٔ NSIS ۳۲ بیتی است؛ SetRegView 64 برای دیدن نمای ۶۴ بیتی لازم است)
  SetRegView 64
  ReadRegStr $0 HKLM "SOFTWARE\Microsoft\VisualStudio\14.0\VC\Runtimes\x64" "Version"
  ${If} $0 == ""
    SetRegView 32
    ReadRegStr $0 HKLM "SOFTWARE\Microsoft\VisualStudio\14.0\VC\Runtimes\x64" "Version"
    SetRegView 64
  ${EndIf}

  ${If} $0 == ""
    DetailPrint "$(RtlVcInstalling)"
    ; فایل را build script از https://aka.ms/vs/17/release/vc_redist.x64.exe
    ; دانلود کرده و در build/ قرار داده است — داخل نصب‌کننده بسته‌بندی می‌شود.
    File /oname=$PLUGINSDIR\vc_redist.x64.exe "${BUILD_RESOURCES_DIR}/vc_redist.x64.exe"
    ; نصب کاملاً بی‌صدا؛ بدون هیچ پنجرهٔ CMD یا PowerShell
    ExecWait '"$PLUGINSDIR\vc_redist.x64.exe" /install /quiet /norestart' $1
    ${If} $1 == 0
    ${OrIf} $1 == 3010
      ; 0 = موفق، 3010 = موفق + نیاز به ری‌استارت
      DetailPrint "$(RtlVcOk)"
    ${Else}
      DetailPrint "$(RtlVcFailed) (exit=$1)"
      MessageBox MB_OK|MB_ICONWARNING|MB_RIGHT|MB_RTLREADING "$(RtlVcFailedBox)"
    ${EndIf}
    Delete "$PLUGINSDIR\vc_redist.x64.exe"
  ${Else}
    DetailPrint "$(RtlVcSkipped)"
  ${EndIf}

  ; ── یادداشت فارسی پایان نصب (قبل از صفحهٔ Finish) ──
  IfSilent rtl_skip_finish 0
    MessageBox MB_OK|MB_ICONINFORMATION|MB_RIGHT|MB_RTLREADING "$(RtlFinishNote)"
  rtl_skip_finish:
!macroend

; ─────────────────────────── 4) uninstall: data ──────────────────────────────
!macro customUnInstall
  IfSilent rtl_uninst_done 0
    MessageBox MB_YESNO|MB_ICONQUESTION|MB_RIGHT|MB_RTLREADING "$(RtlUninstDataQ)" IDYES rtl_uninst_del_data IDNO rtl_uninst_done
    rtl_uninst_del_data:
      RMDir /r "$APPDATA\rentalos-offline"
      DetailPrint "User data removed."
    rtl_uninst_done:
!macroend
