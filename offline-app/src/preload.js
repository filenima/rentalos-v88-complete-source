'use strict';

/* ═════════════════════════════════════════════════════════════════════════════
 *  Rental OS — preload bridge (contextIsolation: true)
 * ─────────────────────────────────────────────────────────────────────────────
 *  پلِ امن و مینیمال بین اپ وب (Next.js) و پوستهٔ دسکتاپ.
 *  اپ وب می‌تواند با `window.rentalos?.desktop === true` تشخیص دهد که داخل
 *  نسخهٔ دسکتاپ اجرا شده و بخش‌های «فقط-آنلاین» را مخفی کند.
 *
 *  هیچ API خطرناکی (fs / ipc / node) در دسترس رندرر قرار نمی‌گیرد.
 * ═════════════════════════════════════════════════════════════════════════════ */

const { contextBridge } = require('electron');

// نسخه را main قبل از ساختهٔ پنجره تزریق می‌کند؛ مقدار ثابت fallback است
// و باید با package.json همگام بماند.
const APP_VERSION = '5.0.0';

try {
  contextBridge.exposeInMainWorld('rentalos', {
    /** true یعنی داخل نسخهٔ آفلاین دسکتاپ هستیم */
    desktop: true,
    /** نسخهٔ پوستهٔ دسکتاپ */
    version: process.env.RENTALOS_APP_VERSION || APP_VERSION,
    /** win32 / darwin / linux — برای دیباگ و نمایش */
    platform: process.platform,
  });
} catch (err) {
  // هرگز رندرر را به خاطر preload نشکنیم
  // eslint-disable-next-line no-console
  console.error('rentalos preload failed:', err && err.message);
}
