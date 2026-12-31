import { db } from '../lib/db'
async function main() {
  const b = await (db as any).blogPost.findUnique({ where: { slug: 'rental-accounting-software-1405' } })
  const c = b.content as string
  console.log('WORDS:', c.split(/\s+/).length)
  // Check if it's generic accounting or rental-specific
  const generic = (c.match(/نرم‌افزار حسابداری (خودتان|سازمانی|شرکت)/g) || []).length
  const rentalMentions = (c.match(/اجاره/g) || []).length
  console.log('rental mentions:', rentalMentions, '| generic accounting patterns:', generic)
  console.log('--- first 500 chars ---')
  console.log(c.slice(0, 500))
}
main().then(() => process.exit(0)).catch(e => { console.error('ERR:', e.message); process.exit(1) })
