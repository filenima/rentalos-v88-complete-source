import { toJalali } from "@/lib/persian";

/* ============================================================
 * lib/rental-calc.ts — موتور محاسبهٔ عمیق روزهای اجاره (v59)
 * ============================================================
 * قواعد رایج بازار اجارهٔ تجهیزات ایران:
 *  • «محاسبه از فردا»: روز تحویل شمرده نمی‌شود (قابل تنظیم)
 *  • «روز کاری»: پنجشنبه/جمعه + تعطیلات رسمی حساب نمی‌شوند
 *  • اگر آخر هفته حساب شود، درصد اضافهٔ آخر هفته (surcharge) اعمال می‌شود
 *  • نرخ پله‌ای: هر واحد (روز/هفته/ماه) درصد معینی به نرخ پایه اضافه
 *    می‌کند (خطی و شفاف: ۱ + p×پله — قابل‌فهم برای مشتری)
 *  • ضریب per-دستگاه: هر دستگاه درصد انحراف خودش را از نرخ پایه دارد
 * خروجی: جمع کل + تفکیک دستگاه‌ها + تایم‌لاین روزها (برای جدول UI)
 * ============================================================ */

export interface DeviceRate {
  /** نام نمایشی دستگاه */
  name: string;
  /** نرخ روزانهٔ پایه (تومان) */
  dailyRate: number;
  /** انحراف درصدی از نرخ پایه (مثلاً ‎-۱۰ برای تخفیف) */
  percentDelta: number;
  /** تعداد */
  qty: number;
}

export interface DeepRentalInput {
  /** تاریخ تحویل — ISO (yyyy-mm-dd) */
  startDate: string;
  /** تاریخ بازگشت — ISO */
  endDate: string;
  /** روز تحویل شمرده نشود (پیش‌فرض رایج) */
  countFromTomorrow: boolean;
  /** فقط روزهای کاری (پنجشنبه/جمعه/تعطیل حساب نشود) */
  businessDaysOnly: boolean;
  /** تعطیلات رسمی — ISO */
  holidays: string[];
  /** نرخ پله‌ای */
  progression: {
    unit: "day" | "week" | "month";
    /** درصد افزایش در هر پله */
    percentPerStep: number;
  };
  /** دستگاه‌ها */
  devices: DeviceRate[];
  /** درصد اضافهٔ آخر هفته (وقتی حساب می‌شود) */
  weekendSurchargePercent: number;
}

export interface DeepRentalDeviceResult extends DeviceRate {
  /** روزهای شمرده‌شدهٔ این دستگاه */
  chargedDays: number;
  /** میانگین نرخ روزانهٔ مؤثر (تومان) */
  avgDailyToman: number;
  /** جمع این ردیف (تومان) */
  totalToman: number;
}

export interface DeepRentalDay {
  dateISO: string;
  /** برچسب شمسی برای UI — مثل ۱۴۰۴/۰۵/۱۲ */
  jalaliLabel: string;
  /** شمرده شد یا نه */
  charged: boolean;
  /** علت شمرده‌نشدن */
  reason?: "weekend" | "holiday" | "delivery-day";
  /** ضریب نرخ پایهٔ این روز (نمایش ×N.NN در UI) */
  baseRateToman: number;
  /** شمارهٔ پله (۱-مبنا) */
  weekIndex: number;
}

export interface DeepRentalResult {
  totalToman: number;
  /** روزهای تقویمی بازه */
  spanDays: number;
  /** جمع روز-دستگاه شمرده‌شده (Σ روز×تعداد) */
  totalChargedDays: number;
  skippedWeekend: number;
  skippedHoliday: number;
  devices: DeepRentalDeviceResult[];
  /** ریز روزها — حداکثر ۶۰ روز اول (سبک برای UI) */
  timeline: DeepRentalDay[];
}

const DAY_MS = 86_400_000;
/** آخر هفتهٔ ایران: پنجشنبه (4) و جمعه (5) */
const WEEKEND_DAYS = new Set([4, 5]);
const TIMELINE_CAP = 60;

