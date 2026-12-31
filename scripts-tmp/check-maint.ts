import { PrismaClient } from '@prisma/client';
const db = new PrismaClient();
async function main() {
  const posts = await db.blogPost.findMany({ where: { slug: { contains: 'maintenance' } }, select: { slug: true, status: true } });
  posts.forEach(p => console.log(p.slug, '|', p.status));
  const all = await db.blogPost.findMany({ where: { status: 'PUBLISHED' }, select: { slug: true } });
  console.log('maintenance-qr exists?', all.some(p => p.slug === 'rental-maintenance-workflow'));
  const util = all.find(p => p.slug === 'fleet-utilization-optimization');
  console.log('fleet-utilization-optimization:', !!util);
  await db.$disconnect();
}
main();
