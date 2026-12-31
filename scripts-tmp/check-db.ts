import { db } from '../lib/db'
async function main() {
  const total = await (db as any).blogPost.count()
  const published = await (db as any).blogPost.count({ where: { status: 'PUBLISHED' } })
  const draft = await (db as any).blogPost.count({ where: { status: 'DRAFT' } })
  console.log('TOTAL BLOGS:', total, '| PUBLISHED:', published, '| DRAFT:', draft)
  const accounting = await (db as any).blogPost.count({ where: { OR: [ { title: { contains: 'حسابداری' } }, { content: { contains: 'نرم افزار حسابداری' } } ] } })
  console.log('ACCOUNTING-RELATED:', accounting)
  const blogs = await (db as any).blogPost.findMany({ select: { id: true, slug: true, title: true, status: true }, take: 3, orderBy: { id: 'desc' } })
  console.log('SAMPLE:', JSON.stringify(blogs).slice(0, 500))
  try { const c = await (db as any).cityPage.count(); console.log('CITYPAGES:', c) } catch(e){ console.log('CITYPAGES: NO MODEL') }
  try { const c = await (db as any).siteTheme.count(); console.log('THEMES:', c) } catch(e){ console.log('THEMES: NO MODEL') }
  try { const c = await (db as any).customerReview.count(); console.log('REVIEWS:', c) } catch(e){ console.log('REVIEWS: NO MODEL') }
  try { const c = await (db as any).siteSetting.count(); console.log('SETTINGS:', c) } catch(e){ console.log('SETTINGS: NO MODEL') }
  try { const c = await (db as any).mediaAsset.count(); console.log('MEDIA:', c) } catch(e){ console.log('MEDIA: NO MODEL') }
  try { const c = await (db as any).user.count(); console.log('USERS:', c) } catch(e){ console.log('USERS: NO MODEL') }
}
main().then(() => process.exit(0)).catch(e => { console.error('ERR:', e.message); process.exit(1) })
