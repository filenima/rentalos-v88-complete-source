import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/user-auth";
import { auditLog } from "@/lib/auth";
import { rateLimitCheck, getClientIp } from "@/lib/rate-limit";
import { toEnglishDigits, parseFlexibleDate, normalizePersianText } from "@/lib/persian";
import { normalizeHeaderKey, IMPORT_FIELD_DEFS } from "@/lib/import-parser";

/* ============================================================
 * Task 6-a — POST /api/import/mapped
 * درون‌ریزی «تجهیزات اجاره» با نگاشت دستی ستون‌ها (ویزارد ۴ مرحله‌ای)
 * ============================================================
 * کلاینت فایل را خودش پارس می‌کند (CSV/TSV/XLSX/XLS/JSON — سمت مرورگر)،
 * ردیف‌های نرمال‌شده + نگاشت ستون→فیلد را می‌سازد و اینجا می‌فرستد:
 *
 *   { entityType: "equipment",
 *     data: [{ name, category, serialNumber, code, purchasePrice, ... }],
 *     fileName, duplicateStrategy: "skip" | "update",
 *     mapping?: { "<هدر فایل>": "<فیلد>" } }   // فقط برای AuditLog
 *
 * الگوی route از app/api/import/route.ts پیروی می‌کند:
 * requireUser + rate-limit + AuditLog(BULK_IMPORT) + پاسخ ImportResponse.
 *
 * ویژگی‌های خاص تجهیزات:
 *  - شعبه: نام/کد شعبه → RentalBranch (تطبیق با متن نرمال‌شدهٔ فارسی)
 *  - وضعیت/کیفیت: برچسب فارسی → enum (آزاد→AVAILABLE، نو→NEW، ...)
 *  - تاریخ خرید: رشتهٔ جلالی (۱۴۰۳/۰۵/۱۲) یا سری عددی اکسل (45123)
 *  - تعداد (quantity): هر ردیف به N تجهیز همسان تبدیل می‌شود (کد EQ-###-N)
 *  - تکراری: بر اساس کد تجهیز یا شماره سریال (استراتژی skip/update)
 * ============================================================ */

export const runtime = "nodejs";

type DuplicateStrategy = "skip" | "update";

interface ImportError {
  row: number;
  message: string;
}

interface ImportResponse {
  success: boolean;
  created: number;
  updated: number;
  skipped: number;
  errors: ImportError[];
  skippedRows: ImportError[];
  error?: string;
}

const MAX_ROWS_PER_REQUEST = 5000;
/** سقف تکثیر هر ردیف توسط ستون «تعداد» — محافظ سوءاستفاده */
const MAX_QUANTITY_PER_ROW = 200;

/* ---------- برچسب فارسی → enum ---------- */

const STATUS_FA_MAP: Record<string, string> = {
  // از EQUIPMENT_STATUS_LABEL (lib/rental-format) + واریانت‌های رایج فایل‌ها
  "آزاد": "AVAILABLE", "موجود": "AVAILABLE", "آماده": "AVAILABLE", "در دسترس": "AVAILABLE",
  "اجاره داده": "RENTED", "اجاره‌داده": "RENTED", "اجاره داده شده": "RENTED", "در اجاره": "RENTED",
  "اجاره": "RENTED",
  "رزرو": "RESERVED", "رزروشده": "RESERVED", "رزرو شده": "RESERVED",
  "تعمیرات": "MAINTENANCE", "در تعمیر": "MAINTENANCE", "تعمیر": "MAINTENANCE", "سرویس": "MAINTENANCE",
  "آسیب دیده": "DAMAGED", "آسیب‌دیده": "DAMAGED", "خراب": "DAMAGED", "معیوب": "DAMAGED",
  "از رده خارج": "RETIRED", "غیرفعال": "RETIRED", "اسقاط": "RETIRED",
};

const CONDITION_FA_MAP: Record<string, string> = {
  "نو": "NEW", "جدید": "NEW", "صفر": "NEW", "کار ندیده": "NEW",
  "خوب": "GOOD", "سالم": "GOOD", "عالی": "GOOD", "کارکرده": "GOOD",
  "قابل قبول": "FAIR", "متوسط": "FAIR",
  "فرسوده": "POOR", "ضعیف": "POOR", "استهلاک بالا": "POOR",
};

