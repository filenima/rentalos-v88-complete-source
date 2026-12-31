import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireSuperAdmin } from "@/lib/platform-middleware";

export const runtime = "nodejs";

// GET /api/platform/audit — لاگ تغییرات پلتفرم
export async function GET(req: NextRequest) {
 const auth = await requireSuperAdmin(req);
 if ("error" in auth) return auth.error;

 try {
 const { searchParams } = new URL(req.url);
 const limit = Number(searchParams.get("limit") || 50);
 // FIX(v4-audit#8): پارامتر skip برای صفحه‌بندی
 const skip = Math.max(Number(searchParams.get("skip") || "0"), 0);
 const action = searchParams.get("action");
 // FIX(1-6): فیلتر tenantId — تاریخچهٔ عملیات سوپرادمین روی یک سازمان مشخص
 // (اکشن‌های tenant-scoped رکوردهای entityId=tenantId دارند)
 const tenantId = searchParams.get("tenantId");

 const where: Record<string, unknown> = {};
 if (action) where.action = { contains: action };
 if (tenantId) where.entityId = tenantId;

 const logs = await db.platformAuditLog.findMany({
 where,
 orderBy: { createdAt: "desc" },
 take: limit,
 // FIX(v4-audit#8): صفحه‌بندی — skip/total برای مرور فراتر از N تای اخیر
 skip,
 include: {
 superAdmin: { select: { username: true } },
 },
 });
 const total = await db.platformAuditLog.count({ where });

 return NextResponse.json({ success: true, data: logs, total, skip, take: limit });
 } catch (error) {
 console.error("Platform audit error:", error);
 return NextResponse.json(
 { success: false, error: "خطا در دریافت لاگ‌ها" },
 { status: 500 }
 );
 }
}
