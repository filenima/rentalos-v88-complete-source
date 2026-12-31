// gc-preload.js (v87) — آزادسازی دوره‌ای حافظهٔ جاوااسکریپت در حین build
// Use with: node --expose-gc --require ./scripts/gc-preload.js
// هدف: در فاز «Collecting page data» پروسهٔ اصلی (webpack) حافظهٔ residual
// خود را نگه نمی‌دارد و worker فضای کامل دارد → جلوگیری از OOM در RAM محدود.
if (typeof global.gc === "function") {
  const t = setInterval(() => {
    try {
      global.gc();
    } catch {
      /* ignore */
    }
  }, 15000);
  if (typeof t.unref === "function") t.unref();
}