function toISO(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/**
 * تعطیلات رسمیِ «ثابتِ شمسی» سال ۱۴۰۴ (۲۰۲۵-۰۳-۲۱ تا ۲۰۲۶-۰۳-۲۰).
 *
 * نکتهٔ مهم: تعطیلات قمری (فطر، قربان، عاشورا و…) به‌خاطر جابه‌جایی
 * سالانه در این فهرست نیستند — مدیر باید از تنظیمات، فهرست کامل سال را
 * به‌روز کند. این تابع فقط نمونهٔ نمایشی ماشین‌حساب عمومی است.
 */
export function sampleHolidays1404ISO(): string[] {
  return [
    "2025-03-21", // نوروز ۱
    "2025-03-22", // نوروز ۲
    "2025-03-23", // نوروز ۳
    "2025-03-24", // نوروز ۴
    "2025-04-01", // ۱۲ فروردین — روز جمهوری اسلامی
    "2025-04-02", // ۱۳ فروردین — روز طبیعت
    "2025-06-05", // ۱۵ خرداد
    "2026-02-11", // ۲۲ بهمن
    "2026-03-20", // ۲۹ اسفند — ملی شدن صنعت نفت
  ];
}

/**
 * computeDeepRental — محاسبهٔ کامل اجاره.
 * ورودی نامعتبر (بازهٔ معکوس/نرخ منفی) → throw (UI آن را می‌گیرد).
 */
export function computeDeepRental(input: DeepRentalInput): DeepRentalResult {
  const start = new Date(`${input.startDate}T12:00:00`);
  const end = new Date(`${input.endDate}T12:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    throw new Error("تاریخ نامعتبر است");
  }
  if (end < start) {
    throw new Error("تاریخ بازگشت نمی‌تواند قبل از تحویل باشد");
  }
  if (input.devices.some((d) => d.dailyRate < 0 || d.qty <= 0)) {
    throw new Error("نرخ یا تعداد دستگاه نامعتبر است");
  }

  const holidays = new Set(input.holidays);
  const stepDays = input.progression.unit === "day" ? 1 : input.progression.unit === "week" ? 7 : 30;
  const p = input.progression.percentPerStep / 100;

  // روزهای بازه: [start, end] — با احتساب/عدم‌احتساب روز تحویل
  const firstDay = new Date(start);
  if (input.countFromTomorrow) firstDay.setTime(firstDay.getTime() + DAY_MS);

  const spanDays = Math.round((end.getTime() - start.getTime()) / DAY_MS) + 1;

  const timeline: DeepRentalDay[] = [];
  let skippedWeekend = 0;
  let skippedHoliday = 0;
  let chargedCalendarDays = 0;

  // ضریب هر روز شمرده‌شده (ایندکس شمارش از ۰)
  const dayMultipliers: number[] = [];
  const dayIsWeekend: boolean[] = [];

  for (
    let t = new Date(firstDay);
    t.getTime() <= end.getTime();
    t.setTime(t.getTime() + DAY_MS)
  ) {
    const iso = toISO(t);
    const dow = t.getDay();
    const isWeekend = WEEKEND_DAYS.has(dow);
    const isHoliday = holidays.has(iso);

    let charged = true;
    let reason: DeepRentalDay["reason"];

    if (input.businessDaysOnly && isWeekend) {
      charged = false;
      reason = "weekend";
      skippedWeekend += 1;
    } else if (input.businessDaysOnly && isHoliday) {
      charged = false;
      reason = "holiday";
      skippedHoliday += 1;
    }

    if (charged) {
      const stepIdx = Math.floor(chargedCalendarDays / stepDays);
      const multiplier = 1 + p * stepIdx;
      dayMultipliers.push(isWeekend ? multiplier * (1 + input.weekendSurchargePercent / 100) : multiplier);
      dayIsWeekend.push(isWeekend);
      chargedCalendarDays += 1;

      if (timeline.length < TIMELINE_CAP) {
        timeline.push({
          dateISO: iso,
          jalaliLabel: toJalali(t),
          charged: true,
          baseRateToman: multiplier,
          weekIndex: stepIdx + 1,
        });
      }
    } else if (timeline.length < TIMELINE_CAP) {
      timeline.push({
        dateISO: iso,
        jalaliLabel: toJalali(t),
        charged: false,
        reason,
        baseRateToman: 0,
        weekIndex: 0,
      });
    }
  }

  // جمع نرخ‌های ضریبی (پایهٔ مشترک همهٔ دستگاه‌ها)
  const baseSum = dayMultipliers.reduce((a, b) => a + b, 0);

  const devices: DeepRentalDeviceResult[] = input.devices.map((d) => {
    const deviceFactor = 1 + d.percentDelta / 100;
    // هزینه = نرخ روزانه × ضریب دستگاه × Σ(ضریب روز) × تعداد
    const total = d.dailyRate * deviceFactor * baseSum * d.qty;
    return {
      ...d,
      chargedDays: chargedCalendarDays,
      avgDailyToman: chargedCalendarDays > 0 ? total / chargedCalendarDays : 0,
      totalToman: Math.round(total),
    };
  });

  return {
    totalToman: Math.round(devices.reduce((a, d) => a + d.totalToman, 0)),
    spanDays,
    totalChargedDays: devices.reduce((a, d) => a + d.chargedDays * d.qty, 0),
    skippedWeekend,
    skippedHoliday,
    devices,
    timeline,
  };
}
