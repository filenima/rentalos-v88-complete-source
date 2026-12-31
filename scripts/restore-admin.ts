/* One-off recovery: recreate admin user + tenant + owner key after DB rebuild */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { randomBytes } from "crypto";

const db = new PrismaClient();

async function main() {
  // 1) Tenant
  let tenant = await db.tenant.findFirst({ where: { name: "Rental" } });
  if (!tenant) {
    tenant = await db.tenant.create({
      data: { name: "Rental", plan: "enterprise", status: "active" },
    });
    console.log("tenant created:", tenant.id);
  } else {
    console.log("tenant exists:", tenant.id);
  }

  // 2) Admin user
  const ADMIN_USER = "admin";
  const ADMIN_EMAIL = "admin@ren.ofoghplus.ir";
  const ADMIN_PASS = "Rental@1403";
  let user = await db.user.findUnique({ where: { username: ADMIN_USER } });
  if (!user) {
    const hash = await bcrypt.hash(ADMIN_PASS, 10);
    user = await db.user.create({
      data: {
        tenantId: tenant.id,
        email: ADMIN_EMAIL,
        username: ADMIN_USER,
        name: "مدیر",
        family: "رنتال",
        password: hash,
        role: "ADMIN",
        isActive: true,
      },
    });
    console.log("admin user created:", user.id, "username:", ADMIN_USER);
  } else {
    console.log("admin user exists:", user.id);
  }

  // 3) TenantMember
  const member = await db.tenantMember.findFirst({
    where: { userId: user.id, tenantId: tenant.id },
  });
  if (!member) {
    await db.tenantMember.create({
      data: { userId: user.id, tenantId: tenant.id, role: "ADMIN" },
    });
    console.log("tenant member created");
  }

  // 4) Owner key for source download
  const KEY = "source_download_owner_key";
  const existing = await db.systemSettings.findUnique({ where: { key: KEY } });
  if (!existing || !existing.value) {
    const ownerKey = `src-${randomBytes(12).toString("hex")}`;
    await db.systemSettings.upsert({
      where: { key: KEY },
      update: { value: ownerKey },
      create: { key: KEY, value: ownerKey },
    });
    console.log("owner key generated:", ownerKey);
  } else {
    console.log("owner key exists:", existing.value);
  }

  console.log("DONE");
}

main()
  .catch((e) => {
    console.error("FAILED:", e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
