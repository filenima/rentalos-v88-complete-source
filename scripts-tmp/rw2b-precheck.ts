import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

const SLUGS = [
  'ceo-monthly-reports-guide',
  'profit-and-loss-statement-guide',
  'nav-calculator-guide',
  'prepaid-expenses-accounting',
  'owners-equity-drawings',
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
    } catch {}
    console.log(`\n--- ${slug}`);
    console.log(`  status=${p.status} | category="${p.category}" | readingTime=${p.readingTime}`);
    console.log(`  canonicalUrl=${JSON.stringify(p.canonicalUrl)}`);
    console.log(`  title=${p.title}`);
    console.log(`  contentLen=${p.content.length} | coverImage=${p.coverImage}`);
    console.log(`  tags(${tags.length})=${JSON.stringify(tags)}`);
    console.log(`  clusterTags=${JSON.stringify(tags.filter((t) => t.startsWith('cluster:')))}`);
  }
  await prisma.$disconnect();
}
main();
