#!/usr/bin/env node
// ============================================================================
// scripts/audit-blogs.mjs — ممیزی کامل ۹۴۲ پست بلاگ (BLOG-AUDIT)
// ----------------------------------------------------------------------------
// برای هر پست خروجی می‌دهد: id/slug/title/status/hasContent/contentLength/
// hasMetaTitle/hasMetaDescription/hasExcerpt/hasCoverImage/isRentalTopic/
// isAccountingTopic/brokenContent/missingFeaturedImage + دسته‌بندی مشکل.
//
// اجرا:  node scripts/audit-blogs.mjs [--json /tmp/blog-audit.json]
// خروجی: JSON کامل در /tmp/blog-audit.json + جدول خلاصه در کنسول
// نکته: با node اجرا شود (bun با prisma مشکل دارد).
// ============================================================================
import { createRequire } from "module";
import { writeFileSync } from "fs";

const require = createRequire("/home/z/my-project/");
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient({
  datasources: { db: { url: "file:/home/z/my-project/db/custom.db" } },
});

// ───heuristics (طبق تعریف تسک BLOG-AUDIT) ───────────────────────────────────
const RENTAL_TERMS = [
  "اجاره",
  "رنتال",
  "تجهیزات",
  "ودیعه",
  "قرارداد اجاره",
  "رزرو",
];
// اصطلاحات نرم‌افزار حسابداری (دامنهٔ قدیمی سایت) — «دفتر» و «اشخاص» فقط در
// ترکیب حسابداری حساب می‌شوند تا «دفتر کار»/«اشخاص» عمومی false-positive ندهد.
const ACCOUNTING_TERMS = [
  "حسابداری",
  "مودیان",
  "ترازنامه",
  "دفتر روزنامه",
  "دفتر کل",
  "دفتر درآمد",
  "حساب اشخاص",
  "فاکتور فروش",
];

const containsAny = (hay, terms) => terms.some((t) => hay.includes(t));

function classify(post) {
  const contentHead = (post.content || "").slice(0, 500);
  const title = post.title || "";
  const excerpt = post.excerpt || "";
  const haystack = `${title}\n${excerpt}\n${contentHead}`;

  const isRentalTopic = containsAny(haystack, RENTAL_TERMS);
  const isAccountingTopic = containsAny(haystack, ACCOUNTING_TERMS);

  const contentLength = (post.content || "").length;
  const hasContent = contentLength > 0;
  const brokenContent = contentLength < 400;
  const hasMetaTitle = Boolean((post.metaTitle || "").trim());
  const hasMetaDescription = Boolean((post.metaDescription || "").trim());
  const hasExcerpt = Boolean((post.excerpt || "").trim());
  const missingFeaturedImage = !post.coverImage;

  // دسته‌بندی اولویت‌دار مشکل
  const issues = [];
  const published = post.status === "PUBLISHED";
  if (isAccountingTopic && !isRentalTopic) {
    issues.push(published ? "A_REWRITE_PUBLISHED_OFFTOPIC" : "D_REWRITE_DRAFT_OFFTOPIC");
  }
  if (published && brokenContent) issues.push("B_BROKEN_PUBLISHED");
  if (published && (!hasMetaTitle || !hasMetaDescription)) issues.push("C_MISSING_META_PUBLISHED");
  if (published && missingFeaturedImage) issues.push("C_MISSING_COVER_PUBLISHED");
  if (!published && brokenContent) issues.push("F_BROKEN_DRAFT");

  return {
    id: post.id,
    slug: post.slug,
    title: title.slice(0, 80),
    status: post.status,
    category: post.category,
    hasContent,
    contentLength,
    hasMetaTitle,
    hasMetaDescription,
    hasExcerpt,
    hasCoverImage: !missingFeaturedImage,
    isRentalTopic,
    isAccountingTopic,
    isHybridRentalAccounting: isRentalTopic && isAccountingTopic,
    brokenContent,
    missingFeaturedImage,
    issues: issues.length ? issues : ["OK"],
  };
}

