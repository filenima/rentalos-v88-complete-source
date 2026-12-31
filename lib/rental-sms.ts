import { db } from "@/lib/db";
import { sendSMS } from "@/lib/sms-sender";
import { formatToman, toPersianDigits } from "@/lib/persian";
import { getSmsAutoResponderSettings } from "@/lib/system-settings";

/* ============================================================
 * lib/rental-sms.ts — پیامک‌های خودکار چرخهٔ اجاره (FEAT-B)
 * ============================================================
 *  • sendReservationSms — ثبت/تأیید/شروع/بازگشت رزرو (به مشتری)
 *  • sendMaintenanceSms — زمان‌بندی تعمیر (به کسب‌وکار)
 *
 * اصول:
 *  • fire-and-forget: فراخواننده‌ها با void + .catch صدا می‌زنند؛
 *    این توابع هرگز throw نمی‌کنند (خطا فقط لاگ می‌شود).
 *  • شمارهٔ نامعتبر / نبود شماره → بدون ارسال (mock یا provider).
 *  • محتوای پیام فارسی، کوتاه (سقف ~۴۵۰ نویسه) و بدون URL ردیابی.
 *
 * سیاست گیرنده:
 *  • رزرو → customerPhone رزرو (snapshot؛ مستقل از Party)
 *  • تعمیرات → تلفن کسب‌وکار (tenant.invoicePhone)، چون
 *    MaintenanceRecord فیلد مشتری ندارد و گیرندهٔ طبیعیِ
 *    «یادآوری سرویس» خودِ مجموعه است.
 * ============================================================ */

export interface ReservationSmsPayload {
  code: string;
  customerName: string;
  customerPhone: string | null;
  startDate: Date | string;
  endDate: Date | string;
  days: number;
  /** ریال — مدل Reservation */
  totalAmount: number;
  depositAmount: number;
  status: string; // DRAFT | CONFIRMED | ACTIVE | RETURNED | OVERDUE | CANCELLED
}

export interface MaintenanceSmsPayload {
  tenantId: string;
  title: string;
  type: string; // REPAIR | SERVICE | INSPECTION | ...
  startDate: Date | string;
  endDate: Date | string;
}

