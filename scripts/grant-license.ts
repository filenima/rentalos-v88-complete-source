/* Grant the admin tenant a permanent enterprise license */
import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "crypto";

const db = new PrismaClient();

async function main() {
  const user = await db.user.findUnique({ where: { username: "admin" } });
  if (!user) throw new Error("admin user not found");
  const tenantId = user.tenantId;

  const existing = await db.license.findFirst({
    where: { tenantId, status: "ACTIVE" },
  });
  if (existing) {
    console.log("active license already exists:", existing.id, existing.plan);
    return;
  }

  const key = `RENTAL-OWNER-${randomBytes(8).toString("hex").toUpperCase()}`;
  const license = await db.license.create({
    data: {
      key,
      keyHash: createHash("sha256").update(key).digest("hex"),
      tenantId,
      plan: "enterprise",
      maxUsers: 100,
      maxInvoices: 100000,
      maxWarehouses: 100,
      features: "[]",
      status: "ACTIVE",
      source: "purchase",
      // endDate far future (year 2125)
      endDate: new Date("2125-01-01T00:00:00.000Z"),
    },
  });
  console.log("license created:", license.id, "plan:", license.plan, "endDate:", license.endDate);
  console.log("DONE");
}

main()
  .catch((e) => { console.error("FAILED:", e); process.exit(1); })
  .finally(() => db.$disconnect());
