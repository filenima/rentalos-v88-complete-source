import { PrismaClient } from "@prisma/client";
import crypto from "crypto";
const db = new PrismaClient();
function getSecret() { return process.env.JWT_SECRET || "dev-only-ephemeral-secret-change-me"; }
function signToken(payload: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const body = Buffer.from(JSON.stringify({ ...payload, iat: Date.now() })).toString("base64url");
  const sig = crypto.createHmac("sha256", getSecret()).update(`${header}.${body}`).digest("base64url");
  return `${header}.${body}.${sig}`;
}
async function main() {
  const admins = await db.superAdmin.findMany({ select: { id: true, username: true, isActive: true } });
  console.log("admins:", JSON.stringify(admins));
  if (admins.length) {
    console.log("TOKEN=" + signToken({ type: "superadmin", id: admins[0].id, username: admins[0].username }));
  }
}
main().finally(() => db.$disconnect());
