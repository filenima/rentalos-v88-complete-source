/**
 * Batch 1i (FINAL) — Rewrite 3 accounting blog posts into rental-equipment-business posts
 * for رنتال (https://ren.ofoghplus.ir).
 * Usage: cd /home/z/my-project && bun scripts-tmp/rw1i.ts
 *
 * - Keeps slug + status unchanged (statuses recorded BEFORE update).
 * - Rewrites: title, excerpt, content, coverImage, category, metaTitle, metaDescription,
 *   tags, readingTime = max(9, round(words/220)), canonicalUrl (set if null/empty).
 * - Cluster tags from originals kept: posts 1&2 had "cluster:tools", post 3 had "cluster:education".
 * - Touches ONLY these 3 slugs:
 *     1. multi-product-break-even-analysis → break-even for a mixed rental fleet
 *     2. product-profitability-analysis    → per-unit profitability of rental fleet
 *     3. opportunity-cost-guide            → opportunity cost in rental decisions
 */
import { PrismaClient } from '@prisma/client';
import { post as p1 } from './posts/rw1i-post-01-breakeven';
import { post as p2 } from './posts/rw1i-post-02-profitability';
import { post as p3 } from './posts/rw1i-post-03-opportunity';

const prisma = new PrismaClient();

const posts = [p1, p2, p3];
const SITE = 'https://ren.ofoghplus.ir';

const FORBIDDEN = ['مغازه', 'فروشگاه', 'کاسب', 'پاوربانک', 'ofoghplus'];
const ALLOWED_RELATED_SLUGS = ['/blog/rental-deposit-check-tracking', '/blog/generator-rental-software'];

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, ' ');
}
function countWords(html: string): number {
  return stripHtml(html).split(/\s+/).filter(Boolean).length;
}
function readingTime(words: number): number {
  return Math.max(9, Math.round(words / 220));
}

