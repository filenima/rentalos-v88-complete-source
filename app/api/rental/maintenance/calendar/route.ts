import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getAuthContext } from "@/lib/auth";
// برچسب‌های فارسی نوع تعمیر + قالب‌بندی پول (تومان) — کتابخانه‌های client-safe
import {
  MAINTENANCE_TYPE_LABEL,
  formatTomanFull,
} from "@/lib/rental-format";

// FEAT-C: زمان‌بندی تعمیرات با اعلان تقویم — خروجی ICS (RFC 5545) +
// لینک یک‌کلیکی «افزودن به گوگل کالندر».
//
//   GET /api/rental/maintenance/calendar
//     ── بدون کوئری → فید کامل همهٔ تعمیرات زمان‌بندی‌شده/در جریان (.ics)
//     ── ?id=<recordId> → فایل تک‌رویداد برای همان ردیف (.ics)
//     ── ?google=1&id=<recordId> → ریدایرکت ۳۰۲ به TEMPLATE گوگل کالندر
//     ── ?google=1&id=<recordId>&format=json → همان مقصد به‌صورت JSON
//        (برای دکمهٔ UI — احراز هویت اپ از هدر Bearer است، نه کوکی؛ لینک
//         مستقیم جدید تب هدر ندارد و ۴۰۱ می‌شود)

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ICS_DOMAIN = "ren.ofoghplus.ir";
const CRLF = "\r\n";

/** وضعیت‌هایی که در تقویم معنا دارند (زمان‌بندی‌شده = پیش‌رو، در جریان) */
const CALENDAR_STATUSES = ["SCHEDULED", "IN_PROGRESS"];

/* ─────────── ابزارهای ICS ─────────── */

/** فرم UTC پایه: YYYYMMDDTHHMMSSZ */
function toICSDate(d: Date): string {
  const p = (n: number, len = 2) => String(n).padStart(len, "0");
  return (
    `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}` +
    `T${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}Z`
  );
}

/** فرار کاراکترهای خاص ICS (RFC 5545 §3.3.11) */
function escapeICS(text: string): string {
  return String(text)
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r\n/g, "\\n")
    .replace(/[\r\n]+/g, "\\n");
}

/** شکستن خطوط بلند به ۷۵ اکتت (بایت UTF-8) با ادامهٔ «فاصله + …» (RFC 5545 §3.1) */
function foldICSLine(line: string): string {
  const MAX_OCTETS = 75;
  const out: string[] = [];
  let current = "";
  let currentLen = 0;
  for (const ch of line) {
    const chLen = Buffer.byteLength(ch, "utf8");
    if (currentLen + chLen > MAX_OCTETS) {
      out.push(current);
      current = " " + ch;
      currentLen = 1 + chLen;
    } else {
      current += ch;
      currentLen += chLen;
    }
  }
  out.push(current);
  return out.join(CRLF);
}

/** خط ICS خام (بدون شکستن) — فرار کاراکترهای خاص RFC 5545 §3.3.11 */
function icsLine(key: string, value: string): string {
  return `${key}:${escapeICS(value)}`;
}

/**
 * آیا تاریخ ذخیره‌شده فقط «تاریخ» است (بدون ساعت واقعی)؟
 * فرم‌های اپ از parseFlexibleDate می‌گذرند که تاریخ خالص را «۱۲:۰۰ ظهر محلی»
 * برمی‌گرداند — همان امضای «فقط تاریخ». نیمه‌شب هم به همین سبک تلقی می‌شود.
 */
function isDateOnly(d: Date): boolean {
  const h = d.getHours();
  return (
    (h === 12 || h === 0) &&
    d.getMinutes() === 0 &&
    d.getSeconds() === 0 &&
    d.getMilliseconds() === 0
  );
}

interface EventRange {
  start: Date;
  end: Date;
}

/**
 * بازهٔ رویداد: ورودی‌های «فقط تاریخ» به ۰۸:۰۰–۱۷:۰۰ همان روز محلی نگاشت
 * می‌شوند؛ پایانِ باز (null) یعنی «در جریان» → پایان ۱۷:۰۰ همان روزِ شروع
 * (یک روزِ کاری کامل). ساعت‌های واقعی دست‌نخورده می‌مانند (رویداد صفر-طول
 * یا شروع بعد از ۱۷:۰۰ → +۱ ساعت).
 */
function eventRange(start: Date, end: Date | null): EventRange {
  const startOnly = isDateOnly(start);
  const endOnly = end ? isDateOnly(end) : true;

  // پایان باز («در جریان») → روزِ کاری شروع (۰۸:۰۰ یا ساعت واقعی تا ۱۷:۰۰)
  if (!end) {
    const s = startOnly
      ? new Date(new Date(start).setHours(8, 0, 0, 0))
      : new Date(start);
    const e = new Date(new Date(start).setHours(17, 0, 0, 0));
    if (e.getTime() <= s.getTime()) {
      e.setTime(s.getTime() + 3_600_000);
    }
    return { start: s, end: e };
  }

  if (startOnly && endOnly) {
    const s = new Date(start);
    s.setHours(8, 0, 0, 0);
    const e = new Date(end.getTime() > start.getTime() ? end : start);
    e.setHours(17, 0, 0, 0);
    return { start: s, end: e };
  }

  const s = new Date(start);
  let e = new Date(end);
  if (e.getTime() <= s.getTime()) {
    e = new Date(s.getTime() + 3_600_000);
  }
  return { start: s, end: e };
}

