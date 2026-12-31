import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
async function main() {
  const g = await db.blogPost.groupBy({ by: ["status"], _count: { _all: true } });
  console.log(JSON.stringify(g));
  const total = await db.blogPost.count();
  console.log("total:", total);
  const sample = await db.blogPost.findMany({ take: 3, select: { id: true, title: true, status: true, category: true, slug: true, updatedAt: true } });
  console.log(JSON.stringify(sample, null, 1));
}
main().finally(() => db.$disconnect());
