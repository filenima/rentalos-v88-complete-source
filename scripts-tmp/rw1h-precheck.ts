import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
async function main() {
  const groups = await prisma.blogPost.groupBy({ by: ['category'], _count: { _all: true } });
  console.log('=== CATEGORIES in DB (groupBy) ===');
  for (const g of groups) console.log(`  "${g.category}" -> ${g._count._all} posts`);

  const slugs = ['food-cost-calculator-guide', 'financial-ratios-guide', 'financial-kpi-dashboard-guide'];
  const rows = await prisma.blogPost.findMany({
    where: { slug: { in: slugs } },
    select: { slug: true, status: true, title: true, category: true, tags: true, canonicalUrl: true, publishedAt: true, content: true, coverImage: true },
  });
  console.log('\n=== CURRENT STATE OF 3 TARGET POSTS ===');
  for (const s of slugs) {
    const r = rows.find((x) => x.slug === s);
    if (!r) { console.log(`${s}: NOT FOUND`); continue; }
    let tags: string[] = [];
    try { tags = JSON.parse(r.tags ?? '[]'); } catch {}
    console.log(`\n--- ${r.slug}`);
    console.log(`  status=${r.status} | category="${r.category}" | publishedAt=${r.publishedAt?.toISOString() ?? 'NULL'}`);
    console.log(`  title=${r.title}`);
    console.log(`  canonicalUrl=${r.canonicalUrl ?? 'NULL'} | coverImage=${r.coverImage ?? 'NULL'}`);
    console.log(`  contentLen=${r.content.length}`);
    console.log(`  tags(${tags.length})=${JSON.stringify(tags)}`);
    console.log(`  hasClusterEducation=${tags.includes('cluster:education')}`);
  }
  const total = await prisma.blogPost.count();
  console.log(`\nTotal blog posts: ${total}`);
}
main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
