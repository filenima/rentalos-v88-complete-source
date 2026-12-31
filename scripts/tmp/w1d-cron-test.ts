import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
async function main() {
  const mode = process.argv[2];
  const post = await db.blogPost.findUnique({ where: { slug: "dental-clinic-accounting" } });
  if (!post) { console.log("NOT FOUND"); return; }
  if (mode === "backdate") {
    await db.blogPost.update({ where: { id: post.id }, data: { scheduledPublishAt: new Date(Date.now() - 60_000) } });
    console.log("backdated:", post.slug);
  } else if (mode === "restore") {
    await db.blogPost.update({ where: { id: post.id }, data: { status: "SCHEDULED", scheduledPublishAt: new Date("2026-12-01T05:30:00.000Z"), scheduleOrder: 25, publishedAt: null } });
    console.log("restored:", post.slug);
  }
  console.log("state:", post.status, post.scheduledPublishAt);
}
main().finally(() => db.$disconnect());
