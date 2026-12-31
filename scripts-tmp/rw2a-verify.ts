/** Independent post-update verification for batch 2a */
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
const slugs = [
  'smart-inventory-management-guide',
  'management-dashboard-reports-guide',
  'goods-turnover-rate',
  'cash-conversion-cycle-guide',
  'npv-net-present-value-guide',
  'revenue-recognition-guide',
];
async function main() {
  console.log('slug | status | contentLen>12000 | no-ofoghplus-in-content | tags | readingTime>=9 | no-مغازه/فروشگاه/حسابداری-افق | PASS');
  let all = true;
  for (const s of slugs) {
    const r = await prisma.blogPost.findUnique({ where: { slug: s } });
    if (!r) { console.log(`${s} | NOT FOUND | FAIL`); all = false; continue; }
    let tags = -1; try { tags = JSON.parse(r.tags ?? '[]').length; } catch {}
    const lenOk = r.content.length > 12000;
    const ofogh = r.content.toLowerCase().includes('ofoghplus');
    const badCtx = ['مغازه', 'فروشگاه', 'حسابداری افق'].some((w) => r.content.includes(w));
    const rtOk = r.readingTime >= 9;
    const statusOk = r.status === 'PUBLISHED' && !!r.publishedAt;
    const pass = lenOk && !ofogh && tags >= 6 && tags <= 9 && rtOk && !badCtx && statusOk;
    if (!pass) all = false;
    console.log(`${s} | ${r.status}${statusOk ? '' : '(pubDate-missing!)'} | len=${r.content.length}(${lenOk ? 'PASS' : 'FAIL'}) | ofoghplus=${ofogh ? 'FOUND' : 'none'}(${ofogh ? 'FAIL' : 'PASS'}) | tags=${tags}(${tags >= 6 && tags <= 9 ? 'PASS' : 'FAIL'}) | rt=${r.readingTime}(${rtOk ? 'PASS' : 'FAIL'}) | badCtx=${badCtx ? 'FOUND' : 'none'}(${badCtx ? 'FAIL' : 'PASS'}) | ${pass ? 'PASS' : 'FAIL'}`);
  }
  console.log(all ? '\nALL 6 POSTS PASS ✔' : '\nFAILURES DETECTED ✘');
  if (!all) process.exit(1);
}
main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
