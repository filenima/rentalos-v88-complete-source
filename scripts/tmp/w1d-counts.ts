import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
async function main() {
  const groups = await db.blogPost.groupBy({ by: ["status"], _count: { _all: true } });
  console.log("status counts:", JSON.stringify(groups.map(g => ({ s: g.status, n: g._count._all }))));
  const sched = await db.blogPost.findMany({
    where: { status: "SCHEDULED" },
    select: { id: true, slug: true, scheduledPublishAt: true, scheduleOrder: true, title: true },
    orderBy: { scheduledPublishAt: "asc" },
  });
  console.log("scheduled:", sched.length);
  console.log("first:", JSON.stringify(sched.slice(0, 3).map(p => ({ slug: p.slug, at: p.scheduledPublishAt, ord: p.scheduleOrder }))));
  console.log("last:", JSON.stringify(sched.slice(-2).map(p => ({ slug: p.slug, at: p.scheduledPublishAt, ord: p.scheduleOrder }))));
  const past = sched.filter(p => p.scheduledPublishAt && p.scheduledPublishAt.getTime() < Date.now());
  console.log("already-past scheduled:", past.length);
  const draftsWithOrder = await db.blogPost.count({ where: { status: "DRAFT", scheduleOrder: { not: null } } });
  console.log("drafts with scheduleOrder:", draftsWithOrder);
  const draftSched = await db.blogPost.count({ where: { status: "DRAFT", scheduledPublishAt: { not: null } } });
  console.log("drafts with scheduledPublishAt:", draftSched);
}
main().finally(() => db.$disconnect());
