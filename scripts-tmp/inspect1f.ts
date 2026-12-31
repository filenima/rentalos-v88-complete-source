import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  const cats = await prisma.blogPost.groupBy({ by: ['category'], _count: { _all: true } });
  console.log('=== CATEGORIES (groupBy) ===');
  for (const c of cats) console.log(`${c.category} -> ${c._count._all}`);

  const slugs = ['reading-dashboards-guide', 'inventory-abc-analysis', 'why-balances-dont-match'];
  console.log('\n=== TARGET POSTS ===');
  for (const slug of slugs) {
    const p = await prisma.blogPost.findUnique({ where: { slug } });
    if (!p) { console.log(`MISSING: ${slug}`); continue; }
    console.log('---');
    console.log(`slug: ${p.slug}`);
    console.log(`status: ${p.status}`);
    console.log(`title: ${p.title}`);
    console.log(`category: ${p.category}`);
    console.log(`coverImage: ${p.coverImage}`);
    console.log(`canonicalUrl: ${p.canonicalUrl}`);
    console.log(`tags: ${p.tags}`);
    console.log(`readingTime: ${p.readingTime}`);
    console.log(`contentLen: ${p.content.length}`);
    console.log(`excerpt: ${p.excerpt}`);
    console.log(`metaTitle: ${p.metaTitle}`);
    console.log(`metaDescription: ${p.metaDescription}`);
  }

  // related slugs for internal links
  const rel = await prisma.blogPost.findMany({
    where: { slug: { in: ['rental-deposit-check-tracking', 'generator-rental-software'] } },
    select: { slug: true, status: true },
  });
  console.log('\n=== RELATED POSTS ===');
  console.log(JSON.stringify(rel));
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
