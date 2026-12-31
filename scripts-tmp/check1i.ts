import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
async function main() {
  const groups = await prisma.blogPost.groupBy({ by: ['category'], _count: { _all: true } });
  console.log('=== CATEGORIES ===');
  for (const g of groups) console.log(`  ${g.category} -> ${g._count._all}`);
  const slugs = ['multi-product-break-even-analysis', 'product-profitability-analysis', 'opportunity-cost-guide'];
  const rows = await prisma.blogPost.findMany({ where: { slug: { in: slugs } }, select: { slug: true, status: true, title: true, category: true, tags: true, canonicalUrl: true, readingTime: true, publishedAt: true } });
  console.log('\n=== TARGET POSTS (BEFORE) ===');
  for (const s of slugs) {
    const r = rows.find(x => x.slug === s);
    if (!r) { console.log(`${s}: NOT FOUND`); continue; }
    console.log(`slug=${r.slug}\n  status=${r.status} category=${r.category} rt=${r.readingTime} publishedAt=${r.publishedAt?.toISOString() ?? 'NULL'}\n  title=${r.title}\n  tags=${r.tags}\n  canonicalUrl=${r.canonicalUrl ?? 'NULL'}`);
  }
}
main().catch(e => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
