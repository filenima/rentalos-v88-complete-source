// ============================================================
// rw1c.ts — Task 6-A1c: بازنویسی ۳ پست حسابداری → اجاره‌ای (رنتال)
//   1) personal-business-separation      → جداسازی پول شخصی و شرکت اجاره‌ای
//   2) bad-debt-allowance                → مطالبات سوختنی و مدیریت ودیعه در اجاره
//   3) sales-purchase-returns-accounting → لغو رزرو، بازگشت زودهنگام و استرداد وجه
// قواعد: slug و status دست‌نخورده؛ بقیهٔ فیلدها بازنویسی.
// اجرا: cd /home/z/my-project && bun scripts-tmp/rw1c.ts
// ============================================================

import { Database } from "bun:sqlite";
import fs from "node:fs";
import { P1 } from "./rw1c/p1";
import { P2 } from "./rw1c/p2";
import { P3 } from "./rw1c/p3";

const DB_PATH = "db/custom.db";
const POSTS = [P1, P2, P3];
const RELATED_BLOG_PREFIX = "/blog/rental-deposit-check-tracking";
const RELATED_BLOG_PREFIX2 = "/blog/generator-rental-software";

// ---------- helpers ----------
function countWords(html: string): number {
  return html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
}

type Post = typeof P1 & { readingTime?: number };

const db = new Database(DB_PATH);

// ---------- 0) verify categories (groupBy) ----------
const cats = db
  .query("SELECT category, COUNT(*) as n FROM BlogPost GROUP BY category ORDER BY n DESC")
  .all() as any[];
console.log("=== categories (groupBy) ===");
cats.forEach((c) => console.log(`  ${c.category}: ${c.n}`));
const VALID_CATEGORIES = ["مدیریت اجاره", "مالی و مالیات", "اجاره تجهیزات"];
const validCatSet = new Set(
  cats.filter((c) => !/^[A-Z]+$/.test(c.category)).map((c) => c.category as string)
);
for (const v of VALID_CATEGORIES) {
  if (!validCatSet.has(v)) {
    console.error(`✗ category "${v}" not present in DB groupBy — aborting`);
    process.exit(1);
  }
}

// ---------- 1) record statuses BEFORE update ----------
const statusBefore: Record<string, string> = {};
for (const p of POSTS) {
  const row = db.query("SELECT status, slug FROM BlogPost WHERE slug=?").get(p.slug) as any;
  if (!row) {
    console.error(`✗ slug not found in DB: ${p.slug}`);
    process.exit(1);
  }
  statusBefore[p.slug] = row.status;
}
console.log("\n=== statuses BEFORE update ===");
for (const [slug, st] of Object.entries(statusBefore)) console.log(`  ${slug}: ${st}`);

