import { db } from '../lib/db'
async function main() {
  const blogs = await (db as any).blogPost.findMany({ select: { id: true, slug: true, title: true, content: true, category: true, metaTitle: true, metaDescription: true, focusKeyword: true, canonicalUrl: true, ogImage: true } })
  const lengths = blogs.map((b: any) => ({ slug: b.slug, title: b.title, words: (b.content || '').split(/\s+/).length, category: b.category, hasMeta: !!b.metaTitle && !!b.metaDescription, hasKw: !!b.focusKeyword, hasOg: !!b.ogImage }))
  const sorted = [...lengths].sort((a, b) => a.words - b.words)
  console.log('TOTAL:', lengths.length)
  console.log('MEDIAN WORDS:', sorted[Math.floor(sorted.length/2)].words)
  console.log('MIN:', sorted[0].words, 'MAX:', sorted[sorted.length-1].words)
  console.log('UNDER 800 WORDS:', lengths.filter(l => l.words < 800).length)
  console.log('UNDER 1500:', lengths.filter(l => l.words < 1500).length)
  console.log('OVER 3000 (pillar):', lengths.filter(l => l.words >= 3000).length)
  console.log('OVER 5000 (super pillar):', lengths.filter(l => l.words >= 5000).length)
  console.log('MISSING META:', lengths.filter(l => !l.hasMeta).length)
  console.log('MISSING KEYWORD:', lengths.filter(l => !l.hasKw).length)
  console.log('MISSING OG:', lengths.filter(l => !l.hasOg).length)
  const cats: Record<string, number> = {}
  blogs.forEach((b: any) => { cats[b.category] = (cats[b.category] || 0) + 1 })
  console.log('CATEGORIES:', JSON.stringify(cats))
  // accounting suspects
  const suspects = blogs.filter((b: any) => /حسابداری|اکسل حسابد|نرم افزار حساب/.test(b.title) || /نرم افزار حسابداری/.test(b.content || ''))
  console.log('ACCOUNTING SUSPECTS:', suspects.length)
  suspects.forEach((s: any) => console.log(' -', s.slug, '|', s.title.slice(0, 60)))
}
main().then(() => process.exit(0)).catch(e => { console.error('ERR:', e.message); process.exit(1) })
