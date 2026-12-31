import { db } from '../lib/db'
async function main() {
  const count = await (db as any).siteReview.count()
  console.log('SITE REVIEWS:', count)
  const rows = await (db as any).siteReview.findMany({ take: 3, orderBy: { createdAt: 'desc' } })
  console.log(JSON.stringify(rows.map((r:any)=>({name:r.name, rating:r.rating, approved:(r as any).approved})), null, 1))
  const models = ['siteSetting','siteMeta','landingSection','mediaAsset','siteTheme']
  for (const m of models) { try { const c = await (db as any)[m].count(); console.log(m+':', c) } catch { console.log(m+': NO MODEL') } }
}
main().then(() => process.exit(0)).catch(e => { console.error('ERR:', e.message); process.exit(1) })
