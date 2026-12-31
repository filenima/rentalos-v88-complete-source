import { PrismaClient } from '@prisma/client'
const db = new PrismaClient()
const rows = await db.systemSettings.findMany({ where: { key: { startsWith: 'branding_' } }, select: { key: true, value: true } })
for (const r of rows) console.log(r.key, '=', r.value.slice(0, 60))
await db.$disconnect()
