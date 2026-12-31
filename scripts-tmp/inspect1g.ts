import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  const groups = await prisma.blogPost.groupBy({ by: ['category'], _count: { _all: true } });
  console.log('=== CATEGORIES in DB (groupBy) ===');
  for (const g of groups) console.log(`  "${g.category}" -> ${g._count._all} posts`);

  const slugs = ['markup-vs-margin', 'customer-lifetime-value-guide', 'psychological-pricing-techniques'];
  const posts = await prisma.blogPost.findMany({ where: { slug: { in: slugs } } });
  console.log('\n=== TARGET POSTS CURRENT STATE ===');
  for (const s of slugs) {
    const p = posts.find((x) => x.slug === s);
    if (!p) {
      console.log(`MISSING: ${s}`);
      continue;
    }
    let tags: string[] = [];
    try { tags = JSON.parse(p.tags ?? '[]'); } catch { /* ignore */ }
    console.log(`--- ${p.slug} ---`);
    console.log(`  status=${p.status} | publishedAt=${p.publishedAt?.toISOString() ?? 'NULL'}`);
    console.log(`  title(${p.title.length})=${p.title}`);
    console.log(`  category=${p.category} | coverImage=${p.coverImage}`);
    console.log(`  contentLen=${p.content.length} | readingTime=${p.readingTime}`);
    console.log(`  canonicalUrl=${p.canonicalUrl ?? 'NULL'}`);
    console.log(`  tags(${tags.length})=${JSON.stringify(tags)}`);
    console.log(`  excerptLen=${p.excerpt?.length ?? 0}`);
    console.log(`  metaTitle=${p.metaTitle ?? 'NULL'} (${p.metaTitle?.length ?? 0})`);
    console.log(`  metaDescription=${p.metaDescription ?? 'NULL'} (${p.metaDescription?.length ?? 0})`);
  }

  // check cover images exist in /public
  const covers = ['/images/rental-generator.avif', '/images/crm-customers.avif', '/images/rental-event.avif'];
  console.log('\n=== RELATED SLUGS EXIST? ===');
  const related = await prisma.blogPost.findMany({
    where: { slug: { in: ['rental-deposit-check-tracking', 'generator-rental-software'] } },
    select: { slug: true, status: true },
  });
  for (const r of related) console.log(`  ${r.slug} -> status=${r.status}`);
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