async function main() {
  const posts = await prisma.blogPost.findMany({
    orderBy: [{ status: "desc" }, { publishedAt: "asc" }],
    select: {
      id: true,
      slug: true,
      title: true,
      excerpt: true,
      content: true,
      status: true,
      category: true,
      coverImage: true,
      metaTitle: true,
      metaDescription: true,
      readingTime: true,
      publishedAt: true,
      updatedAt: true,
    },
  });

  const rows = posts.map(classify);

  // ─── آمار کلی ───
  const byStatus = { PUBLISHED: 0, DRAFT: 0, OTHER: 0 };
  for (const r of rows) {
    if (r.status === "PUBLISHED") byStatus.PUBLISHED++;
    else if (r.status === "DRAFT") byStatus.DRAFT++;
    else byStatus.OTHER++;
  }

  const pub = rows.filter((r) => r.status === "PUBLISHED");
  const drf = rows.filter((r) => r.status === "DRAFT");

  const stats = {
    total: rows.length,
    published: byStatus.PUBLISHED,
    drafts: byStatus.DRAFT,
    other: byStatus.OTHER,
    published_rentalTopic: pub.filter((r) => r.isRentalTopic).length,
    published_accountingTopic: pub.filter((r) => r.isAccountingTopic).length,
    published_offtopic_mustRewrite: pub.filter((r) => r.isAccountingTopic && !r.isRentalTopic).length,
    published_broken: pub.filter((r) => r.brokenContent).length,
    published_missingMeta: pub.filter((r) => !r.hasMetaTitle || !r.hasMetaDescription).length,
    published_missingCover: pub.filter((r) => r.missingFeaturedImage).length,
    published_hybrid_rentalAccounting: pub.filter((r) => r.isHybridRentalAccounting).length,
    draft_rentalTopic: drf.filter((r) => r.isRentalTopic).length,
    draft_offtopic: drf.filter((r) => r.isAccountingTopic && !r.isRentalTopic).length,
    draft_broken: drf.filter((r) => r.brokenContent).length,
    draft_missingMeta: drf.filter((r) => !r.hasMetaTitle || !r.hasMetaDescription).length,
  };

  const out = { generatedAt: new Date().toISOString(), stats, posts: rows };
  const outPath = process.argv.includes("--json")
    ? process.argv[process.argv.indexOf("--json") + 1]
    : "/tmp/blog-audit.json";
  writeFileSync(outPath, JSON.stringify(out, null, 1), "utf8");

  // ─── جدول خلاصه ───
  const pad = (s, n) => String(s).padEnd(n, " ");
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║ BLOG-AUDIT — ممیزی کامل بلاگ رنتال                            ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log(pad("total", 34) + stats.total);
  console.log(pad("published", 34) + stats.published);
  console.log(pad("drafts", 34) + stats.drafts);
  console.log(pad("other/archived", 34) + stats.other);
  console.log("─── منتشرشده‌ها ───");
  console.log(pad("rental-topic ✓", 34) + stats.published_rentalTopic);
  console.log(pad("accounting-topic (هر نوع)", 34) + stats.published_accountingTopic);
  console.log(pad("↳ hybrid: حسابداریِ اجاره (روی‌موضوع)", 34) + stats.published_hybrid_rentalAccounting);
  console.log(pad("↳ OFF-TOPIC (باید بازنویسی شود) ⚠", 34) + stats.published_offtopic_mustRewrite);
  console.log(pad("broken (<400ch) ⚠", 34) + stats.published_broken);
  console.log(pad("missing metaTitle/metaDesc ⚠", 34) + stats.published_missingMeta);
  console.log(pad("missing coverImage", 34) + stats.published_missingCover);
  console.log("─── پیشنویس‌ها ───");
  console.log(pad("rental-topic ✓", 34) + stats.draft_rentalTopic);
  console.log(pad("off-topic (بازنویسی/تغییر موضوع)", 34) + stats.draft_offtopic);
  console.log(pad("broken (<400ch)", 34) + stats.draft_broken);
  console.log(pad("missing meta", 34) + stats.draft_missingMeta);
  console.log("");

  // ─── لیست پست‌های مشکل‌دار ───
  const problemRows = rows.filter((r) => !r.issues.includes("OK") || r.missingFeaturedImage);
  if (problemRows.length) {
    console.log("─── پست‌های دارای مشکل (" + problemRows.length + ") ───");
    for (const r of problemRows) {
      console.log(
        `[${r.status}] ${r.slug} :: ${r.title} | len=${r.contentLength} ` +
          `meta=${r.hasMetaTitle ? "✓" : "✗"}/${r.hasMetaDescription ? "✓" : "✗"} ` +
          `cover=${r.hasCoverImage ? "✓" : "✗"} rental=${r.isRentalTopic ? "✓" : "✗"} ` +
          `acct=${r.isAccountingTopic ? "✓" : "✗"} → ${r.issues.join(",")}`
      );
    }
  } else {
    console.log("─── هیچ پستی مشکل ندارد ✓ ───");
  }

  console.log("\nJSON کامل ذخیره شد: " + outPath);
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});
