import { LONGFORM_V4_BATCH_5 } from "../rental-longform-content-v4/batch-5";

let issues = 0;
for (const p of LONGFORM_V4_BATCH_5) {
  // ۱) نویسه‌های عربی (ي ك) به‌جای فارسی (ی ک)
  const arabicYeh = (p.html.match(/\u064A/g) || []).length;
  const arabicKaf = (p.html.match(/\u0643/g) || []).length;
  const arabicYaw = (p.html.match(/\u0649/g) || []).length;
  if (arabicYeh || arabicKaf || arabicYaw) { console.log(`ARABIC-CHAR ${p.slug}: yeh=${arabicYeh} kaf=${arabicKaf} yaw=${arabicYaw}`); issues++; }
  // ۲) کلمات لاتین در متن قابل‌مشاهده (بعد از حذف تگ‌ها)
  const text = p.html.replace(/<[^>]+>/g, " ");
  const latinWords = new Set(text.match(/[A-Za-z]+/g) || []);
  const allowed = new Set(["Rental", "OS"]);
  const bad = [...latinWords].filter(w => !allowed.has(w));
  if (bad.length) { console.log(`LATIN-TEXT ${p.slug}: ${bad.join(",")}`); issues++; }
  // ۳) نیم‌فاصله‌های تکراری یا فاصله قبل از نقطه‌ویرگول
  const doubleZwnj = (p.html.match(/\u200C{2,}/g) || []).length;
  if (doubleZwnj) { console.log(`DOUBLE-ZWNJ ${p.slug}: ${doubleZwnj}`); issues++; }
  // ۴) باقی‌مانده‌های ویرایش ناقص
  if (/\u2026|\.\.\.|؟\s*؟/.test(p.html)) { console.log(`ELLIPSIS ${p.slug}`); issues++; }
  // ۵) اندازه فیلدها
  console.log(`${p.slug}: title=${p.title.length} meta=${p.metaTitle.length} excerpt=${p.excerpt.length} metaDesc=${p.metaDescription.length} keywords=${p.keywords.length} tags=${p.tags.length}`);
  // ۶) تکراری نبودن تگ‌های keywords
  const dup = p.keywords.filter((k, i) => p.keywords.indexOf(k) !== i);
  if (dup.length) { console.log(`DUP-KEYWORD ${p.slug}: ${dup.join(",")}`); issues++; }
}
console.log(issues === 0 ? "EXTRA-CHECKS: OK" : `EXTRA-CHECKS: ${issues} issue(s)`);
