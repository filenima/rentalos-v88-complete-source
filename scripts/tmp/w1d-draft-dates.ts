import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
async function main() {
  const drafts = await db.blogPost.findMany({
    where: { status: "DRAFT", scheduledPublishAt: { not: null } },
    orderBy: { scheduledPublishAt: "asc" },
    select: { scheduledPublishAt: true, scheduleOrder: true, title: true },
  });
  console.log("DRAFT with slot:", drafts.length);
  if (drafts.length) {
    console.log("first:", drafts[0].scheduledPublishAt?.toISOString(), "| last:", drafts[drafts.length-1].scheduledPublishAt?.toISOString());
    // histogram by month
    const byMonth: Record<string, number> = {};
    for (const d of drafts) {
      const k = d.scheduledPublishAt!.toISOString().slice(0, 7);
      byMonth[k] = (byMonth[k] || 0) + 1;
    }
    console.log("by month:", JSON.stringify(byMonth));
  }
  const noSlot = await db.blogPost.count({ where: { status: "DRAFT", scheduledPublishAt: null } });
  console.log("DRAFT without slot:", noSlot);
}
main().finally(() => db.$disconnect());
