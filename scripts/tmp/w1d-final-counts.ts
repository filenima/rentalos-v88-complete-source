import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
async function main() {
  const g = await db.blogPost.groupBy({ by: ["status"], _count: { _all: true } });
  console.log(g.map(x => `${x.status}=${x._count._all}`).join(" | "));
}
main().finally(() => db.$disconnect());
