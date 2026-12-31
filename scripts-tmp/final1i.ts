import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
async function main() {
  const total = await prisma.blogPost.count();
  console.log(`Total blog posts in DB: ${total}`);
  const rows = await prisma.blogPost.findMany({
    where: { slug: { in: ['multi-product-break-even-analysis', 'product-profitability-analysis', 'opportunity-cost-guide'] } },
    select: { slug: true, status: true, publishedAt: true, title: true, tags: true },
  });
  for (const r of rows) {
    console.log(`${r.slug} | status=${r.status} | publishedAt=${r.publishedAt?.toISOString() ?? 'NULL'}`);
    console.log(`  title=${r.title}`);
    console.log(`  tags=${r.tags}`);
  }
}
main().catch(e => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
