import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
async function main() {
  const sched = await db.blogPost.findMany({
    where: { status: "SCHEDULED" },
    orderBy: { scheduledPublishAt: "asc" },
    select: { id: true, title: true, scheduledPublishAt: true, scheduleOrder: true, slug: true },
  });
  console.log("SCHEDULED count:", sched.length);
  for (const s of sched.slice(0, 30)) {
    console.log(s.scheduledPublishAt?.toISOString(), "| order:", s.scheduleOrder, "|", s.title.slice(0, 40));
  }
  const drafts = await db.blogPost.count({ where: { status: "DRAFT" } });
  const pubs = await db.blogPost.count({ where: { status: "PUBLISHED" } });
  console.log("DRAFT:", drafts, "PUBLISHED:", pubs);
}
main().finally(() => db.$disconnect());
