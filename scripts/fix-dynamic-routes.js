// fix-dynamic-routes.js (v87) — تزریق مسیرهای داینامیک اپ به routes-manifest
// در build ناقصِ کم‌RAM، فاز page-data که dynamicRoutes را می‌سازد OOM می‌شود.
// این اسکریپت با همان تابع رسمی Next (pageToRoute) ورودی‌های درست می‌سازد.
// استفاده: node scripts/fix-dynamic-routes.js   (سپس ری‌استارت next start)
const fs = require("fs");
const path = require("path");

const { pageToRoute } = require("next/dist/build/utils.js");

const root = process.cwd();
const appPathRoutes = JSON.parse(
  fs.readFileSync(path.join(root, ".next/app-path-routes-manifest.json"), "utf8")
);

const dynamic = [];
for (const [sourcePage, page] of Object.entries(appPathRoutes)) {
  if (!page.includes("[")) continue;
  dynamic.push(pageToRoute(page, sourcePage));
}

// مرتب‌سازی: مسیرهای طولانی‌تر (خصوصی‌تر) اول — مثل رفتار رسمی Next
let sorter = null;
try {
  const mod = require("next/dist/shared/lib/router/utils/sortable-routes.js");
  sorter = mod.sortSortableRouteObjects || mod.default?.sortSortableRouteObjects || null;
} catch {
  /* مرتب‌سازی دستی */
}
let sorted;
if (sorter) {
  sorted = sorter(dynamic, (route) => route);
} else {
  sorted = [...dynamic].sort(
    (a, b) =>
      b.page.split("/").length - a.page.split("/").length || a.page.localeCompare(b.page)
  );
}

const rmPath = path.join(root, ".next/routes-manifest.json");
const rm = JSON.parse(fs.readFileSync(rmPath, "utf8"));
rm.dynamicRoutes = sorted;
fs.writeFileSync(rmPath, JSON.stringify(rm, null, 2));
console.log("dynamicRoutes injected:", sorted.length);
