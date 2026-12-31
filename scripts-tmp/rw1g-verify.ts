import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  // 1. Confirm only our 3 posts were touched (updatedAt in last 15 min)
  const since = new Date(Date.now() - 15 * 60 * 1000);
  const recent = await prisma.blogPost.findMany({
    where: { updatedAt: { gte: since } },
    select: { slug: true, updatedAt: true, status: true, category: true, coverImage: true, canonicalUrl: true },
  });
  console.log(`=== POSTS UPDATED IN LAST 15 MIN: ${recent.length} ===`);
  for (const r of recent)
    console.log(`  ${r.slug} | ${r.status} | ${r.category} | ${r.coverImage} | ${r.canonicalUrl}`);

  // 2. Full state of the 3 target posts
  const slugs = ['markup-vs-margin', 'customer-lifetime-value-guide', 'psychological-pricing-techniques'];
  const rows = await prisma.blogPost.findMany({ where: { slug: { in: slugs } } });
  console.log('\n=== FINAL STORED STATE ===');
  for (const s of slugs) {
    const p = rows.find((x) => x.slug === s)!;
    let tags: string[] = [];
    try { tags = JSON.parse(p.tags ?? '[]'); } catch { /* */ }
    const text = p.content.replace(/<[^>]*>/g, ' ');
    const asciiDigits = (text.match(/[0-9]/g) ?? []).length;
    console.log(`--- ${p.slug} ---`);
    console.log(`  title(${p.title.length}): ${p.title}`);
    console.log(`  status=${p.status} | category=${p.category} | cover=${p.coverImage} | rt=${p.readingTime}`);
    console.log(`  contentLen=${p.content.length} | words=${text.split(/\s+/).filter(Boolean).length} | asciiDigits=${asciiDigits}`);
    console.log(`  metaTitle(${p.metaTitle?.length}): ${p.metaTitle}`);
    console.log(`  metaDescription(${p.metaDescription?.length}): ${p.metaDescription}`);
    console.log(`  canonical=${p.canonicalUrl}`);
    console.log(`  tags(${tags.length}): ${tags.join(' | ')}`);
    console.log(`  links: features=${p.content.includes('href="/features"')} pricing=${p.content.includes('href="/pricing"')} deposit=${p.content.includes('/blog/rental-deposit-check-tracking')} generator=${p.content.includes('/blog/generator-rental-software')}`);
    console.log(`  structure: tables=${(p.content.match(/<table>/g) ?? []).length} ul=${(p.content.match(/<ul>/g) ?? []).length} h2=${(p.content.match(/<h2>/g) ?? []).length} h3=${(p.content.match(/<h3>/g) ?? []).length}`);
  }
  const total = await prisma.blogPost.count();
  console.log(`\nTotal BlogPost count: ${total}`);
}
main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
