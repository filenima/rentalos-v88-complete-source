/* ============================================================
 * lib/rental-insurance.ts — ماژول محاسبهٔ بیمهٔ اجارهٔ تجهیزات (FEAT-C)
 * ============================================================
 * کتابخانهٔ «client-safe» — هیچ وابستگی سروری (db/fs) ندارد تا
 * هم API route و هم کامپوننت کلاینت (پیش‌فاکتور زندهٔ رزرو)
 * دقیقاً از همان موتور محاسبه استفاده کنند (یک منبع حقیقت).
 *
 * مدل تجاری:
 *  • حق بیمه = ارزش تجهیز × نرخِ پوشش (٪) × ضریب مدت
 *  • ضریب مدت: خطی تا سقف — هفتهٔ اول کامل، بعد ۶۰٪ نرخ
 *    (روزهای ۸+ نصف‌قیمت‌تر؛ اجارهٔ بلندمدت مشتری را فراری نمی‌دهد)
 *  • فرانشیز (deductible): درصدی که بیمه‌گذار خودش تقبل می‌کند
 *  • سقف/کف حق بیمه از تنظیمات — ضد مقادیر مضحک
 * ============================================================ */

export type InsuranceCoverage = "basic" | "theft_damage" | "full";

export interface RentalInsuranceSettings {
  /** نرخ پوشش پایه — ٪ از ارزش تجهیز برای کل بازه */
  basicPct: number;
  /** نرخ پوشش سرقت و خسارت — ٪ */
  theftDamagePct: number;
  /** نرخ پوشش کامل — ٪ */
  fullPct: number;
  /** فرانشیز پوشش پایه — ٪ */
  basicDeductiblePct: number;
  /** فرانشیز سرقت/خسارت — ٪ */
  theftDamageDeductiblePct: number;
  /** فرانشیز کامل — ٪ */
  fullDeductiblePct: number;
  /** نام بیمه‌گر/ارائه‌دهنده (نمایش در قرارداد) */
  providerName: string;
  /** کف حق بیمه (ریال) */
  minPremiumRial: number;
  /** سقف حق بیمه (ریال) */
  maxPremiumRial: number;
}

/** پیش‌فرض‌های محافظه‌کارانه — سوپرادمین از تنظیمات تغییر می‌دهد */
export const DEFAULT_INSURANCE_SETTINGS: RentalInsuranceSettings = {
  basicPct: 0.8,
  theftDamagePct: 1.6,
  fullPct: 2.8,
  basicDeductiblePct: 30,
  theftDamageDeductiblePct: 20,
  fullDeductiblePct: 10,
  providerName: "بیمهٔ اجارهٔ تجهیزات",
  minPremiumRial: 200_000, // ۲۰ هزار تومان
  maxPremiumRial: 500_000_000, // ۵۰ میلیون تومان
};

export const INSURANCE_COVERAGE_LABEL: Record<InsuranceCoverage, string> = {
  basic: "بیمهٔ پایه",
  theft_damage: "بیمهٔ سرقت و خسارت",
  full: "بیمهٔ کامل",
};

export const INSURANCE_COVERAGE_DESCRIPTION: Record<InsuranceCoverage, string> = {
  basic: "پوشش خرابی‌های غیرعادی تجهیز در دورهٔ اجاره؛ خسارت سرقت و شکستگی ناشی از بی‌احتیاطی مشتری ندارد.",
  theft_damage: "پوشش سرقت تجهیز و خسارت فیزیکی ناشی از حوادث در دورهٔ اجاره؛ مستثنیات قرارداد (گم‌شدن لوازم جانبی) اعمال می‌شود.",
  full: "پوشش کامل سرقت، خسارت فیزیکی و خرابی فنی؛ کمترین فرانشیز — مناسب تجهیزات گران‌قیمت و حساس.",
};

export interface InsuranceQuoteInput {
  /** ارزش تجهیز — ریال (مبنای محاسبه) */
  equipmentValueRial: number;
  /** مدت اجاره — روز (۱ تا ۳۶۵۰) */
  days: number;
  coverage: InsuranceCoverage;
}

export interface InsuranceQuoteBreakdown {
  /** نرخ پوشش اعمال‌شده — ٪ */
  ratePct: number;
  /** ضریب مدت (مثلاً ۱٫۰ هفتهٔ اول) */
  durationFactor: number;
  /** حق بیمهٔ خام قبل از کف/سقف — ریال */
  rawPremiumRial: number;
  /** فرانشیز — ٪ خسارت بر عهدهٔ اجاره‌کننده */
  deductiblePct: number;
  /** سقف اعمال شد؟ */
  capped: boolean;
  /** کف اعمال شد؟ */
  floored: boolean;
}

export interface InsuranceQuote {
  coverage: InsuranceCoverage;
  /** ارزش تجهیز — ریال */
  equipmentValueRial: number;
  days: number;
  /** حق بیمهٔ نهایی — ریال (قابل پرداخت) */
  premiumRial: number;
  breakdown: InsuranceQuoteBreakdown;
}

function rateFor(coverage: InsuranceCoverage, s: RentalInsuranceSettings): number {
  switch (coverage) {
    case "basic":
      return s.basicPct;
    case "theft_damage":
      return s.theftDamagePct;
    case "full":
      return s.fullPct;
  }
}

function deductibleFor(coverage: InsuranceCoverage, s: RentalInsuranceSettings): number {
  switch (coverage) {
    case "basic":
      return s.basicDeductiblePct;
    case "theft_damage":
      return s.theftDamageDeductiblePct;
    case "full":
      return s.fullDeductiblePct;
  }
}

/** ضریب مدت: روزهای ۱-۷ کامل؛ روزهای بعدی با ۶۰٪ نرخ (نزولی) */
function durationFactor(days: number): number {
  if (days <= 7) return days;
  return 7 + (days - 7) * 0.6;
}

/**
 * calculateInsuranceQuote — موتور مشترک سرور/کلاینت.
 * ورودی نامعتبر → premium صفر (نه throw) — UI پیام راهنما دارد.
 */
export function calculateInsuranceQuote(
  input: InsuranceQuoteInput,
  settings: RentalInsuranceSettings = DEFAULT_INSURANCE_SETTINGS
): InsuranceQuote {
  const value = Math.trunc(input.equipmentValueRial || 0);
  const days = Math.trunc(input.days || 0);

  const valid =
    value > 0 &&
    days >= 1 &&
    days <= 3650 &&
    Number.isFinite(value) &&
    Number.isFinite(days);

  const ratePct = rateFor(input.coverage, settings);
  const deductiblePct = deductibleFor(input.coverage, settings);

  if (!valid) {
    return {
      coverage: input.coverage,
      equipmentValueRial: value,
      days,
      premiumRial: 0,
      breakdown: {
        ratePct,
        durationFactor: 0,
        rawPremiumRial: 0,
        deductiblePct,
        capped: false,
        floored: false,
      },
    };
  }

  const factor = durationFactor(days);
  const raw = Math.round((value * (ratePct / 100) * factor) / 7);
  const floored = raw < settings.minPremiumRial;
  const capped = raw > settings.maxPremiumRial;
  const premium = Math.min(
    Math.max(raw, Math.trunc(settings.minPremiumRial)),
    Math.trunc(settings.maxPremiumRial)
  );

  return {
    coverage: input.coverage,
    equipmentValueRial: value,
    days,
    premiumRial: premium,
    breakdown: {
      ratePct,
      durationFactor: Math.round(factor * 100) / 100,
      rawPremiumRial: raw,
      deductiblePct,
      capped,
      floored,
    },
  };
}
