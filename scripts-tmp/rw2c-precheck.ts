/**
 * Pre-check for batch 2c: verify the 6 slugs exist, record statuses, tags (cluster tags),
 * canonicalUrls, and list DB categories via groupBy.
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const SLUGS = [
  'cost-behavior-fixed-variable',
  'machinery-depreciation-guide',
  'sensitivity-analysis-guide',
  'petty-cash-management',
  'rental-e-invoice-guide',
  'rental-company-taxes-guide',
];

async function main() {
  const groups = await prisma.blogPost.groupBy({ by: ['category'], _count: { _all: true } });
  console.log('=== CATEGORIES in DB (groupBy) ===');
  for (const g of groups) console.log(`  "${g.category}" -> ${g._count._all} posts`);

  console.log('\n=== TARGET POSTS (current state) ===');
  for (const slug of SLUGS) {
    const p = await prisma.blogPost.findUnique({ where: { slug } });
    if (!p) {
      console.log(`MISSING: ${slug}`);
      continue;
    }
    let tags: string[] = [];
    try {
      tags = JSON.parse(p.tags ?? '[]');
    } catch {
      tags = [];
    }
    console.log('---');
    console.log(`slug: ${p.slug}`);
    console.log(`status: ${p.status}`);
    console.log(`category: ${p.category}`);
    console.log(`title: ${p.title}`);
    console.log(`titleLen: ${p.title.length} | contentLen: ${p.content.length} | readingTime: ${p.readingTime}`);
    console.log(`coverImage: ${p.coverImage}`);
    console.log(`canonicalUrl: ${p.canonicalUrl}`);
    console.log(`publishedAt: ${p.publishedAt}`);
    console.log(`tags (${tags.length}): ${JSON.stringify(tags)}`);
    console.log(`mentionsOfoghplus: content=${p.content.includes('ofoghplus')} excerpt=${(p.excerpt ?? '').includes('ofoghplus')} meta=${(p.metaTitle ?? '').includes('ofoghplus')}/${(p.metaDescription ?? '').includes('ofoghplus')}`);
  }

  const total = await prisma.blogPost.count();
  console.log(`\nTotal blog posts in DB: ${total}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
