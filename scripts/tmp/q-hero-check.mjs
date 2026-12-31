import { PrismaClient } from '@prisma/client'
const db = new PrismaClient()
const row = await db.systemSettings.findUnique({ where: { key: 'hero_media' } })
console.log('prisma sees:', row ? row.value.slice(0, 120) : null)
const c = await db.blogPost.count()
console.log('posts:', c)
await db.$disconnect()
