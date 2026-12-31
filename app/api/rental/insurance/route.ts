import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getAuthContext } from "@/lib/auth";
// FEAT-C: ماژول محاسبهٔ بیمهٔ اجارهٔ تجهیزات
import { getRentalInsuranceSettings } from "@/lib/system-settings";
import {
  calculateInsuranceQuote,
  INSURANCE_COVERAGE_LABEL,
  INSURANCE_COVERAGE_DESCRIPTION,
  type InsuranceCoverage,
} from "@/lib/rental-insurance";
// FIX(W1-a): سقف مبالغ ریالی
import { validateRentalMoney } from "@/lib/rental-money";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VALID_COVERAGES: InsuranceCoverage[] = ["basic", "theft_damage", "full"];

const reservationInclude = {
  equipment: {
    select: {
      id: true,
      code: true,
      name: true,
      category: true,
      status: true,
      dailyRate: true,
    },
  },
} as const;

// GET /api/rental/insurance — تنظیمات نرخ + کاتالوگ پوشش‌ها (فارسی)
export async function GET(req: NextRequest) {
  try {
    const ctx = await getAuthContext(req);
    if (!ctx) {
      return NextResponse.json(
        { success: false, error: "احراز هویت الزامی است" },
        { status: 401 }
      );
    }

    const settings = await getRentalInsuranceSettings();
    const rateByCoverage: Record<InsuranceCoverage, number> = {
      basic: settings.basicPct,
      theft_damage: settings.theftDamagePct,
      full: settings.fullPct,
    };
    const deductibleByCoverage: Record<InsuranceCoverage, number> = {
      basic: settings.basicDeductiblePct,
      theft_damage: settings.theftDamageDeductiblePct,
      full: settings.fullDeductiblePct,
    };

    return NextResponse.json({
      success: true,
      data: {
        settings,
        coverages: VALID_COVERAGES.map((key) => ({
          key,
          label: INSURANCE_COVERAGE_LABEL[key],
          description: INSURANCE_COVERAGE_DESCRIPTION[key],
          ratePct: rateByCoverage[key],
          deductiblePct: deductibleByCoverage[key],
        })),
      },
    });
  } catch (error) {
    console.error("Rental insurance GET error:", error);
    return NextResponse.json(
      { success: false, error: "خطا در دریافت تنظیمات بیمه" },
      { status: 500 }
    );
  }
}

