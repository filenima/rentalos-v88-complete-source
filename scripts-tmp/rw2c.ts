/**
 * Batch 2c — Rewrite 6 accounting blog posts into rental-equipment-business posts
 * for رنتال (https://ren.ofoghplus.ir).
 * Usage: cd /home/z/my-project && bun scripts-tmp/rw2c.ts
 *
 * - Keeps slug + status unchanged (statuses recorded BEFORE update; posts 5-6 are PUBLISHED).
 * - Rewrites: title, excerpt, content, coverImage, category, metaTitle, metaDescription,
 *   tags, readingTime = max(9, round(words/220)), canonicalUrl = https://ren.ofoghplus.ir/blog/<slug> (if empty).
 * - Cluster tags from originals kept: posts 1,2,4 had "cluster:education"; post 3 had "cluster:tools";
 *   posts 5-6 had no cluster tag.
 * - REMOVES all ofoghplus mentions (posts 5 & 6 previously mentioned ofoghplus in content).
 * - Touches ONLY these 6 slugs:
 *     1. cost-behavior-fixed-variable   → fixed vs variable costs in rental (fleet depreciation/insurance vs transport/fuel/damage)
 *     2. machinery-depreciation-guide   → depreciation of rental machinery (hour-based, overhaul capitalization)
 *     3. sensitivity-analysis-guide     → sensitivity analysis for rental (utilization/rates/costs, scenario tables)
 *     4. petty-cash-management          → petty cash for rental operations (fuel, transport, urgent repairs)
 *     5. rental-e-invoice-guide         → e-invoicing for rental in سامانه مودیان (PUBLISHED — kept)
 *     6. rental-company-taxes-guide     → taxes for rental companies (PUBLISHED — kept)
 */
import { PrismaClient } from '@prisma/client';
import { post as p1 } from './posts/rw2c-post-01-costbehavior';
import { post as p2 } from './posts/rw2c-post-02-depreciation';
import { post as p3 } from './posts/rw2c-post-03-sensitivity';
import { post as p4 } from './posts/rw2c-post-04-pettycash';
import { post as p5 } from './posts/rw2c-post-05-einvoice';
import { post as p6 } from './posts/rw2c-post-06-taxes';

const prisma = new PrismaClient();

const posts = [p1, p2, p3, p4, p5, p6];
const SITE = 'https://ren.ofoghplus.ir';

const FORBIDDEN = ['مغازه', 'فروشگاه', 'کاسب', 'پاوربانک', 'ofoghplus', 'حسابداری افق', 'نرم‌افزار حسابداری'];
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

  // ---------- 0b. Read originals (status BEFORE + cluster-tag compatibility) ----------
  const originals = await prisma.blogPost.findMany({
    where: { slug: { in: posts.map((p) => p.slug) } },
    select: { slug: true, status: true, canonicalUrl: true, tags: true, readingTime: true },
  });
  const origBySlug = new Map<string, { status: string; canonicalUrl: string | null; tags: string[] }>();
  for (const o of originals) {
    let tags: string[] = [];
    try {
      tags = JSON.parse(o.tags ?? '[]');
    } catch {
      tags = [];
    }
    origBySlug.set(o.slug, { status: o.status, canonicalUrl: o.canonicalUrl, tags });
  }

  console.log('\n=== STATUSES RECORDED BEFORE UPDATE (will be preserved) ===');
  for (const p of posts) {
    const cur = origBySlug.get(p.slug);
    if (!cur) {
      console.log(`MISSING: ${p.slug} not found in DB — aborting before any write.`);
      process.exit(1);
    }
    console.log(`${p.slug}: status=${cur.status} | originalTags=${JSON.stringify(cur.tags)}`);
  }

  console.log('\n=== PRE-FLIGHT VALIDATION ===');
  let allValid = true;

  for (const p of posts) {
    const problems: string[] = [];
    const words = countWords(p.content);
    const rt = readingTime(words);
    const tagCount = p.tags.length;
    const text = stripHtml(p.content);
    const orig = origBySlug.get(p.slug)!;

    if (!p.title || p.title.length > 70) problems.push(`title length ${p.title.length} > 70`);
    if (!p.excerpt || p.excerpt.length < 150 || p.excerpt.length > 200)
      problems.push(`excerpt length ${p.excerpt.length} (need 150-200)`);
    if (!p.metaTitle || p.metaTitle.length > 60) problems.push(`metaTitle length ${p.metaTitle.length} > 60`);
    if (!p.metaDescription || p.metaDescription.length > 155)
      problems.push(`metaDescription length ${p.metaDescription.length} > 155`);
    if (tagCount < 6 || tagCount > 9) problems.push(`tags count ${tagCount} (need 6-9)`);
    // cluster tag: keep only if original had one; forbid inventing new ones
    if (p.clusterTag) {
      if (!orig.tags.includes(p.clusterTag))
        problems.push(`cluster tag "${p.clusterTag}" was NOT in original tags — must not be invented`);
      else if (!p.tags.includes(p.clusterTag)) problems.push(`cluster tag "${p.clusterTag}" missing from new tags`);
    } else {
      const newClusters = p.tags.filter((t) => t.startsWith('cluster:'));
      if (newClusters.length > 0) problems.push(`new cluster tag(s) invented: ${newClusters.join(',')}`);
    }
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
    // Persian digits rule: no ASCII digits in visible text
    if (/[0-9]/.test(text)) problems.push('ASCII digits found in visible text (must use ۰-۹)');
    // internal links
    if (!p.content.includes('href="/features"')) problems.push('missing <a href="/features"> link');
    if (!p.content.includes('href="/pricing"')) problems.push('missing <a href="/pricing"> link');
    const related = ALLOWED_RELATED_SLUGS.filter((s) => p.content.includes(`href="${s}"`));
    if (related.length < 1 || related.length > 2)
      problems.push(`related blog links = ${related.length} (need 1-2 of ${ALLOWED_RELATED_SLUGS.join(', ')})`);
    // no external/absolute links inside content
    if (/href="https?:/.test(p.content)) problems.push('absolute http link inside content');
    // structure requirements
    const h3Count = (p.content.match(/<h3>/g) || []).length;
    if (h3Count < 4 || h3Count > 6) problems.push(`FAQ h3 count ${h3Count} (need 4-6)`);
    if (!p.content.includes('<table>')) problems.push('no <table> in content');
    if (!p.content.includes('<ul>')) problems.push('no checklist <ul> in content');

    const status = problems.length === 0 ? 'OK' : 'FAIL';
    if (problems.length > 0) allValid = false;
    console.log(
      `${status}  ${p.slug}  | words=${words} rt=${rt} len=${p.content.length} tags=${tagCount} title=${p.title.length} exc=${p.excerpt.length} mT=${p.metaTitle.length} mD=${p.metaDescription.length} related=${related.length} h3=${h3Count}`
    );
    for (const pr of problems) console.log(`      -> ${pr}`);
  }

  if (!allValid) {
    console.log('\nPre-flight FAILED — no DB writes performed. Fix issues above and re-run.');
    process.exit(1);
  }

  // ---------- 2. Update (only these 6 slugs) ----------
  console.log('\n=== UPDATING POSTS ===');
  for (const p of posts) {
    const cur = origBySlug.get(p.slug)!;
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
    const statusBefore = origBySlug.get(p.slug)!.status;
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
    `\n${allPass ? 'ALL CHECKS PASSED ✔' : 'SOME CHECKS FAILED ✘'} — updated exactly 6 slugs: ${posts.map((p) => p.slug).join(', ')}`
  );
  if (!allPass) process.exit(1);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