interface CalendarEvent {
  uid: string;
  summary: string;
  description: string;
  range: EventRange;
}

/** تبدیل رکورد تعمیرات به رویداد تقویم */
function toCalendarEvent(
  record: {
    id: string;
    title: string;
    type: string;
    description?: string | null;
    cost: number;
    startDate: Date;
    endDate: Date | null;
  },
  equipmentName: string | null
): CalendarEvent {
  const typeLabel = MAINTENANCE_TYPE_LABEL[record.type] ?? record.type;
  const parts = [`نوع: ${typeLabel}`];
  if (record.cost > 0) {
    parts.push(`هزینه: ${formatTomanFull(record.cost)}`);
  }
  if (record.description && record.description.trim()) {
    parts.push(`شرح: ${record.description.trim()}`);
  }
  return {
    uid: `${record.id}@${ICS_DOMAIN}`,
    summary: `🔧 ${record.title} — ${equipmentName ?? "تجهیز"}`,
    description: parts.join(" · "),
    range: eventRange(record.startDate, record.endDate),
  };
}

/** ساخت فایل ICS از رویدادها */
function buildICS(events: CalendarEvent[]): string {
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Rental//Maintenance//FA",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
  ];
  const now = toICSDate(new Date());
  for (const ev of events) {
    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${ev.uid}`);
    lines.push(`DTSTAMP:${now}`);
    lines.push(`DTSTART:${toICSDate(ev.range.start)}`);
    lines.push(`DTEND:${toICSDate(ev.range.end)}`);
    lines.push(icsLine("SUMMARY", ev.summary));
    lines.push(icsLine("DESCRIPTION", ev.description));
    // یادآورها: ۲۴ ساعت و ۲ ساعت قبل
    lines.push(
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      icsLine("DESCRIPTION", "یادآوری تعمیر/سرویس تجهیز (۲۴ ساعت قبل)"),
      "TRIGGER:-PT24H",
      "END:VALARM"
    );
    lines.push(
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      icsLine("DESCRIPTION", "یادآوری نهایی تعمیر/سرویس (۲ ساعت قبل)"),
      "TRIGGER:-PT2H",
      "END:VALARM"
    );
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  // شکستن همهٔ خط‌ها به سقف ۷۵ اکتت — یکجا و یکنواخت (خطوط فرارشده CRLF ندارند)
  return lines.map((l) => foldICSLine(l)).join(CRLF) + CRLF;
}

/** پاسخ دانلود ICS */
function icsResponse(ics: string, filename: string): NextResponse {
  return new NextResponse(ics, {
    status: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}

/** URL قالب «افزودن به گوگل کالندر» برای یک رویداد */
function googleCalendarUrl(ev: CalendarEvent): string {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: ev.summary,
    dates: `${toICSDate(ev.range.start)}/${toICSDate(ev.range.end)}`,
    details: ev.description,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/* ─────────── هندلر اصلی ─────────── */

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    const google = searchParams.get("google") === "1";
    const wantJson = searchParams.get("format") === "json";

    const ctx = await getAuthContext(req);
    if (!ctx) {
      return NextResponse.json(
        { success: false, error: "احراز هویت الزامی است" },
        { status: 401 }
      );
    }
    const tenantId = ctx.tenantId;

    const recordInclude = {
      equipment: {
        select: { id: true, code: true, name: true },
      },
    } as const;

    // ─── تک‌رویداد (دانلود ICS یا ریدایرکت/لینک گوگل) ───
    if (id) {
      const record = await db.maintenanceRecord.findFirst({
        where: { id, tenantId },
        include: recordInclude,
      });
      if (!record) {
        return NextResponse.json(
          { success: false, error: "سابقه تعمیر یافت نشد" },
          { status: 404 }
        );
      }
      const ev = toCalendarEvent(record, record.equipment?.name ?? null);

      if (google) {
        const url = googleCalendarUrl(ev);
        if (wantJson) {
          // برای دکمهٔ UI داخل اپ (هدر Bearer) — مقصد را JSON برمی‌گردانیم تا
          // در تب جدید با window.open باز شود؛ رفتار ۳۰۲ برای لینک مستقیم محفوظ است.
          return NextResponse.json({ success: true, data: { url } });
        }
        return NextResponse.redirect(url, 302);
      }

      return icsResponse(buildICS([ev]), `rental-maintenance-${record.id}.ics`);
    }

    // ─── فید کامل: همهٔ تعمیرات زمان‌بندی‌شده/در جریان ───
    const records = await db.maintenanceRecord.findMany({
      where: { tenantId, status: { in: CALENDAR_STATUSES } },
      include: recordInclude,
      orderBy: { startDate: "asc" },
      take: 500,
    });
    const events = records.map((r) => toCalendarEvent(r, r.equipment?.name ?? null));
    return icsResponse(buildICS(events), "rental-maintenance.ics");
  } catch (error) {
    console.error("Rental maintenance calendar GET error:", error);
    return NextResponse.json(
      { success: false, error: "خطا در ساخت تقویم تعمیرات" },
      { status: 500 }
    );
  }
}
