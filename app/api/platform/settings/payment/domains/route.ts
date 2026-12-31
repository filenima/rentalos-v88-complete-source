import { NextRequest, NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/platform-middleware";
import {
 getDomainPaymentGateways,
 saveDomainPaymentGateways,
 resolveDomainPaymentGateway,
 maskMerchantId,
 type DomainPaymentGateway,
} from "@/lib/system-settings";

export const runtime = "nodejs";

/**
 * WHITE-LABEL(v86) — درگاه پرداخت مختص هر دامنه
 * ------------------------------------------------------------
 * GET    → لیست پروفایل‌های دامنه + درگاه resolve‌شدهٔ فعلی
 * POST   → افزودن/به‌روزرسانی پروفایل یک دامنه
 * DELETE → حذف پروفایل یک دامنه (?domain=example.ir)
 *
 * سناریو: دامنهٔ برند عوض می‌شود (وایت‌لیبل)؛ برای دامنهٔ جدید کد پذیرندگی
 * زرین‌پال جدید گرفته و اینجا ثبت می‌شود؛ موتور پرداخت خودکار همان دامنه را
 * match می‌کند. بدون پروفایل، تنظیمات سراسری برقرار می‌ماند.
 */

function cleanDomain(raw: string): string {
 return raw
 .trim()
 .toLowerCase()
 .replace(/^https?:\/\//, "")
 .replace(/\/+$/, "")
 .split(":")[0];
}

export async function GET(req: NextRequest) {
 const auth = await requireSuperAdmin(req);
 if ("error" in auth) return auth.error;

 try {
 const [profiles, resolved] = await Promise.all([
 getDomainPaymentGateways(),
 resolveDomainPaymentGateway().catch(() => null),
 ]);
 return NextResponse.json({
 success: true,
 data: {
 gateways: profiles.map((g) => ({
 ...g,
 merchantMasked: maskMerchantId(g.merchantId),
 })),
 resolved: resolved
 ? {
 matchedDomain: resolved.matchedDomain,
 merchantMasked: resolved.merchantId ? maskMerchantId(resolved.merchantId) : null,
 hasMerchant: Boolean(resolved.merchantId),
 callbackBaseUrl: resolved.callbackBaseUrl || "(تشخیص خودکار)",
 sandbox: resolved.sandbox,
 domainProfileMatched: resolved.domainProfileMatched,
 }
 : null,
 },
 });
 } catch (error) {
 console.error("Domain gateways GET error:", error);
 return NextResponse.json({ success: false, error: "خطا در دریافت درگاه‌های دامنه" }, { status: 500 });
 }
}

export async function POST(req: NextRequest) {
 const auth = await requireSuperAdmin(req);
 if ("error" in auth) return auth.error;
 const { admin } = auth;

 try {
 const body = await req.json().catch(() => ({}));
 const {
 domain,
 merchantId,
 callbackBaseUrl,
 enabled,
 sandbox,
 label,
 } = body as Partial<DomainPaymentGateway>;

 if (!domain || typeof domain !== "string") {
 return NextResponse.json(
 { success: false, error: "دامنه الزامی است" },
 { status: 400 }
 );
 }
 const clean = cleanDomain(domain);
 if (clean.length < 3 || !clean.includes(".")) {
 return NextResponse.json(
 { success: false, error: "دامنه معتبر نیست — مثل rentalo.ir" },
 { status: 400 }
 );
 }
 const existing = await getDomainPaymentGateways();
 const prev = existing.find((g) => g.domain === clean);
 // FIX(v87): در ویرایش، اگر کد پذیرندهٔ تازه ارسال نشود کد قبلی حفظ می‌شود
 const merchant = (merchantId ?? "").trim() || prev?.merchantId || "";
 if (merchant.length < 6) {
 return NextResponse.json(
 { success: false, error: "کد پذیرنده حداقل ۶ کاراکتر است" },
 { status: 400 }
 );
 }
 let callback = (callbackBaseUrl ?? "").trim().replace(/\/+$/, "");
 if (callback) {
 try {
 const u = new URL(callback);
 if (u.protocol !== "https:" && u.protocol !== "http:") throw new Error("bad");
 } catch {
 return NextResponse.json(
 { success: false, error: "آدرس کال‌بک معتبر نیست — باید با https:// شروع شود" },
 { status: 400 }
 );
 }
 }

 const next: DomainPaymentGateway[] = existing.filter((g) => g.domain !== clean);
 next.push({
 domain: clean,
 merchantId: merchant,
 callbackBaseUrl: callback || prev?.callbackBaseUrl || "",
 enabled: enabled === undefined ? (prev?.enabled ?? true) : enabled !== false,
 sandbox: sandbox === undefined ? (prev?.sandbox ?? false) : sandbox === true,
 label: typeof label === "string" && label.trim() ? label.slice(0, 60) : prev?.label,
 });
 await saveDomainPaymentGateways(next);

 try {
 const { db } = await import("@/lib/db");
 await db.platformAuditLog.create({
 data: {
 superAdminId: admin.id,
 action: "SAVE_DOMAIN_PAYMENT_GATEWAY",
 entity: "SystemSettings",
 details: JSON.stringify({ domain: clean, merchantUpdated: true, enabled: enabled !== false }),
 ipAddress: req.headers.get("x-forwarded-for") || null,
 },
 });
 } catch {
 /* audit best-effort */
 }

 return NextResponse.json({
 success: true,
 message: `درگاه دامنهٔ ${clean} ذخیره شد`,
 });
 } catch (error) {
 console.error("Domain gateways POST error:", error);
 return NextResponse.json({ success: false, error: "خطا در ذخیره درگاه دامنه" }, { status: 500 });
 }
}

export async function DELETE(req: NextRequest) {
 const auth = await requireSuperAdmin(req);
 if ("error" in auth) return auth.error;

 try {
 const domain = req.nextUrl.searchParams.get("domain");
 if (!domain) {
 return NextResponse.json({ success: false, error: "پارامتر domain الزامی است" }, { status: 400 });
 }
 const clean = cleanDomain(domain);
 const existing = await getDomainPaymentGateways();
 const next = existing.filter((g) => g.domain !== clean);
 if (next.length === existing.length) {
 return NextResponse.json({ success: false, error: "پروفایلی برای این دامنه یافت نشد" }, { status: 404 });
 }
 await saveDomainPaymentGateways(next);
 return NextResponse.json({ success: true, message: `پروفایل ${clean} حذف شد` });
 } catch (error) {
 console.error("Domain gateways DELETE error:", error);
 return NextResponse.json({ success: false, error: "خطا در حذف درگاه دامنه" }, { status: 500 });
 }
}