const VALID_STATUS = new Set([
  "AVAILABLE", "RENTED", "RESERVED", "MAINTENANCE", "DAMAGED", "RETIRED",
]);
const VALID_CONDITION = new Set(["NEW", "GOOD", "FAIR", "POOR"]);

/* ---------- ابزارها ---------- */

function normFa(v: unknown): string {
  return normalizePersianText(String(v ?? "").trim());
}

/** عدد از سلول — ارقام فارسی/عربی + جداکننده‌های هزارگان حذف می‌شوند */
function toNumberLoose(value: unknown, fallback = 0): number {
  if (typeof value === "number") return Number.isFinite(value) ? value : fallback;
  if (typeof value !== "string") return fallback;
  const s = toEnglishDigits(value)
    .replace(/[٫/]/g, ".")
    .replace(/[,،٬\s\u00A0\u200C]/g, "");
  if (s === "") return fallback;
  const n = Number(s);
  return Number.isFinite(n) ? n : fallback;
}

/** تاریخ خرید — جلالی/میلادی/ISO از طریق parseFlexibleDate + سری عددی اکسل */
function parseEquipmentDate(value: unknown): Date | null {
  if (value == null || value === "") return null;
  // سری عددی اکسل: روزهای از 1899-12-30 — بازهٔ ۱۹۵۰ تا ۲۰۶۴
  if (typeof value === "number" && value > 18000 && value < 60000) {
    return new Date(Math.round((value - 25569) * 86_400_000));
  }
  if (typeof value === "string") {
    const s = toEnglishDigits(value.trim());
    if (/^\d{5}$/.test(s) && Number(s) > 18000 && Number(s) < 60000) {
      return new Date(Math.round((Number(s) - 25569) * 86_400_000));
    }
    return parseFlexibleDate(s);
  }
  return null;
}

/**
 * نرمال‌سازی کلیدهای ردیف — همان الگوی /api/import:
 * ۱) کلیدهای فارسی (alias های دیکشنری تجهیزات) → کلید فیلد انگلیسی
 * ۲) کلیدهای فیلد معتبر → دست‌نخورده
 */
let equipmentKeyMap: Record<string, string> | null = null;
function getEquipmentKeyMap(): Record<string, string> {
  if (!equipmentKeyMap) {
    equipmentKeyMap = {};
    for (const field of IMPORT_FIELD_DEFS.equipment) {
      for (const alias of field.aliases) {
        const nk = normalizeHeaderKey(alias);
        if (nk && !(nk in equipmentKeyMap)) equipmentKeyMap[nk] = field.key;
      }
    }
  }
  return equipmentKeyMap;
}

function normalizeRowKeys(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const keyMap = getEquipmentKeyMap();
  const validKeys = new Set(IMPORT_FIELD_DEFS.equipment.map((f) => f.key));
  for (const [rawKey, value] of Object.entries(row)) {
    const key = rawKey.trim();
    if (validKeys.has(key)) {
      out[key] = value;
      continue;
    }
    const mapped = keyMap[normalizeHeaderKey(key)];
    if (mapped && !(mapped in out)) {
      out[mapped] = value;
    }
  }
  return out;
}

/* ============================================================
 * importEquipment — هستهٔ درون‌ریزی
 * هر ردیف دقیقاً به یکی از created/updated/skipped/errors ختم می‌شود.
 * ============================================================ */
