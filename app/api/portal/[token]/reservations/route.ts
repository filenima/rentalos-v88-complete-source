import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { findAccessByToken } from "@/lib/portal-utils";
// ارقام فارسی/عربی احتمالی در snapshot شماره تماس رزرو → قبل از تطبیق نرمال می‌شود
import { toEnglishDigits } from "@/lib/persian";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
 params: Promise<{ token: string }>;
}

/**
 * واریانت‌های یک شماره تماس برای تطبیق رزرو با طرف‌حساب.
 * Reservation شمارهٔ مشتری را به‌صورت snapshot (customerPhone) ذخیره می‌کند و
 * قالب‌های مختلفی ممکن است: ۰۹۱۲…، +۹۸۹۱۲…، ۹۸۹۱۲…، ۰۰۹۸۹۱۲… — همهٔ
 * شکل‌های هم‌ارز ساخته می‌شوند تا تطبیق دقیق (in) در SQLite کار کند.
 */
function phoneVariants(raw: string | null | undefined): string[] {
 if (!raw) return [];
 const trimmed = toEnglishDigits(String(raw)).trim();
 if (!trimmed) return [];
 const digits = trimmed.replace(/[^0-9]/g, "");
 const variants = new Set<string>([trimmed, digits].filter(Boolean));
 if (digits.length >= 10) {
 if (digits.startsWith("0")) {
 const rest = digits.slice(1);
 variants.add(`+98${rest}`);
 variants.add(`98${rest}`);
 variants.add(`0098${rest}`);
 } else if (digits.startsWith("98")) {
 const rest = digits.slice(2);
 variants.add(`0${rest}`);
 variants.add(`+98${rest}`);
 variants.add(`0098${rest}`);
 }
 }
 return [...variants];
}

// GET /api/portal/[token]/reservations — قراردادها و رزروهای اجارهٔ مشتری
// تطبیق مثل فاکتورها بر پایهٔ طرف‌حسابِ توکن است؛ چون Reservation ممکن است
// فقط snapshot شماره تماس داشته باشد (partyId اختیاری)، تطبیق تکمیلی با
// شمارهٔ موبایل/تلفن طرف‌حساب هم انجام می‌شود. کوئری واحد با OR است
// → هر ردیف حداکثر یک‌بار برمی‌گردد (دادهٔ تکراری ندارد).
export async function GET(_req: NextRequest, ctx: RouteContext) {
 try {
 const { token } = await ctx.params;
 const _accessHit = await findAccessByToken(token);
 const access = _accessHit && _accessHit.isActive ? _accessHit : null;
 if (!access) {
 return NextResponse.json(
 { success: false, error: "لینک نامعتبر یا منقضی است" },
 { status: 404 }
 );
 }
 if (access.expiresAt && access.expiresAt < new Date()) {
 return NextResponse.json(
 { success: false, error: "لینک منقضی شده است" },
 { status: 410 }
 );
 }

 // شماره‌های تماس طرف‌حساب (موبایل + تلفن ثابت) برای تطبیق snapshot رزرو
 const party = await db.party.findUnique({
 where: { id: access.partyId },
 select: { phone: true, mobile: true },
 });
 const phoneCandidates = new Set<string>([
 ...phoneVariants(party?.mobile),
 ...phoneVariants(party?.phone),
 ]);

 const reservations = await db.reservation.findMany({
 where: {
 tenantId: access.tenantId,
 deletedAt: null,
 OR: [
 { partyId: access.partyId },
 ...(phoneCandidates.size > 0
 ? [{ customerPhone: { in: [...phoneCandidates] } }]
 : []),
 ],
 },
 orderBy: { createdAt: "desc" },
 take: 50,
 include: {
 equipment: {
 select: { code: true, name: true, category: true, imageUrl: true },
 },
 contract: {
 select: {
 contractNumber: true,
 status: true,
 signedAt: true,
 depositReturned: true,
 },
 },
 deliveries: {
 orderBy: { recordedAt: "asc" },
 select: {
 type: true,
 recordedAt: true,
 operatorName: true,
 conditionBefore: true,
 conditionAfter: true,
 },
 },
 },
 });

 return NextResponse.json({
 success: true,
 data: reservations.map((r) => ({
 id: r.id,
 code: r.code,
 status: r.status,
 customerName: r.customerName,
 startDate: r.startDate,
 endDate: r.endDate,
 actualReturnDate: r.actualReturnDate,
 dailyRate: r.dailyRate,
 days: r.days,
 subtotal: r.subtotal,
 discount: r.discount,
 depositAmount: r.depositAmount,
 damageFee: r.damageFee,
 lateFee: r.lateFee,
 insuranceFee: r.insuranceFee,
 totalAmount: r.totalAmount,
 paidAmount: r.paidAmount,
 balance: Math.max(0, r.totalAmount - r.paidAmount),
 notes: r.notes,
 equipment: r.equipment,
 contract: r.contract,
 deliveries: r.deliveries,
 })),
 });
 } catch (error) {
 console.error("Portal reservations error:", error);
 return NextResponse.json(
 { success: false, error: "خطا در دریافت رزروها" },
 { status: 500 }
 );
 }
}
