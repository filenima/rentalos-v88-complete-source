import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
async function main() {
  const now = new Date();
  const drafts = await db.blogPost.findMany({
    where: { status: "DRAFT" },
    select: { scheduledPublishAt: true, scheduleOrder: true },
  });
  const past = drafts.filter(d => d.scheduledPublishAt && d.scheduledPublishAt < now);
  const future = drafts.filter(d => d.scheduledPublishAt && d.scheduledPublishAt >= now);
  const none = drafts.filter(d => !d.scheduledPublishAt);
  console.log("drafts total:", drafts.length, "| past-due:", past.length, "| future:", future.length, "| no-date:", none.length);
  if (future.length) {
    console.log("future draft range:", future.map(d=>d.scheduledPublishAt!.toISOString()).sort()[0], "→", future.map(d=>d.scheduledPublishAt!.toISOString()).sort().slice(-1)[0]);
  }
  if (past.length) {
    console.log("past-due draft earliest:", past.map(d=>d.scheduledPublishAt!.toISOString()).sort()[0]);
  }
  // check settings
  const settings = await db.systemSettings.findMany({ where: { key: { contains: "blog" } } });
  console.log("blog settings:", JSON.stringify(settings));
}
main().finally(() => db.$disconnect());