function faDate(d: Date | string): string {
  const date = typeof d === "string" ? new Date(d) : d;
  if (Number.isNaN(date.getTime())) return "";
  try {
    return new Intl.DateTimeFormat("fa-IR", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(date);
  } catch {
    return toPersianDigits(date.toISOString().slice(0, 10));
  }
}

/** مبلغ ریالی → تومانِ فارسیِ فشرده (مثلاً ۲.۵م) */
function faToman(rial: number): string {
  if (!Number.isFinite(rial) || rial <= 0) return "۰";
  return formatToman(Math.trunc(rial / 10));
}

/** قالب پیام بر اساس وضعیت — هر وضعیت یک پیام مشخص و کاربردی */
function reservationTemplate(r: ReservationSmsPayload, equipmentName: string): string {
  const from = faDate(r.startDate);
  const to = faDate(r.endDate);
  const days = toPersianDigits(Math.max(0, r.days));
  const total = faToman(r.totalAmount);
  const deposit = faToman(r.depositAmount);
  const who = r.customerName?.trim() ? `${r.customerName.trim()}، ` : "";

  switch (r.status) {
    case "CONFIRMED":
      return `${who}رزرو شما تأیید شد.\n${equipmentName}\nاز ${from} تا ${to} (${days} روز)\nمبلغ: ${total} تومان${Number(r.depositAmount) > 0 ? ` — ودیعه: ${deposit} تومان` : ""}\nکد رزرو: ${r.code}`;
    case "ACTIVE":
      return `${who}تحویل انجام شد.\n${equipmentName}\nبازگشت: ${to} (${days} روز)\n${Number(r.depositAmount) > 0 ? `ودیعهٔ دریافتی: ${deposit} تومان\n` : ""}کد: ${r.code}`;
    case "RETURNED":
      return `${who}بازگشت تجهیز ثبت شد. سپاس از اعتماد شما.\n${equipmentName}\nکد: ${r.code}`;
    case "OVERDUE":
      return `${who}زمان بازگشت ${equipmentName} گذشته است (${to}). لطفاً برای تمدید یا بازگشت تماس بگیرید.\nکد: ${r.code}`;
    case "CANCELLED":
      return `${who}رزرو ${equipmentName} (${from} تا ${to}) لغو شد.\nکد: ${r.code}`;
    // DRAFT و وضعیت‌های ناشناخته — پیام ثبت اولیه
    default:
      return `${who}رزرو ${equipmentName} ثبت شد.\nاز ${from} تا ${to} (${days} روز)\nمبلغ: ${total} تومان${Number(r.depositAmount) > 0 ? ` — ودیعه: ${deposit} تومان` : ""}\nکد رزرو: ${r.code}\nپس از تأیید، پیام تأیید را دریافت می‌کنید.`;
  }
}

/** جایگزینی متغیرهای قالب سفارشی — {name}/{equipment}/{from}/{to}/{days}/{total}/{code} */
function renderCustomTemplate(
  tpl: string,
  r: ReservationSmsPayload,
  equipmentName: string
): string {
  return tpl
    .replaceAll("{name}", r.customerName?.trim() ?? "")
    .replaceAll("{equipment}", equipmentName || "تجهیزات اجاره‌ای")
    .replaceAll("{from}", faDate(r.startDate))
    .replaceAll("{to}", faDate(r.endDate))
    .replaceAll("{days}", toPersianDigits(Math.max(0, r.days)))
    .replaceAll("{total}", faToman(r.totalAmount))
    .replaceAll("{deposit}", faToman(r.depositAmount))
    .replaceAll("{code}", r.code)
    .slice(0, 700);
}

/**
 * sendReservationSms — پیامک وضعیت رزرو به مشتری.
 * هرگز throw نمی‌کند؛ نتیجه فقط لاگ می‌شود.
 * پاسخ‌گوی خودکار (FEAT-B): اگر سوپرادمین قالب سفارشی برای این رویداد
 * ثبت کرده باشد، همان قالب جایگزین قالب پیش‌فرض می‌شود؛ اگر رویداد
 * خاموش شده باشد، چیزی ارسال نمی‌شود.
 */
export async function sendReservationSms(
  reservation: ReservationSmsPayload,
  equipmentName: string
): Promise<void> {
  try {
    const phone = reservation.customerPhone?.trim();
    if (!phone) return; // شماره‌ای نیست — بی‌صدا رد شو

    // پاسخ‌گوی خودکار — خاموشِ کلیدی یا رویدادی → بدون ارسال
    let auto: Awaited<ReturnType<typeof getSmsAutoResponderSettings>> | null = null;
    try {
      auto = await getSmsAutoResponderSettings();
    } catch {
      auto = null; // تنظیمات خوانده نشد → قالب پیش‌فرض
    }
    if (auto?.enabled) {
      const isConfirm = reservation.status === "CONFIRMED";
      const isDraft = reservation.status === "DRAFT" || reservation.status === undefined;
      if (isConfirm && !auto.onReservationConfirmed) return;
      if (isDraft && !auto.onReservationCreated) return;
    }

    let message: string;
    const customTpl = auto?.enabled
      ? reservation.status === "CONFIRMED"
        ? auto.templates.reservationConfirmed
        : reservation.status === "DRAFT" || reservation.status === undefined
          ? auto.templates.reservationDraft
          : ""
      : "";
    message = customTpl
      ? renderCustomTemplate(customTpl, reservation, equipmentName)
      : reservationTemplate(reservation, equipmentName || "تجهیزات اجاره‌ای");

    const result = await sendSMS({ to: phone, message });
    if (!result.success && !result.mock) {
      console.warn(`[rental-sms] ارسال پیامک رزرو ${reservation.code} ناموفق:`, result.error);
    }
  } catch (error) {
    console.warn("[rental-sms] خطای sendReservationSms (نادیده گرفته شد):", error);
  }
}

const MAINTENANCE_TYPE_FA: Record<string, string> = {
  REPAIR: "تعمیر",
  SERVICE: "سرویس دوره‌ای",
  INSPECTION: "بازرسی",
  CALIBRATION: "کالیبراسیون",
  UPGRADE: "ارتقا",
};

/**
 * sendMaintenanceSms — یادآوری زمان‌بندی تعمیر/سرویس به کسب‌وکار
 * (گیرنده: tenant.invoicePhone). هرگز throw نمی‌کند.
 * پاسخ‌گوی خودکار (FEAT-B): رویداد خاموش یا قالب سفارشی معتبر است.
 */
export async function sendMaintenanceSms(
  payload: MaintenanceSmsPayload,
  equipmentName: string
): Promise<void> {
  try {
    // پاسخ‌گوی خودکار — رویداد تعمیرات خاموش شده → بدون ارسال
    try {
      const auto = await getSmsAutoResponderSettings();
      if (auto.enabled && !auto.onMaintenanceScheduled) return;
    } catch {
      /* تنظیمات خوانده نشد → قالب پیش‌فرض */
    }

    const tenant = await db.tenant.findUnique({
      where: { id: payload.tenantId },
      select: { invoicePhone: true },
    });
    const phone = tenant?.invoicePhone?.trim();
    if (!phone) return; // تلفن کسب‌وکار ثبت نشده — بی‌صدا رد شو

    const typeFa = MAINTENANCE_TYPE_FA[payload.type] ?? "نگهداری";
    const from = faDate(payload.startDate);
    const to = faDate(payload.endDate);
    const range = from && to && from !== to ? `${from} تا ${to}` : from;
    const message = `زمان‌بندی ${typeFa}: ${equipmentName || "تجهیز"}\n${payload.title}\n${range ? `بازه: ${range}\n` : ""}در تقویم تعمیرات ثبت شد.`;

    const result = await sendSMS({ to: phone, message });
    if (!result.success && !result.mock) {
      console.warn("[rental-sms] ارسال پیامک تعمیرات ناموفق:", result.error);
    }
  } catch (error) {
    console.warn("[rental-sms] خطای sendMaintenanceSms (نادیده گرفته شد):", error);
  }
}