async function importEquipment(
  rowsRaw: Record<string, unknown>[],
  tenantId: string,
  req: NextRequest,
  fileName?: string,
  strategy: DuplicateStrategy = "skip"
): Promise<{
  created: number;
  updated: number;
  skipped: number;
  errors: ImportError[];
  skippedRows: ImportError[];
  equipmentCreated: number;
}> {
  const errors: ImportError[] = [];
  const skippedRows: ImportError[] = [];
  let created = 0; // ردیف‌هایی که ≥۱ تجهیز جدید ساختند
  let updated = 0;
  let skipped = 0;
  let equipmentCreated = 0; // تعداد رکورد Equipment واقعی (با تکثیر تعداد)

  /* ---- ۱) پیش‌بارگذاری (بدون کوئری سطر به سطر) ---- */
  const existing = await db.equipment.findMany({
    where: { tenantId, deletedAt: null },
    select: { id: true, code: true, serialNumber: true },
  });
  const codeMap = new Map<string, string>(); // normalized code → id
  const serialMap = new Map<string, string>(); // normalized serial → id
  for (const e of existing) {
    if (e.code) codeMap.set(normFa(e.code), e.id);
    if (e.serialNumber) serialMap.set(normFa(e.serialNumber), e.id);
  }
  const branches = await db.rentalBranch.findMany({
    where: { tenantId },
    select: { id: true, name: true, code: true },
  });
  const branchByName = new Map<string, string>();
  for (const b of branches) {
    branchByName.set(normFa(b.name), b.id);
    if (b.code) branchByName.set(normFa(b.code), b.id);
  }

  /* ---- ۲) تولید کد یکتا EQ-### (ادامه از شماره‌های موجود) ---- */
  let codeCounter = 0;
  for (const c of codeMap.keys()) {
    const m = c.match(/^eq-(\d+)$/i);
    if (m) codeCounter = Math.max(codeCounter, parseInt(m[1], 10));
  }
  const nextCode = (): string => {
    for (;;) {
      codeCounter += 1;
      const candidate = `EQ-${String(codeCounter).padStart(3, "0")}`;
      if (!codeMap.has(normFa(candidate))) return candidate;
    }
  };
  const seenCodes = new Set<string>(); // کدهای دیده‌شده در همین فایل
  const seenSerials = new Set<string>();

  /* ---- ۳) طبقه‌بندی ردیف‌ها ---- */
  const creates: { row: number; data: Record<string, unknown> }[] = [];
  const updates: { row: number; id: string; data: Record<string, unknown> }[] = [];

  for (let i = 0; i < rowsRaw.length; i++) {
    const row = normalizeRowKeys(rowsRaw[i]);
    const idx = i + 1;
    try {
      const name = String(row.name ?? "").trim();
      if (!name) {
        // سطر جمع/خالی/مزاحم — مثل ایمپورت کالاها رد شود، نه خطا
        const values = Object.values(row);
        const hasNumeric = values.some((v) => {
          const n = toEnglishDigits(String(v ?? "").trim());
          return n !== "" && /^-?[\d.,]+$/.test(n) && Number(n.replace(/[.,]/g, "")) !== 0;
        });
        const hasText = values.some(
          (v) => String(v ?? "").trim() !== "" && /[A-Za-z\u0600-\u06FF]{2,}/.test(String(v))
        );
        if (hasNumeric) {
          skipped++;
          skippedRows.push({ row: idx, message: "سطر جمع کل/بدون نام — وارد نشد" });
        } else if (!hasText) {
          skipped++;
          skippedRows.push({ row: idx, message: "سطر خالی/مزاحم — وارد نشد" });
        } else {
          errors.push({ row: idx, message: "نام تجهیز الزامی است" });
        }
        continue;
      }

      const category = String(row.category ?? "").trim() || "سایر";
      const serialRaw = String(row.serialNumber ?? "").trim();
      const serial = serialRaw || null;
      const brand = String(row.brand ?? "").trim() || null;
      const model = String(row.model ?? "").trim() || null;
      const description = String(row.description ?? "").trim() || null;
      const imageUrl = String(row.imageUrl ?? "").trim() || null;
      const qrToken = String(row.qrToken ?? "").trim() || null;
      const purchasePrice = Math.max(0, Math.trunc(toNumberLoose(row.purchasePrice, 0)));
      const dailyRate = Math.max(0, Math.trunc(toNumberLoose(row.dailyRate, 0)));
      const weeklyRateRaw = row.weeklyRate;
      const monthlyRateRaw = row.monthlyRate;
      const depositAmount = Math.max(0, Math.trunc(toNumberLoose(row.depositAmount, 0)));
      const purchaseDate = parseEquipmentDate(row.purchaseDate);
      const branchId = row.branch ? branchByName.get(normFa(row.branch)) ?? null : null;

      // وضعیت — برچسب فارسی یا enum انگلیسی
      const statusRaw = normFa(row.status).toUpperCase().replace(/\s+/g, "_");
      const status = VALID_STATUS.has(statusRaw)
        ? statusRaw
        : STATUS_FA_MAP[normFa(row.status)] ?? "AVAILABLE";
      const conditionRaw = normFa(row.condition).toUpperCase();
      const condition = VALID_CONDITION.has(conditionRaw)
        ? conditionRaw
        : CONDITION_FA_MAP[normFa(row.condition)] ?? "NEW";

      // تعداد (تکثیر ردیف) — سقف ۲۰۰
      const quantity = Math.min(
        MAX_QUANTITY_PER_ROW,
        Math.max(1, Math.trunc(toNumberLoose(row.quantity, 1)))
      );

      const baseData = {
        tenantId,
        name,
        category,
        serialNumber: serial,
        brand,
        model,
        description,
        imageUrl,
        purchasePrice,
        purchaseDate,
        dailyRate,
        weeklyRate:
          weeklyRateRaw == null || String(weeklyRateRaw).trim() === ""
            ? null
            : Math.max(0, Math.trunc(toNumberLoose(weeklyRateRaw, 0))),
        monthlyRate:
          monthlyRateRaw == null || String(monthlyRateRaw).trim() === ""
            ? null
            : Math.max(0, Math.trunc(toNumberLoose(monthlyRateRaw, 0))),
        depositAmount,
        status,
        condition,
        branchId,
        currentBranchId: branchId,
      };

      /* ---- تکراری‌ها: کد تجهیز یا شماره سریال ---- */
      const codeRaw = String(row.code ?? "").trim();
      const normCode = normFa(codeRaw);
      const normSerial = normFa(serialRaw);
      const existingId =
        (normCode ? codeMap.get(normCode) : undefined) ||
        (normSerial ? serialMap.get(normSerial) : undefined);
      const dupInFile =
        (normCode !== "" && seenCodes.has(normCode)) ||
        (normSerial !== "" && seenSerials.has(normSerial));
      if (normCode !== "") seenCodes.add(normCode);
      if (normSerial !== "") seenSerials.add(normSerial);

      if (existingId || dupInFile) {
        const reason =
          normCode !== "" && codeMap.get(normCode) && existingId === codeMap.get(normCode)
            ? `کد تجهیز «${codeRaw}» قبلاً ثبت شده`
            : normSerial !== "" && serialMap.get(normSerial) && existingId === serialMap.get(normSerial)
              ? `شماره سریال «${serialRaw}» قبلاً ثبت شده`
              : normCode !== "" && seenCodes.has(normCode)
                ? `کد «${codeRaw}» در همین فایل تکرار شده`
                : `شماره سریال «${serialRaw}» در همین فایل تکرار شده`;
        if (strategy === "update" && existingId) {
          updates.push({
            row: idx,
            id: existingId,
            data: {
              name: baseData.name,
              category: baseData.category,
              ...(serial ? { serialNumber: serial } : {}),
              ...(brand ? { brand } : {}),
              ...(model ? { model } : {}),
              ...(description ? { description } : {}),
              ...(imageUrl ? { imageUrl } : {}),
              purchasePrice,
              ...(purchaseDate ? { purchaseDate } : {}),
              dailyRate,
              ...(baseData.weeklyRate != null ? { weeklyRate: baseData.weeklyRate } : {}),
              ...(baseData.monthlyRate != null ? { monthlyRate: baseData.monthlyRate } : {}),
              depositAmount,
              ...(row.status ? { status } : {}),
              ...(row.condition ? { condition } : {}),
              ...(row.branch ? { branchId, currentBranchId: branchId } : {}),
            },
          });
        } else if (strategy === "update" && dupInFile) {
          // تکراری داخل فایل با استراتژی update — ردیف دوم به بعد معنا ندارد
          skipped++;
          skippedRows.push({ row: idx, message: `${reason} — رد شد` });
        } else {
          skipped++;
          skippedRows.push({ row: idx, message: reason });
        }
        continue;
      }

      /* ---- ایجاد (با تکثیر تعداد) ---- */
      const rowCode = codeRaw || nextCode();
      if (codeMap.has(normCode) && normCode !== "") {
        // کد کاربر که قبلاً در DB هست — اینجا نمی‌رسد (بالا هندل شد)، محافظ اضافی
        skipped++;
        skippedRows.push({ row: idx, message: `کد تجهیز «${codeRaw}» قبلاً ثبت شده` });
        continue;
      }
      if (normCode !== "") codeMap.set(normCode, `new:${idx}`);
      creates.push({
        row: idx,
        data: {
          ...baseData,
          code: rowCode,
          // سریال ساخت خودکار مثل POST /api/rental/equipment
          qrToken: qrToken ?? `QR-${rowCode}`,
          serialNumber: serial,
        },
      });
      // ردیف‌های تکثیرشده (تعداد > ۱) — کدهای ادامه‌دار EQ-###-2/3/...
      for (let q = 2; q <= quantity; q++) {
        const extraCode = codeRaw ? `${codeRaw}-${q}` : nextCode();
        codeMap.set(normFa(extraCode), `new:${idx}:${q}`);
        creates.push({
          row: idx,
          data: {
            ...baseData,
            code: extraCode,
            qrToken: `QR-${extraCode}`,
            // سریال یکتا برای نسخه‌های تکثیرشده
            serialNumber: serial ? `${serial} #${q}` : null,
          },
        });
      }
    } catch (err) {
      errors.push({
        row: idx,
        message: err instanceof Error ? err.message : "خطا در پردازش ردیف تجهیز",
      });
    }
  }

  /* ---- ۴) درج گروهی (چانک‌های ۲۰۰تایی) + fallback سطری ---- */
  const BATCH = 200;
  const failedRows = new Set<number>();
  for (let i = 0; i < creates.length; i += BATCH) {
    const batch = creates.slice(i, i + BATCH);
    try {
      const res = await db.equipment.createMany({ data: batch.map((b) => b.data) });
      equipmentCreated += res.count;
    } catch {
      // شکست دسته‌ای → درج سطری برای نسبت‌دادن خطا به ردیف دقیق
      for (const item of batch) {
        try {
          await db.equipment.create({ data: item.data });
          equipmentCreated += 1;
        } catch (err) {
          failedRows.add(item.row);
          errors.push({
            row: item.row,
            message:
              err instanceof Error && /unique/i.test(err.message)
                ? `کد تجهیز «${String(item.data.code ?? "")}» تکراری است`
                : err instanceof Error
                  ? err.message.slice(0, 200)
                  : "خطا در ایجاد تجهیز",
          });
        }
      }
    }
    // ردیف‌های یکتای این چانک → created (فقط اگر خطای سطری نخورده باشند)
    const rowsDone = new Set(batch.map((b) => b.row));
    for (const r of rowsDone) {
      if (!failedRows.has(r)) created++;
    }
  }

  /* ---- ۵) به‌روزرسانی‌ها ---- */
  for (const u of updates) {
    try {
      await db.equipment.update({ where: { id: u.id }, data: u.data });
      updated++;
    } catch (err) {
      errors.push({
        row: u.row,
        message: err instanceof Error ? err.message.slice(0, 200) : "خطا در به‌روزرسانی تجهیز",
      });
    }
  }

  await auditLog({
    tenantId,
    action: "BULK_IMPORT",
    entity: "Equipment",
    entityId: "bulk",
    changes: {
      count: equipmentCreated,
      updated,
      skipped,
      errors: errors.length,
      total: rowsRaw.length,
      fileName: fileName ?? null,
    },
    req,
  });

  return { created, updated, skipped, errors, skippedRows, equipmentCreated };
}

