import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
async function main() {
  const rows = await prisma.blogPost.findMany({
    where: { slug: { in: ['markup-vs-margin', 'customer-lifetime-value-guide', 'psychological-prricing', 'psychological-pricing-techniques'] } },
    select: { slug: true, status: true, scheduledPublishAt: true, updatedAt: true },
  });
  for (const r of rows) console.log(`${r.slug} | status=${r.status} | sched=${r.scheduledPublishAt?.toISOString() ?? 'null'} | updated=${r.updatedAt.toISOString()}`);
}
main().finally(() => prisma.$disconnect());