// POST /api/rental/insurance — استعلام حق بیمه (+ اعمال اختیاری روی رزرو)
// body: { equipmentId?, equipmentValueRial?, days, coverage, apply?, reservationId? }
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const {
      equipmentId,
      equipmentValueRial,
      days,
      coverage,
      apply,
      reservationId,
    } = body as {
      equipmentId?: string;
      equipmentValueRial?: number;
      days?: number;
      coverage?: string;
      apply?: boolean;
      reservationId?: string;
    };

    const ctx = await getAuthContext(req);
    if (!ctx) {
      return NextResponse.json(
        { success: false, error: "احراز هویت الزامی است" },
        { status: 401 }
      );
    }
    const tenantId = ctx.tenantId;

    if (!coverage || !VALID_COVERAGES.includes(coverage as InsuranceCoverage)) {
      return NextResponse.json(
        { success: false, error: "نوع پوشش بیمه نامعتبر است" },
        { status: 400 }
      );
    }

    const daysN = Math.trunc(Number(days));
    if (!Number.isFinite(daysN) || daysN < 1 || daysN > 3650) {
      return NextResponse.json(
        { success: false, error: "مدت اجاره نامعتبر است (۱ تا ۳۶۵۰ روز)" },
        { status: 400 }
      );
    }

    // ارزش تجهیز: یا از خودِ تجهیز (قیمت خرید) یا مقدار ارسالی
    let equipmentValue: number;
    let equipmentName: string | null = null;
    if (equipmentId) {
      const equipment = await db.equipment.findFirst({
        where: { id: equipmentId, tenantId, deletedAt: null },
        select: { name: true, code: true, purchasePrice: true },
      });
      if (!equipment) {
        return NextResponse.json(
          { success: false, error: "تجهیز یافت نشد" },
          { status: 404 }
        );
      }
      if (equipment.purchasePrice <= 0) {
        return NextResponse.json(
          {
            success: false,
            error:
              "قیمت خرید این تجهیز ثبت نشده است — مبنای محاسبهٔ بیمه وجود ندارد",
          },
          { status: 400 }
        );
      }
      equipmentValue = equipment.purchasePrice;
      equipmentName = equipment.name;
    } else {
      equipmentValue = Math.max(0, Math.trunc(Number(equipmentValueRial) || 0));
      if (equipmentValue <= 0) {
        return NextResponse.json(
          {
            success: false,
            error: "ارزش تجهیز برای محاسبهٔ بیمه الزامی است (یا تجهیز را انتخاب کنید)",
          },
          { status: 400 }
        );
      }
    }

    const moneyErr = validateRentalMoney({ "ارزش تجهیز": equipmentValue });
    if (moneyErr) {
      return NextResponse.json(
        { success: false, error: moneyErr },
        { status: 400 }
      );
    }

    const settings = await getRentalInsuranceSettings();
    const quote = calculateInsuranceQuote(
      { equipmentValueRial: equipmentValue, days: daysN, coverage: coverage as InsuranceCoverage },
      settings
    );

    // ─── اعمال روی رزرو (اختیاری) ───
    if (apply) {
      if (!reservationId) {
        return NextResponse.json(
          { success: false, error: "برای اعمال بیمه، شناسهٔ رزرو الزامی است" },
          { status: 400 }
        );
      }
      if (quote.premiumRial <= 0) {
        return NextResponse.json(
          { success: false, error: "حق بیمهٔ قابل اعمالی محاسبه نشد" },
          { status: 400 }
        );
      }

      const reservation = await db.reservation.findFirst({
        where: { id: reservationId, tenantId, deletedAt: null },
      });
      if (!reservation) {
        return NextResponse.json(
          { success: false, error: "رزرو یافت نشد" },
          { status: 404 }
        );
      }

      // الگوی محاسبهٔ مبلغ نهایی — سازگار با reservations/[id]
      // (جمع جزء − تخفیف + خسارت + دیرکرد + حق بیمه)
      const totalAmount = Math.max(
        0,
        reservation.subtotal -
          reservation.discount +
          reservation.damageFee +
          reservation.lateFee +
          quote.premiumRial
      );
      const totalErr = validateRentalMoney({
        "حق بیمه": quote.premiumRial,
        "مبلغ نهایی": totalAmount,
      });
      if (totalErr) {
        return NextResponse.json(
          { success: false, error: totalErr },
          { status: 400 }
        );
      }

      const insuranceDetails = JSON.stringify({
        coverage: quote.coverage,
        equipmentValue: quote.equipmentValueRial,
        premiumRial: quote.premiumRial,
        deductiblePct: quote.breakdown.deductiblePct,
        provider: settings.providerName,
        calculatedAt: new Date().toISOString(),
      });

      const updated = await db.reservation.update({
        where: { id: reservation.id },
        data: {
          insuranceFee: quote.premiumRial,
          insuranceDetails,
          totalAmount,
        },
        include: reservationInclude,
      });

      return NextResponse.json({
        success: true,
        data: { quote, reservation: updated },
        message: "بیمهٔ اجاره به رزرو اعمال شد",
      });
    }

    return NextResponse.json({
      success: true,
      data: { quote, ...(equipmentName ? { equipmentName } : {}) },
    });
  } catch (error) {
    console.error("Rental insurance POST error:", error);
    return NextResponse.json(
      { success: false, error: "خطا در محاسبهٔ بیمه" },
      { status: 500 }
    );
  }
}