async function main() {
  // ---------- 0. Verify categories exist in DB ----------
  const groups = await prisma.blogPost.groupBy({ by: ['category'], _count: { _all: true } });
  const dbCategories = new Set(groups.map((g) => g.category));
  console.log('=== CATEGORIES in DB (groupBy) ===');
  for (const g of groups) console.log(`  ${g.category} -> ${g._count._all} posts`);

  console.log('\n=== PRE-FLIGHT VALIDATION ===');
  let allValid = true;

  for (const p of posts) {
    const problems: string[] = [];
    const words = countWords(p.content);
    const rt = readingTime(words);
    const tagCount = p.tags.length;
    const text = stripHtml(p.content);

    if (!p.title || p.title.length > 70) problems.push(`title length ${p.title.length} > 70`);
    if (!p.excerpt || p.excerpt.length < 150 || p.excerpt.length > 200)
      problems.push(`excerpt length ${p.excerpt.length} (need 150-200)`);
    if (!p.metaTitle || p.metaTitle.length > 60) problems.push(`metaTitle length ${p.metaTitle.length} > 60`);
    if (!p.metaDescription || p.metaDescription.length > 155)
      problems.push(`metaDescription length ${p.metaDescription.length} > 155`);
    if (tagCount < 6 || tagCount > 9) problems.push(`tags count ${tagCount} (need 6-9)`);
    if (!p.clusterTag || !p.tags.includes(p.clusterTag))
      problems.push(`cluster tag "${p.clusterTag}" missing (original had it — must be kept)`);
    if (p.content.length <= 12000) problems.push(`content length ${p.content.length} <= 12000`);
    if (words < 3000) problems.push(`words ${words} < 3000`);
    if (!dbCategories.has(p.category)) problems.push(`category "${p.category}" not found in DB groupBy`);
    for (const w of FORBIDDEN) {
      if (
        p.content.includes(w) ||
        p.title.includes(w) ||
        p.excerpt.includes(w) ||
        p.metaTitle.includes(w) ||
        p.metaDescription.includes(w) ||
        p.tags.some((t) => t.includes(w))
      ) {
        problems.push(`forbidden word "${w}" found`);
      }
    }
    // Persian digits rule: no ASCII digits in visible text (tags are stripped)
    if (/[0-9]/.test(text)) problems.push('ASCII digits found in visible text (must use ۰-۹)');

    // internal links
    if (!p.content.includes('href="/features"')) problems.push('missing <a href="/features"> link');
    if (!p.content.includes('href="/pricing"')) problems.push('missing <a href="/pricing"> link');
    const related = ALLOWED_RELATED_SLUGS.filter((s) => p.content.includes(`href="${s}"`));
    if (related.length < 1 || related.length > 2)
      problems.push(`related blog links = ${related.length} (need 1-2 of ${ALLOWED_RELATED_SLUGS.join(', ')})`);
    // no external/absolute links inside content
    if (/href="https?:/.test(p.content)) problems.push('absolute http link inside content');

    const status = problems.length === 0 ? 'OK' : 'FAIL';
    if (problems.length > 0) allValid = false;
    console.log(
      `${status}  ${p.slug}  | words=${words} rt=${rt} len=${p.content.length} tags=${tagCount} title=${p.title.length} exc=${p.excerpt.length} mT=${p.metaTitle.length} mD=${p.metaDescription.length} related=${related.length}`
    );
    for (const pr of problems) console.log(`      -> ${pr}`);
  }

  if (!allValid) {
    console.log('\nPre-flight FAILED — no DB writes performed. Fix issues above and re-run.');
    process.exit(1);
  }

  // ---------- 1. Record statuses BEFORE update ----------
  console.log('\n=== STATUSES RECORDED BEFORE UPDATE (will be preserved) ===');
  const existing = await prisma.blogPost.findMany({
    where: { slug: { in: posts.map((p) => p.slug) } },
    select: { slug: true, status: true, canonicalUrl: true, publishedAt: true },
  });
  const bySlug = new Map(existing.map((e) => [e.slug, e]));
  for (const p of posts) {
    const cur = bySlug.get(p.slug);
    if (!cur) {
      console.log(`MISSING: ${p.slug} not found in DB — aborting before any write.`);
      process.exit(1);
    }
    console.log(`${p.slug}: status=${cur.status} canonicalUrl=${cur.canonicalUrl ?? 'NULL'}`);
  }

  // ---------- 2. Update (only these 3 slugs) ----------
  console.log('\n=== UPDATING POSTS ===');
  for (const p of posts) {
    const cur = bySlug.get(p.slug)!;
    const words = countWords(p.content);
    const rt = readingTime(words);
    const canonicalUrl =
      cur.canonicalUrl && cur.canonicalUrl.trim() !== '' ? cur.canonicalUrl : `${SITE}/blog/${p.slug}`;

    await prisma.blogPost.update({
      where: { slug: p.slug },
      data: {
        title: p.title,
        excerpt: p.excerpt,
        content: p.content.trim(),
        coverImage: p.coverImage,
        category: p.category,
        readingTime: rt,
        metaTitle: p.metaTitle,
        metaDescription: p.metaDescription,
        tags: JSON.stringify(p.tags),
        canonicalUrl,
        status: cur.status, // KEEP UNCHANGED
      },
    });
    console.log(
      `UPDATED ${p.slug} | status=${cur.status} (kept) | rt=${rt} | words=${words} | canonical=${canonicalUrl}`
    );
  }

  // ---------- 3. Final verification (read back from DB) ----------
  console.log('\n=== FINAL VERIFICATION (from DB) ===');
  console.log('slug | status | contentLen>12000 | no-ofoghplus | tagsCount | readingTime>=9 | PASS');
  let allPass = true;
  for (const p of posts) {
    const row = await prisma.blogPost.findUnique({ where: { slug: p.slug } });
    if (!row) {
      console.log(`${p.slug} | NOT FOUND — FAIL`);
      allPass = false;
      continue;
    }
    const statusBefore = bySlug.get(p.slug)!.status;
    const statusKept = row.status === statusBefore;
    let tagsCount = -1;
    try {
      tagsCount = JSON.parse(row.tags ?? '[]').length;
    } catch {
      tagsCount = -1;
    }
    const contentOk = row.content.length > 12000;
    const noOfogh = !(
      (
        row.content +
        ' ' +
        (row.excerpt ?? '') +
        ' ' +
        (row.metaTitle ?? '') +
        ' ' +
        (row.metaDescription ?? '') +
        ' ' +
        (row.title ?? '')
      )
        .toLowerCase()
        .includes('ofoghplus')
    );
    const rtOk = row.readingTime >= 9;
    const pass = contentOk && noOfogh && tagsCount >= 6 && tagsCount <= 9 && rtOk && statusKept;
    if (!pass) allPass = false;
    console.log(
      `${row.slug} | ${row.status}${statusKept ? '' : ' (CHANGED!)'} | len=${row.content.length}(${contentOk ? 'PASS' : 'FAIL'}) | ofoghplus=${!noOfogh ? 'FOUND' : 'none'}(${noOfogh ? 'PASS' : 'FAIL'}) | tags=${tagsCount}(${tagsCount >= 6 && tagsCount <= 9 ? 'PASS' : 'FAIL'}) | rt=${row.readingTime}(${rtOk ? 'PASS' : 'FAIL'}) | ${pass ? 'PASS' : 'FAIL'}`
    );
    console.log(
      `       titleLen=${row.title.length} | excerptLen=${row.excerpt?.length} | metaTitleLen=${row.metaTitle?.length} | metaDescLen=${row.metaDescription?.length} | category=${row.category} | cover=${row.coverImage} | canonical=${row.canonicalUrl}`
    );
  }

  console.log(
    `\n${allPass ? 'ALL CHECKS PASSED ✔' : 'SOME CHECKS FAILED ✘'} — updated exactly 3 slugs: ${posts.map((p) => p.slug).join(', ')}`
  );
  if (!allPass) process.exit(1);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
