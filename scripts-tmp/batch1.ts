/**
 * Batch 1 — Rewrite 9 accounting-specific blog posts into rental-equipment posts.
 * Usage: cd /home/z/my-project && bun scripts-tmp/batch1.ts
 *
 * - Keeps slug + status unchanged (statuses recorded before update).
 * - Rewrites: title, excerpt, content, coverImage, category, metaTitle, metaDescription,
 *   tags, readingTime (round(words/220), min 9), canonicalUrl (set if null/empty).
 */
import { PrismaClient } from '@prisma/client';
import { post as p1 } from './posts/post-01-kardex';
import { post as p2 } from './posts/post-02-price-vat';
import { post as p3 } from './posts/post-03-valuation';
import { post as p4 } from './posts/post-04-loan';
import { post as p5 } from './posts/post-05-invoice';
import { post as p6 } from './posts/post-06-cogs';
import { post as p7 } from './posts/post-07-separation';
import { post as p8 } from './posts/post-08-bad-debt';
import { post as p9 } from './posts/post-09-returns';

const prisma = new PrismaClient();

const posts = [p1, p2, p3, p4, p5, p6, p7, p8, p9];

const FORBIDDEN = ['مغازه', 'فروشگاه', 'پاوربانک', 'کاسب', 'ofoghplus'];
const VALID_CATEGORIES = new Set([
  'مدیریت اجاره',
  'مالی و مالیات',
  'اجاره تجهیزات',
  'قرارداد و حقوق',
  'آموزش',
  'بازاریابی و رشد',
  'طراحی سایت',
]);
const VALID_COVERS = new Set([
  '/images/rental-generator.avif',
  '/images/rental-construction.avif',
  '/images/rental-contract-sign.avif',
  '/images/rental-maintenance.avif',
  '/images/inventory-warehouse.avif',
  '/images/invoice-management.avif',
  '/images/rental-equipment-yard.avif',
  '/images/rental-logistics.avif',
  '/images/rental-hero-fleet.avif',
  '/images/rental-asset-roi.avif',
]);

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
  console.log('=== BATCH 1: pre-flight validation ===\n');
  let allValid = true;

  for (const p of posts) {
    const problems: string[] = [];
    const words = countWords(p.content);
    const rt = readingTime(words);
    const tagCount = p.tags.length;

    if (!p.title || p.title.length > 70) problems.push(`title length ${p.title.length} > 70`);
    if (!p.excerpt || p.excerpt.length < 150 || p.excerpt.length > 200) problems.push(`excerpt length ${p.excerpt.length} (need 150-200)`);
    if (!p.metaTitle || p.metaTitle.length > 60) problems.push(`metaTitle length ${p.metaTitle.length} > 60`);
    if (!p.metaDescription || p.metaDescription.length > 155) problems.push(`metaDescription length ${p.metaDescription.length} > 155`);
    if (tagCount < 6 || tagCount > 9) problems.push(`tags count ${tagCount} (need 6-9)`);
    if (p.content.length <= 12000) problems.push(`content length ${p.content.length} <= 12000`);
    if (words < 3000) problems.push(`words ${words} < 3000`);
    if (!VALID_CATEGORIES.has(p.category)) problems.push(`category "${p.category}" not in valid set`);
    if (!VALID_COVERS.has(p.coverImage)) problems.push(`coverImage "${p.coverImage}" not in allowed list`);
    for (const w of FORBIDDEN) {
      if (p.content.includes(w) || p.title.includes(w) || p.excerpt.includes(w) || p.metaTitle.includes(w) || p.metaDescription.includes(w)) {
        problems.push(`forbidden word "${w}" found`);
      }
    }
    if (p.keepEducationCluster && !p.tags.includes('cluster:education')) problems.push('keepEducationCluster=true but no cluster:education tag');
    if (!p.keepEducationCluster && p.tags.includes('cluster:education')) problems.push('keepEducationCluster=false but cluster:education present');

    const status = problems.length === 0 ? 'OK' : 'FAIL';
    if (problems.length > 0) allValid = false;
    console.log(
      `${status}  ${p.slug}  | words=${words} rt=${rt} len=${p.content.length} tags=${tagCount} title=${p.title.length} exc=${p.excerpt.length} mT=${p.metaTitle.length} mD=${p.metaDescription.length}`
    );
    for (const pr of problems) console.log(`      -> ${pr}`);
  }

  if (!allValid) {
    console.log('\nPre-flight FAILED — no DB writes performed. Fix issues above and re-run.');
    process.exit(1);
  }

  console.log('\n=== Statuses recorded BEFORE update (will be preserved) ===');
  const existing = await prisma.blogPost.findMany({
    where: { slug: { in: posts.map((p) => p.slug) } },
    select: { slug: true, status: true, canonicalUrl: true, tags: true },
  });
  const bySlug = new Map(existing.map((e) => [e.slug, e]));
  for (const p of posts) {
    const cur = bySlug.get(p.slug);
    if (!cur) {
      console.log(`MISSING: ${p.slug} not found in DB!`);
      process.exit(1);
    }
    console.log(`${p.slug}: status=${cur.status} canonicalUrl=${cur.canonicalUrl ?? 'NULL'} oldTags=${cur.tags}`);
  }

  console.log('\n=== Updating posts ===');
  for (const p of posts) {
    const cur = bySlug.get(p.slug)!;
    const words = countWords(p.content);
    const rt = readingTime(words);
    const canonicalUrl = cur.canonicalUrl && cur.canonicalUrl.trim() !== '' ? cur.canonicalUrl : `https://ren.ofoghplus.ir/blog/${p.slug}`;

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
        status: cur.status, // keep unchanged
      },
    });
    console.log(`UPDATED ${p.slug} | status=${cur.status} (kept) | rt=${rt} | words=${words} | canonical=${canonicalUrl}`);
  }

  console.log('\nAll 9 posts updated successfully.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