/* ============================================================
 * Route
 * ============================================================ */
export async function POST(req: NextRequest) {
  try {
    // احراز هویت — فقط کاربران واردشده (الگوی /api/import)
    const auth = await requireUser(req);
    if ("error" in auth) return auth.error;
    const tenantId = auth.user.tenantId;

    // Rate limiting (per-IP) — هم‌سطح bulk-import
    const ip = getClientIp(req);
    const rl = rateLimitCheck(`mapped-import:${ip}`, 240, 60_000);
    if (!rl.ok) {
      return NextResponse.json(
        {
          success: false,
          created: 0,
          updated: 0,
          skipped: 0,
          errors: [],
          skippedRows: [],
          error: "درخواست بیش از حد. کمی بعد تلاش کنید.",
        } satisfies ImportResponse,
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const entityType = String(body.entityType ?? "");
    if (entityType !== "equipment") {
      return NextResponse.json(
        {
          success: false,
          created: 0,
          updated: 0,
          skipped: 0,
          errors: [],
          skippedRows: [],
          error: "نوع موجودیت نامعتبر است — این مسیر فقط «تجهیزات اجاره» را می‌پذیرد",
        } satisfies ImportResponse,
        { status: 400 }
      );
    }
    const data: Record<string, unknown>[] = Array.isArray(body.data) ? body.data : [];
    if (data.length === 0) {
      return NextResponse.json(
        {
          success: false,
          created: 0,
          updated: 0,
          skipped: 0,
          errors: [],
          skippedRows: [],
          error: "داده‌ای برای وارد کردن وجود ندارد",
        } satisfies ImportResponse,
        { status: 400 }
      );
    }
    if (data.length > MAX_ROWS_PER_REQUEST) {
      return NextResponse.json(
        {
          success: false,
          created: 0,
          updated: 0,
          skipped: 0,
          errors: [],
          skippedRows: [],
          error: `حداکثر ${MAX_ROWS_PER_REQUEST} ردیف در هر درخواست مجاز است`,
        } satisfies ImportResponse,
        { status: 400 }
      );
    }

    const strategy: DuplicateStrategy = body.duplicateStrategy === "update" ? "update" : "skip";
    const fileName = typeof body.fileName === "string" ? body.fileName.slice(0, 200) : undefined;

    // سهمیه تجهیز پلن — مثل POST /api/rental/equipment (منع قطعی، نه silent)
    const { checkEquipmentQuota, quotaResponse } = await import("@/lib/license-quota");
    const quota = await checkEquipmentQuota(tenantId);
    if (!quota.ok && quota.limit >= 0) {
      return quotaResponse(quota);
    }
    if (quota.limit >= 0) {
      // ردیف‌های در حال ایجاد (با تکثیر تعداد) نباید از سهمیه رد شوند
      const planned = data.reduce((sum, r) => {
        const q = Math.min(
          MAX_QUANTITY_PER_ROW,
          Math.max(1, Math.trunc(toNumberLoose(r.quantity, 1)))
        );
        return sum + q;
      }, 0);
      if (quota.current + planned > quota.limit) {
        return NextResponse.json(
          {
            success: false,
            created: 0,
            updated: 0,
            skipped: 0,
            errors: [],
            skippedRows: [],
            error:
              `سهمیه تجهیزات پلن شما کافی نیست — ${quota.limit} تجهیز مجاز، ${quota.current} ثبت شده و این فایل ${planned} تجهیز می‌سازد. ` +
              "پلن خود را ارتقا دهید یا فایل را کوچک‌تر کنید.",
            upgrade: true,
            plan: quota.plan,
            limit: quota.limit,
            current: quota.current,
          } satisfies ImportResponse,
          { status: 403 }
        );
      }
    }

    const result = await importEquipment(data, tenantId, req, fileName, strategy);

    return NextResponse.json({
      success: true,
      created: result.created,
      updated: result.updated,
      skipped: result.skipped,
      errors: result.errors,
      skippedRows: result.skippedRows,
      equipmentCreated: result.equipmentCreated,
    } satisfies ImportResponse & { equipmentCreated: number });
  } catch (error) {
    console.error("Mapped import error:", error);
    return NextResponse.json(
      {
        success: false,
        created: 0,
        updated: 0,
        skipped: 0,
        errors: [],
        skippedRows: [],
        error: "خطا در وارد کردن داده — ساختار فایل را بررسی کنید و دوباره تلاش کنید",
      } satisfies ImportResponse,
      { status: 500 }
    );
  }
}
