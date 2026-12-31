import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  const count = async (mins: number) => {
    const since = new Date(Date.now() - mins * 60 * 1000);
    return prisma.blogPost.count({ where: { updatedAt: { gte: since } } });
  };
  console.log('t0: last 2min =', await count(2), '| last 5min =', await count(5), '| last 15min =', await count(15));
  await new Promise((r) => setTimeout(r, 30000));
  console.log('t+30s: last 2min =', await count(2), '| last 5min =', await count(5), '| last 15min =', await count(15));
}
main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
