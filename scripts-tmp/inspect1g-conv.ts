import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  // previously rewritten batch posts (1f) to see tag conventions
  const slugs = [
    'inventory-abc-analysis',
    'aging-report-guide',
    'trial-balance-guide',
    'break-even-analysis-guide',
    'cash-flow-vs-profit',
  ];
  const posts = await prisma.blogPost.findMany({ where: { slug: { in: slugs } }, select: { slug: true, tags: true, category: true, coverImage: true, readingTime: true, canonicalUrl: true } });
  for (const p of posts) {
    let tags: string[] = [];
    try { tags = JSON.parse(p.tags ?? '[]'); } catch { /* */ }
    console.log(`${p.slug}\n  cat=${p.category} | cover=${p.coverImage} | rt=${p.readingTime}\n  tags(${tags.length})=${JSON.stringify(tags)}`);
  }
}
main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
