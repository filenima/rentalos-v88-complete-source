import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  const posts = await prisma.blogPost.findMany({
    where: { OR: [{ title: { contains: 'قیمت‌گذاری' } }, { title: { contains: 'قیمت گذاری' } }] },
    select: { slug: true, title: true, category: true, status: true },
    take: 25,
  });
  for (const p of posts) console.log(`${p.category} | ${p.slug} | ${p.title}`);
  console.log('\n--- CLV/مشتری related ---');
  const clv = await prisma.blogPost.findMany({
    where: { OR: [{ title: { contains: 'طول عمر مشتری' } }, { title: { contains: 'مشتری' } }] },
    select: { slug: true, title: true, category: true },
    take: 15,
  });
  for (const p of clv) console.log(`${p.category} | ${p.slug} | ${p.title}`);
}
main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