// ---------- 2) validate posts before touching DB ----------
let allOk = true;
for (const p of POSTS as Post[]) {
  const words = countWords(p.content);
  const errs: string[] = [];
  // reading time
  p.readingTime = Math.max(9, Math.round(words / 220));
  // content checks
  if (words < 3000) errs.push(`words=${words} (<3000)`);
  if (p.content.length <= 12000) errs.push(`contentLen=${p.content.length} (<=12000)`);
  if (/ofoghplus/i.test(p.content)) errs.push("content contains 'ofoghplus'");
  if (/مغازه|فروشگاه/.test(p.content)) errs.push("content contains مغازه/فروشگاه");
  if (/https?:\/\//.test(p.content)) errs.push("content contains external http link");
  // meta checks
  if (p.title.length > 70) errs.push(`title len=${p.title.length} (>70)`);
  if (p.metaTitle.length > 60) errs.push(`metaTitle len=${p.metaTitle.length} (>60)`);
  if (p.metaDescription.length > 155) errs.push(`metaDescription len=${p.metaDescription.length} (>155)`);
  if (p.excerpt.length < 150 || p.excerpt.length > 200)
    errs.push(`excerpt len=${p.excerpt.length} (need 150-200)`);
  if (p.tags.length < 6 || p.tags.length > 9) errs.push(`tags count=${p.tags.length} (need 6-9)`);
  // category
  if (!validCatSet.has(p.category)) errs.push(`category "${p.category}" invalid`);
  // cover image exists in public/images
  if (!fs.existsSync(`public${p.coverImage}`)) errs.push(`coverImage missing on disk: ${p.coverImage}`);
  // internal links
  for (const l of ["/features", "/pricing"]) {
    if (!p.content.includes(`href="${l}"`)) errs.push(`missing link ${l}`);
  }
  const blogLinks = p.content.match(/href="\/blog\/[^"]+"/g) || [];
  const related = blogLinks.filter(
    (l) => l.includes(RELATED_BLOG_PREFIX) || l.includes(RELATED_BLOG_PREFIX2)
  );
  if (related.length < 1 || related.length > 2) errs.push(`related blog links=${related.length} (need 1-2)`);
  if (blogLinks.length !== related.length) errs.push(`unexpected non-related /blog/ links: ${blogLinks.join(",")}`);
  // structure
  if (!/<table[\s>]/.test(p.content)) errs.push("no <table>");
  if (!/<ul[\s>]/.test(p.content)) errs.push("no <ul>");
  const faqIdx = p.content.indexOf("پرسش‌های پرتکرار");
  if (faqIdx === -1) errs.push("no FAQ section");
  const faqH3 = faqIdx >= 0 ? (p.content.slice(faqIdx).match(/<h3/g) || []).length : 0;
  if (faqH3 < 4 || faqH3 > 6) errs.push(`FAQ h3 count=${faqH3} (need 4-6)`);
  if (!p.content.includes("جمع‌بندی")) errs.push("no conclusion");
  // canonical
  if (!p.canonical.endsWith(`/blog/${p.slug}`)) errs.push("canonical mismatch");
  // persian digits: no latin digits in visible text (allow inside href/src attrs)
  const visible = p.content.replace(/<[^>]+>/g, "");
  if (/[0-9]/.test(visible)) errs.push("latin digits found in visible text");

  console.log(
    `\n[${p.slug}] words=${words} contentLen=${p.content.length} readingTime=${p.readingTime} titleLen=${p.title.length} excerptLen=${p.excerpt.length} metaTitleLen=${p.metaTitle.length} metaDescLen=${p.metaDescription.length} tags=${p.tags.length} faq=${faqH3}`
  );
  if (errs.length) {
    allOk = false;
    errs.forEach((e) => console.log(`  ✗ ${e}`));
  } else {
    console.log(`  ✓ all pre-checks passed`);
  }
}
if (!allOk) {
  console.error("\n✗ pre-checks failed — no DB changes made");
  db.close();
  process.exit(1);
}

// ---------- 3) backup ----------
fs.mkdirSync("backups", { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
const backupPath = `backups/custom-before-rw1c-${stamp}.db`;
db.run(`VACUUM INTO ?`, [backupPath]);
console.log(`\nbackup: ${backupPath}`);

// ---------- 4) update (slug + status untouched) ----------
const upd = db.query(`
  UPDATE BlogPost SET
    title=?, excerpt=?, content=?, coverImage=?, category=?,
    readingTime=?, metaTitle=?, metaDescription=?, tags=?, focusKeyword=?,
    canonicalUrl=COALESCE(NULLIF(canonicalUrl,''), ?),
    updatedAt=datetime('now')
  WHERE slug=?
`);
let updated = 0;
for (const p of POSTS as Post[]) {
  const res = upd.run(
    p.title, p.excerpt, p.content.trim(), p.coverImage, p.category,
    p.readingTime!, p.metaTitle, p.metaDescription,
    JSON.stringify(p.tags), p.focusKeyword, p.canonical, p.slug
  );
  if (res.changes > 0) updated++;
  else console.error(`✗ UPDATE affected 0 rows for ${p.slug}`);
}
console.log(`updated: ${updated} posts`);

// ---------- 5) final verification ----------
console.log("\n=== VERIFICATION (slug | status | contentLen>12000 | noOfoghplus | tagsCount | readingTime>=9) ===");
let pass = true;
for (const p of POSTS) {
  const row = db
    .query(
      "SELECT slug, status, LENGTH(content) as len, content, tags, readingTime, canonicalUrl, category, coverImage FROM BlogPost WHERE slug=?"
    )
    .get(p.slug) as any;
  const noOfogh = !/ofoghplus/i.test(row.content);
  let tagCount = -1;
  try { tagCount = (JSON.parse(row.tags) as string[]).length; } catch { /* keep -1 */ }
  const checks = {
    statusOK: row.status === statusBefore[p.slug],
    lenOK: row.len > 12000,
    noOfoghplus: noOfogh,
    tagsOK: tagCount >= 6 && tagCount <= 9,
    rtOK: row.readingTime >= 9,
  };
  const ok = Object.values(checks).every(Boolean);
  if (!ok) pass = false;
  console.log(
    `${ok ? "PASS" : "FAIL"} | ${row.slug} | status=${row.status}${checks.statusOK ? "" : " (CHANGED!)"} | contentLen=${row.len} (${checks.lenOK ? ">12000 ✓" : "✗"}) | noOfoghplus=${checks.noOfoghplus ? "✓" : "✗"} | tags=${tagCount} (${checks.tagsOK ? "✓" : "✗"}) | readingTime=${row.readingTime} (${checks.rtOK ? ">=9 ✓" : "✗"})`
  );
  console.log(`       category=${row.category} | cover=${row.coverImage} | canonical=${row.canonicalUrl}`);
}
db.close();

if (!pass) {
  console.error("\n✗ VERIFICATION FAILED");
  process.exit(1);
}
console.log("\n✅ DONE — هر ۳ پست بازنویسی و تأیید شد؛ slug و status بدون تغییر.");
