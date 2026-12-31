"use client";

/* ============================================================
 * Task 6-a — ویزارد حرفه‌ای ۴ مرحله‌ای درون‌ریزی
 * components/modules/import-wizard.tsx
 * ============================================================
 * خواستهٔ مالک: «کاربر فایلی می‌فرستاد؛ ستون‌هایی که درست تشخیص
 * داده نمی‌شوند را کاربر بتواند دستی انتخاب کند آن ستون برای
 * چیست، بعد درون‌ریزی شود.»
 *
 * مرحله ۱ — بارگذاری: drag&drop/انتخاب فایل (CSV/TXT/TSV/XLSX/XLS/JSON)،
 *   نمایش حجم، انتخاب شیت (اکسل چند-شیتی)، پیش‌نمایش ۱۰ ردیف اول.
 * مرحله ۲ — نگاشت ستون‌ها (هسته): جدول «هر ستون فایل + ۳ نمونه + انتخاب
 *   فیلد مقصد یا نادیده‌گرفتن». تشخیص خودکار با هدرهای فارسی/انگلیسی،
 *   بج «خودکار»، ستون بدون نگاشت کهربایی، فیلد اجباری قرمز تا نگاشت شود،
 *   پیش‌نمایش اعتبارسنجی ۵ ردیف با پرچم خطا (ارقام فارسی نرمال می‌شوند).
 * مرحله ۳ — درون‌ریزی: نوار پیشرفت + شمارندهٔ ردیف (انجام/کل)، ارسال
 *   چانکی ۲۵۰تایی با نردبان تلاش مجدد، خطای هر ردیف جمع می‌شود.
 * مرحله ۴ — گزارش: موفق/ناموفق، دانلود CSV خطاها، درون‌ریزی مجدد فقط
 *   ردیف‌های ناموفق.
 *
 * موجودیت‌ها: محصولات/مشتریان/فاکتورها (POST /api/import) +
 * تجهیزات اجاره (POST /api/import/mapped — مدل Equipment رنتال).
 * پارس کاملاً سمت کلاینت (SheetJS برای XLSX/XLS؛ دیکودر cp1256/UTF-16
 * برای CSV هلو/سپیدار) — سرور فقط JSON نرمال‌شده می‌گیرد.
 * ============================================================ */

import * as React from "react";
import {
  Upload,
  FileSpreadsheet,
  FileJson,
  FileText,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Eye,
  Package,
  Users,
  ShoppingCart,
  Wrench,
  Loader2,
  Wand2,
  Sparkles,
  SlidersHorizontal,
  Table2,
  ClipboardPaste,
  Wallet,
  BookmarkPlus,
  RefreshCw,
  RotateCcw,
  ArrowLeft,
  ArrowRight,
  Download,
  ChevronDown,
  Info,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { cn } from "@/lib/utils";
import { toPersianDigits, toEnglishDigits } from "@/lib/persian";
import { authFetch } from "@/lib/auth-fetch";
import { useToast } from "@/hooks/use-toast";
import {
  decodeBuffer,
  detectDelimiter,
  parseCsvMatrix,
  normalizeDigits,
  isBlankOrNumeric,
  combineCategory,
  parseMatrixSmart,
  IMPORT_FIELD_DEFS,
  autoDetectMapping,
  inferMappingFromData,
  guessEntityFromHeaders,
} from "@/lib/import-parser";
import type { FieldDef, ImportEntityKind } from "@/lib/import-parser";

/* ============================================================
 * انواع و ثابت‌ها
 * ============================================================ */

type ImportEntity = "products" | "customers" | "invoices" | "equipment";
type WizardStep = 1 | 2 | 3 | 4;
type DuplicateStrategy = "skip" | "update";
/** واحد پول فایل — برای تجهیزات (DB ریال است؛ فرم‌های رنتال تومانی‌اند) */
type CurrencyUnit = "toman" | "rial";

/** entityType که API انتظار دارد: customers → parties */
const apiEntity = (e: ImportEntity): "products" | "parties" | "invoices" | "equipment" =>
  e === "customers" ? "parties" : e;

const MAX_IMPORT_ROWS = 100000;
const IMPORT_CHUNK_SIZE = 250;

/* زمان‌بندی تلاش مجدد چانک (ثانیه) — پوشش چرخهٔ بازیابی سرور */
const RETRY_WAITS_SEC = [4, 12, 35, 70, 120];
const CHUNK_TIMEOUT_MS = 240_000;

const ENTITY_META: Record<
  ImportEntity,
  { label: string; icon: React.ElementType; fields: FieldDef[] }
> = {
  products: { label: "محصولات", icon: Package, fields: IMPORT_FIELD_DEFS.products },
  customers: { label: "مشتریان", icon: Users, fields: IMPORT_FIELD_DEFS.customers },
  invoices: { label: "فاکتورها", icon: ShoppingCart, fields: IMPORT_FIELD_DEFS.invoices },
  equipment: { label: "تجهیزات اجاره", icon: Wrench, fields: IMPORT_FIELD_DEFS.equipment },
};

const STEPS: { n: WizardStep; label: string; icon: React.ElementType }[] = [
  { n: 1, label: "بارگذاری فایل", icon: Upload },
  { n: 2, label: "نگاشت ستون‌ها", icon: SlidersHorizontal },
  { n: 3, label: "درون‌ریزی", icon: RefreshCw },
  { n: 4, label: "گزارش", icon: CheckCircle2 },
];

/* فیلدهای عددی (محصولات/فاکتورها) — ارقام فارسی نرمال می‌شوند */
const NUMERIC_FIELDS = new Set([
  "salePrice",
  "purchasePrice",
  "purchasePriceAvg",
  "purchasePriceLast",
  "wholesalePrice",
  "total",
  "stock",
]);

/* فیلدهای پولی تجهیزات (ریال در DB) */
const EQUIPMENT_MONEY_FIELDS = new Set([
  "purchasePrice",
  "dailyRate",
  "weeklyRate",
  "monthlyRate",
  "depositAmount",
]);

/* برچسب فارسی → enum (پیش‌نمایش کلاینت؛ سرور نسخهٔ معتبر خودش را دارد) */
const STATUS_FA_PREVIEW: Record<string, string> = {
  "آزاد": "AVAILABLE", "موجود": "AVAILABLE", "آماده": "AVAILABLE", "در دسترس": "AVAILABLE",
  "اجاره داده": "RENTED", "اجاره‌داده": "RENTED", "اجاره داده شده": "RENTED", "در اجاره": "RENTED", "اجاره": "RENTED",
  "رزرو": "RESERVED", "رزروشده": "RESERVED", "رزرو شده": "RESERVED",
  "تعمیرات": "MAINTENANCE", "در تعمیر": "MAINTENANCE", "تعمیر": "MAINTENANCE", "سرویس": "MAINTENANCE",
  "آسیب دیده": "DAMAGED", "آسیب‌دیده": "DAMAGED", "خراب": "DAMAGED", "معیوب": "DAMAGED",
  "از رده خارج": "RETIRED", "غیرفعال": "RETIRED", "اسقاط": "RETIRED",
};
const STATUS_FA_LABEL: Record<string, string> = {
  AVAILABLE: "آزاد", RENTED: "اجاره‌داده", RESERVED: "رزروشده",
  MAINTENANCE: "تعمیرات", DAMAGED: "آسیب‌دیده", RETIRED: "از رده خارج",
};
const CONDITION_FA_PREVIEW: Record<string, string> = {
  "نو": "NEW", "جدید": "NEW", "صفر": "NEW",
  "خوب": "GOOD", "سالم": "GOOD", "عالی": "GOOD", "کارکرده": "GOOD",
  "قابل قبول": "FAIR", "متوسط": "FAIR",
  "فرسوده": "POOR", "ضعیف": "POOR",
};
const CONDITION_FA_LABEL: Record<string, string> = {
  NEW: "نو", GOOD: "خوب", FAIR: "قابل قبول", POOR: "فرسوده",
};

interface RowError {
  row: number;
  message: string;
}

interface ImportSummary {
  entity: ImportEntity;
  fileName: string;
  totalRows: number;
  rowsSent: number;
  created: number;
  updated: number;
  skipped: number;
  failed: number;
  equipmentCreated?: number;
  errors: RowError[];
  skippedDetails: RowError[];
  finishedAt: string;
  duplicateStrategy: DuplicateStrategy;
}

interface SheetMeta {
  name: string;
  rowCount: number;
}

/** نتیجهٔ پارس اولیهٔ فایل — ماتریس شیت‌ها در ref نگه داشته می‌شود */
interface ParsedSource {
  format: "csv" | "xlsx" | "json";
  info: string;
  sheets: SheetMeta[];
  reassemble: boolean;
  delimiter: string;
}

/* ============================================================
 * پروفایل‌های نگاشت ذخیره‌شده (localStorage — همان کلید قبلی)
 * ============================================================ */
const MAPPING_PROFILES_KEY = "hoshhesab_import_mapping_profiles";

interface MappingProfile {
  entity: ImportEntity;
  mapping: Record<string, string>; // فیلد API → نام هدر فایل قبلی
  savedAt: number;
}

function loadMappingProfiles(): MappingProfile[] {
  try {
    const raw = localStorage.getItem(MAPPING_PROFILES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as MappingProfile[]) : [];
  } catch {
    return [];
  }
}

function saveMappingProfile(profile: MappingProfile): void {
  try {
    const profiles = loadMappingProfiles();
    const next = [...profiles.filter((p) => p.entity !== profile.entity), profile].slice(-3);
    localStorage.setItem(MAPPING_PROFILES_KEY, JSON.stringify(next));
  } catch {
    /* localStorage not available — ignore */
  }
}

/* ============================================================
 * ابزارهای کمکی
 * ============================================================ */

function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "۰ بایت";
  if (bytes < 1024) return `${toPersianDigits(bytes)} بایت`;
  if (bytes < 1024 * 1024) return `${toPersianDigits((bytes / 1024).toFixed(1))} کیلوبایت`;
  return `${toPersianDigits((bytes / (1024 * 1024)).toFixed(2))} مگابایت`;
}

function downloadBlob(content: string, mime: string, fileName: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/** ۳ مقدار پر اول یک ستون — نمونهٔ نگاشت */
function sampleValues(header: string, rows: Record<string, string>[], count = 3): string[] {
  const out: string[] = [];
  for (const row of rows) {
    const v = (row[header] ?? "").trim();
    if (v !== "") out.push(v);
    if (out.length >= count) break;
  }
  return out;
}

/** آیا مقدار تاریخ، سری عددی اکسل است (۱۹۵۰ تا ۲۰۶۴) */
function isExcelSerialDate(v: string): boolean {
  return /^\d{5}$/.test(v) && Number(v) > 18000 && Number(v) < 60000;
}

/* ============================================================
 * پارس فایل — همهٔ فرمت‌ها + شیت‌های اکسل
 * ============================================================ */

async function parseFileSource(
  file: File,
  matrices: React.MutableRefObject<Record<string, string[][]>>,
  jsonTable: React.MutableRefObject<{ headers: string[]; rows: Record<string, string>[] } | null>
): Promise<ParsedSource> {
  const lowerName = file.name.toLowerCase();
  const isJson = lowerName.endsWith(".json");
  // FIX(v8-import): ODS (لیبره‌آفیس/اپن‌آفیس) هم با SheetJS خوانده می‌شود
  const isXlsx =
    lowerName.endsWith(".xlsx") || lowerName.endsWith(".xls") || lowerName.endsWith(".ods");

  /* --- JSON: آرایه‌ای از رکوردها --- */
  if (isJson) {
    const text = await file.text();
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error("فایل JSON نامعتبر است");
    }
    const arr = Array.isArray(parsed)
      ? parsed
      : Array.isArray((parsed as Record<string, unknown>)?.data)
        ? (parsed as Record<string, unknown>).data
        : null;
    if (!arr || !Array.isArray(arr) || arr.length === 0) {
      throw new Error("ساختار JSON پشتیبانی نمی‌شود — باید آرایه‌ای از رکوردها باشد");
    }
    const rows = (arr as Record<string, unknown>[]).map((r) =>
      Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v == null ? "" : String(v)]))
    );
    const headers = Array.from(new Set(rows.flatMap((r) => Object.keys(r))));
    jsonTable.current = { headers, rows };
    matrices.current = {};
    return {
      format: "json",
      info: "JSON",
      sheets: [{ name: "JSON", rowCount: rows.length }],
      reassemble: false,
      delimiter: ",",
    };
  }

  /* --- XLSX/XLS — SheetJS (پشتیبانی XLS قدیمی BIFF)؛ همهٔ شیت‌ها --- */
  if (isXlsx) {
    const XLSX = await import("xlsx");
    const buffer = await file.arrayBuffer();
    let workbook: import("xlsx").WorkBook;
    try {
      workbook = XLSX.read(buffer, { type: "array", codepage: 65001 });
    } catch {
      throw new Error(
        "فایل اکسل قابل خواندن نیست — فایل را در اکسل باز کنید و «ذخیره با نام» با نوع xlsx/csv بگیرید"
      );
    }
    if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
      throw new Error("فایل اکسل هیچ شیتی ندارد");
    }
    const out: Record<string, string[][]> = {};
    const sheets: SheetMeta[] = [];
    for (const sheetName of workbook.SheetNames) {
      const sheet = workbook.Sheets[sheetName];
      if (!sheet) continue;
      const m = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
        header: 1,
        raw: false,
        defval: "",
        blankrows: false,
      });
      const matrix = (Array.isArray(m) ? m : []).map((r) =>
        (Array.isArray(r) ? r : [r]).map((c) => (c == null ? "" : String(c)))
      );
      out[sheetName] = matrix;
      sheets.push({ name: sheetName, rowCount: matrix.length });
    }
    if (sheets.length === 0) throw new Error("هیچ شیت قابل خواندنی در فایل اکسل پیدا نشد");
    matrices.current = out;
    jsonTable.current = null;
    return {
      format: "xlsx",
      info: "اکسل",
      sheets,
      // قیمت‌های اکسل تک‌سلولی هستند → بدون بازچینش گروه‌های هزارگان
      reassemble: false,
      delimiter: ",",
    };
  }

  /* --- CSV / TXT / TSV — دیکود واقعی (cp1256/UTF-16/UTF-8 + BOM) --- */
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  if (bytes.length >= 2 && bytes[0] === 0x50 && bytes[1] === 0x4b) {
    throw new Error(
      "این فایل اکسل (XLSX) است اما پسوند CSV دارد — پسوند فایل را اصلاح کنید یا فایل را در اکسل باز و CSV ذخیره کنید"
    );
  }
  const { text, encoding } = decodeBuffer(bytes);
  const delimiter = detectDelimiter(text);
  const matrix = parseCsvMatrix(text, delimiter);
  if (matrix.length === 0) {
    const delimLabel =
      delimiter === "," ? "کاما" : delimiter === ";" ? "سمی‌کالن" : delimiter === "\t" ? "Tab" : "|";
    throw new Error(
      `فایل بعد از دیکد خالی ماند (انکودینگ: ${encoding}، جداکننده: ${delimLabel}). ` +
        "پیشنهاد: فایل را در اکسل/نوت‌پد باز کنید و با فرمت CSV UTF-8 دوباره ذخیره کنید."
    );
  }
  matrices.current = { "CSV": matrix };
  jsonTable.current = null;
  const encodingLabel =
    encoding === "windows-1256"
      ? "Windows-1256"
      : encoding === "utf-8"
        ? "UTF-8"
        : encoding === "utf-8bom"
          ? "UTF-8 (BOM)"
          : encoding.toUpperCase();
  return {
    format: "csv",
    info: `${encodingLabel}`,
    sheets: [{ name: "CSV", rowCount: matrix.length }],
    reassemble: true,
    delimiter,
  };
}

/* ============================================================
 * ساخت نگاشت ستون‌محور از فیلد‌محور + تشخیص خودکار
 * ============================================================ */

interface MappingSetup {
  columnMapping: Record<string, string>; // هدر → فیلد ("" = نادیده)
  autoColumns: string[]; // هدرهایی که خودکار تشخیص شدند (بج «خودکار»)
  inferredFields: Record<string, string>; // فیلد → دلیل استنتاج هوشمند
  mappedCount: number;
}

function setupColumnMapping(
  headers: string[],
  rows: Record<string, string>[],
  entity: ImportEntity,
  reapplyProfile: boolean
): MappingSetup {
  const columnMapping: Record<string, string> = {};
  for (const h of headers) columnMapping[h] = "";

  const auto = autoDetectMapping(headers, entity);
  // پروفایل ذخیره‌شدهٔ کاربر (نگاشت اصلاح‌شدهٔ قبلی) — ستون‌های هم‌نام
  let effective: Record<string, string> = { ...auto };
  if (reapplyProfile) {
    const saved = loadMappingProfiles().find((p) => p.entity === entity);
    if (saved && Object.keys(saved.mapping).length > 0) {
      const merged: Record<string, string> = {};
      for (const [fieldKey, header] of Object.entries(saved.mapping)) {
        if (headers.includes(header)) merged[fieldKey] = header;
      }
      for (const [fieldKey, header] of Object.entries(auto)) {
        if (!(fieldKey in merged)) merged[fieldKey] = header;
      }
      effective = merged;
    }
  }
  // استنتاج از الگوی داده‌ها برای فیلدهای باقی‌مانده
  const inference = inferMappingFromData(headers, rows, entity, effective);
  if (Object.keys(inference.mapping).length > 0) {
    effective = { ...effective, ...inference.mapping };
  }

  const autoSet = new Set<string>();
  for (const [fieldKey, header] of Object.entries(effective)) {
    if (header && header in columnMapping) {
      columnMapping[header] = fieldKey;
      if (auto[fieldKey] === header || inference.mapping[fieldKey] === header) {
        autoSet.add(header);
      }
    }
  }
  let mappedCount = 0;
  for (const v of Object.values(columnMapping)) if (v) mappedCount++;
  return {
    columnMapping,
    autoColumns: Array.from(autoSet),
    inferredFields: inference.reasons,
    mappedCount,
  };
}

/* ============================================================
 * اعتبارسنجی + ساخت ردیف‌های API
 * ============================================================ */

interface ValidationResult {
  errors: RowError[];
  warnings: RowError[];
}

function validateMappedRows(
  rows: Record<string, string>[],
  f2h: Record<string, string>, // فیلد → هدر
  entity: ImportEntity,
  currencyUnit: CurrencyUnit,
  knownBranches: Set<string>
): ValidationResult {
  const errors: RowError[] = [];
  const warnings: RowError[] = [];
  const fields = ENTITY_META[entity].fields;
  const moneyScale = currencyUnit === "toman" ? 10 : 1;

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const idx = i + 1;
    for (const f of fields) {
      const header = f2h[f.key];
      if (!header) continue;
      const value = (row[header] ?? "").trim();
      if (!value) {
        if (f.required) {
          errors.push({ row: idx, message: `«${f.label}» (ستون «${header}») خالی است` });
        }
        continue;
      }
      /* --- عددی بودن قیمت‌ها/موجودی (محصولات/فاکتور) --- */
      if (entity !== "equipment" && NUMERIC_FIELDS.has(f.key)) {
        const n = Number(normalizeDigits(value));
        if (Number.isNaN(n) || n < 0) {
          errors.push({ row: idx, message: `«${f.label}» عددی نیست: «${value.slice(0, 30)}»` });
        }
        continue;
      }
      /* --- تجهیزات --- */
      if (entity === "equipment") {
        if (EQUIPMENT_MONEY_FIELDS.has(f.key)) {
          const n = Number(normalizeDigits(value));
          if (Number.isNaN(n) || n < 0) {
            errors.push({ row: idx, message: `«${f.label}» عددی نیست: «${value.slice(0, 30)}»` });
          } else if (n * moneyScale > 9_000_000_000) {
            errors.push({
              row: idx,
              message: `«${f.label}» بیش از حد بزرگ است (${value.slice(0, 30)}) — واحد پول فایل را بررسی کنید`,
            });
          }
          continue;
        }
        if (f.key === "quantity") {
          const n = Number(normalizeDigits(value));
          if (Number.isNaN(n) || n < 1 || Math.trunc(n) !== n) {
            errors.push({ row: idx, message: `«تعداد» باید عدد صحیح ≥۱ باشد: «${value.slice(0, 30)}»` });
          } else if (n > 200) {
            warnings.push({ row: idx, message: `«تعداد» بیش از ۲۰۰ است — به ۲۰۰ محدود می‌شود` });
          }
          continue;
        }
        if (f.key === "purchaseDate") {
          const normalized = toEnglishDigits(value);
          if (
            !isExcelSerialDate(normalized) &&
            normalized.match(/^\d{4}[-/]\d{1,2}[-/]\d{1,2}/) === null
          ) {
            warnings.push({
              row: idx,
              message: `«تاریخ خرید» قابل تشخیص نیست و نادیده گرفته می‌شود: «${value.slice(0, 25)}»`,
            });
          }
          continue;
        }
        if (f.key === "status") {
          const up = toEnglishDigits(value).trim().toUpperCase().replace(/\s+/g, "_");
          if (!(up in STATUS_FA_LABEL) && !STATUS_FA_PREVIEW[value.trim()]) {
            warnings.push({ row: idx, message: `وضعیت ناشناخته «${value.slice(0, 20)}» → «آزاد» ثبت می‌شود` });
          }
          continue;
        }
        if (f.key === "condition") {
          const up = toEnglishDigits(value).trim().toUpperCase();
          if (!(up in CONDITION_FA_LABEL) && !CONDITION_FA_PREVIEW[value.trim()]) {
            warnings.push({ row: idx, message: `وضعیت ظاهری ناشناخته «${value.slice(0, 20)}» → «نو» ثبت می‌شود` });
          }
          continue;
        }
        if (f.key === "branch") {
          if (knownBranches.size > 0 && !knownBranches.has(value.trim())) {
            warnings.push({
              row: idx,
              message: `شعبه «${value.slice(0, 25)}» در سیستم موجود نیست — تجهیز بدون شعبه ثبت می‌شود`,
            });
          }
          continue;
        }
      }
    }
  }
  return { errors, warnings };
}

/** مقدار پیش‌نمایش یک فیلد بعد از نگاشت/نرمال‌سازی */
function previewFieldValue(
  row: Record<string, string>,
  fieldKey: string,
  f2h: Record<string, string>,
  entity: ImportEntity,
  currencyUnit: CurrencyUnit
): string {
  if (entity !== "equipment" && fieldKey === "category") {
    const explicit = f2h.category ? (row[f2h.category] ?? "").trim() : "";
    if (explicit) return explicit;
    return combineCategory(
      f2h.categoryMain ? row[f2h.categoryMain] ?? "" : "",
      f2h.categorySub ? row[f2h.categorySub] ?? "" : ""
    );
  }
  const header = f2h[fieldKey];
  const value = header ? (row[header] ?? "").trim() : "";
  if (!value) return "";
  if (entity === "equipment") {
    if (EQUIPMENT_MONEY_FIELDS.has(fieldKey)) {
      const n = Number(normalizeDigits(value));
      if (Number.isNaN(n)) return value;
      return String(Math.round(n * (currencyUnit === "toman" ? 10 : 1)));
    }
    if (fieldKey === "quantity") {
      const n = Number(normalizeDigits(value));
      return Number.isNaN(n) ? value : String(Math.min(200, Math.max(1, Math.trunc(n))));
    }
    if (fieldKey === "status") {
      const up = toEnglishDigits(value).trim().toUpperCase().replace(/\s+/g, "_");
      if (up in STATUS_FA_LABEL) return `${STATUS_FA_LABEL[up]} (${up})`;
      const mapped = STATUS_FA_PREVIEW[value.trim()];
      return mapped ? `${value} → ${STATUS_FA_LABEL[mapped] ?? mapped}` : `${value} → آزاد`;
    }
    if (fieldKey === "condition") {
      const up = toEnglishDigits(value).trim().toUpperCase();
      if (up in CONDITION_FA_LABEL) return `${CONDITION_FA_LABEL[up]} (${up})`;
      const mapped = CONDITION_FA_PREVIEW[value.trim()];
      return mapped ? `${value} → ${CONDITION_FA_LABEL[mapped] ?? mapped}` : `${value} → نو`;
    }
  }
  if (NUMERIC_FIELDS.has(fieldKey)) return normalizeDigits(value);
  return value;
}

/** ساخت ردیف‌های نهایی برای API از روی نگاشت */
function buildApiRows(
  rows: Record<string, string>[],
  f2h: Record<string, string>,
  entity: ImportEntity,
  currencyUnit: CurrencyUnit
): Record<string, unknown>[] {
  const fields = ENTITY_META[entity].fields;
  return rows.map((row) => {
    const out: Record<string, unknown> = {};
    for (const f of fields) {
      if (entity !== "equipment" && f.key === "category") {
        const value = previewFieldValue(row, "category", f2h, entity, currencyUnit);
        if (value) out.category = value;
        continue;
      }
      const header = f2h[f.key];
      if (!header) continue;
      let value = (row[header] ?? "").trim();
      if (!value) continue;
      if (entity === "equipment") {
        if (EQUIPMENT_MONEY_FIELDS.has(f.key)) {
          const n = Number(normalizeDigits(value));
          if (!Number.isNaN(n)) {
            out[f.key] = Math.max(0, Math.round(n * (currencyUnit === "toman" ? 10 : 1)));
          }
          continue;
        }
        if (f.key === "quantity") {
          const n = Number(normalizeDigits(value));
          if (!Number.isNaN(n)) out.quantity = Math.min(200, Math.max(1, Math.trunc(n)));
          continue;
        }
        if (f.key === "purchaseDate") {
          out.purchaseDate = toEnglishDigits(value);
          continue;
        }
      } else if (NUMERIC_FIELDS.has(f.key)) {
        value = normalizeDigits(value);
        if (value === "") continue;
      }
      if (entity === "products" && f.key === "unit" && isBlankOrNumeric(value)) {
        // «واحد هاي کالا» در خروجی هلو عددی/خالی است → «عدد»
        value = "عدد";
      }
      out[f.key] = value;
    }
    return out;
  });
}

/* ============================================================
 * کامپوننت اصلی ویزارد
 * ============================================================ */

export function ImportWizard({
  onImportFinished,
  initialEntity,
  lockEntity,
}: {
  onImportFinished?: () => void;
  /** FIX-IMPORT-1: موجودیت اولیه (برای دیالوگ تجهیزات) — پیش‌فرض محصولات */
  initialEntity?: ImportEntity;
  /** FIX-IMPORT-1: قفل‌کردن تب موجودیت (فراخوانی از ماژول تجهیزات) */
  lockEntity?: boolean;
}) {
  const { toast } = useToast();

  /* ---- مرحله ---- */
  const [step, setStep] = React.useState<WizardStep>(1);

  /* ---- فایل ---- */
  const [entity, setEntity] = React.useState<ImportEntity>(initialEntity ?? "products");
  const [fileName, setFileName] = React.useState("");
  const [fileSize, setFileSize] = React.useState(0);
  const [fileFormat, setFileFormat] = React.useState<"csv" | "xlsx" | "json">("csv");
  const [fileInfo, setFileInfo] = React.useState("");
  const [parsing, setParsing] = React.useState(false);
  const [sheets, setSheets] = React.useState<SheetMeta[]>([]);
  const [activeSheet, setActiveSheet] = React.useState("");
  const [headerInjected, setHeaderInjected] = React.useState(false);
  const [junkRemoved, setJunkRemoved] = React.useState(0);
  const [totalsRemoved, setTotalsRemoved] = React.useState(0);

  const matricesRef = React.useRef<Record<string, string[][]>>({});
  const jsonTableRef = React.useRef<{ headers: string[]; rows: Record<string, string>[] } | null>(null);
  const sourceRef = React.useRef<ParsedSource | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = React.useState(false);

  /* ---- جدول انتخاب‌شده ---- */
  const [headers, setHeaders] = React.useState<string[]>([]);
  const [rows, setRows] = React.useState<Record<string, string>[]>([]);

  /* ---- نگاشت (ستون‌محور) ---- */
  const [columnMapping, setColumnMapping] = React.useState<Record<string, string>>({});
  const [autoColumns, setAutoColumns] = React.useState<string[]>([]);
  const [inferredFields, setInferredFields] = React.useState<Record<string, string>>({});

  /* ---- گزینه‌ها ---- */
  const [duplicateStrategy, setDuplicateStrategy] = React.useState<DuplicateStrategy>("skip");
  const [currencyUnit, setCurrencyUnit] = React.useState<CurrencyUnit>("toman");
  const [knownBranches, setKnownBranches] = React.useState<{ id: string; name: string }[]>([]);
  const knownBranchNames = React.useMemo(
    () => new Set(knownBranches.map((b) => b.name.trim())),
    [knownBranches]
  );

  /* ---- درون‌ریزی ---- */
  const [importing, setImporting] = React.useState(false);
  const [progress, setProgress] = React.useState(0);
  const [progressLabel, setProgressLabel] = React.useState("");
  const [doneRows, setDoneRows] = React.useState(0);
  const [totalRows, setTotalRows] = React.useState(0);
  const [liveCreated, setLiveCreated] = React.useState(0);
  const [liveUpdated, setLiveUpdated] = React.useState(0);
  const [liveSkipped, setLiveSkipped] = React.useState(0);
  const failedRowsRef = React.useRef<{ row: number; data: Record<string, unknown> }[]>([]);
  const [failedCount, setFailedCount] = React.useState(0);

  /* ---- گزارش ---- */
  const [summary, setSummary] = React.useState<ImportSummary | null>(null);
  const [errorsExpanded, setErrorsExpanded] = React.useState(false);

  /* ---- مشتقات نگاشت ---- */
  const fields = ENTITY_META[entity].fields;
  /** فیلد → هدر (وارون نگاشت ستون‌محور) */
  const f2h = React.useMemo(() => {
    const out: Record<string, string> = {};
    for (const [header, fieldKey] of Object.entries(columnMapping)) {
      if (fieldKey) out[fieldKey] = header;
    }
    return out;
  }, [columnMapping]);

  const mappedColumnsCount = React.useMemo(
    () => Object.values(columnMapping).filter(Boolean).length,
    [columnMapping]
  );
  const missingRequired = React.useMemo(
    () => fields.filter((f) => f.required && !f2h[f.key]),
    [fields, f2h]
  );

  const validation = React.useMemo(
    () => validateMappedRows(rows, f2h, entity, currencyUnit, knownBranchNames),
    [rows, f2h, entity, currencyUnit, knownBranchNames]
  );

  /* شیت‌های دیگر برای نمایش */
  const otherSheets = sheets.filter((s) => s.name !== activeSheet);

  /* ---- بارگذاری شعب (برای هشدار شعبهٔ ناشناخته در تجهیزات) ---- */
  React.useEffect(() => {
    if (entity !== "equipment" || knownBranches.length > 0) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await authFetch("/api/rental/branches", { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const json = await res.json().catch(() => null);
        if (json && Array.isArray(json.data) && !cancelled) {
          setKnownBranches(
            json.data
              .filter((b: { id?: string; name?: string }) => b && b.id && b.name)
              .map((b: { id: string; name: string }) => ({ id: b.id, name: b.name }))
          );
        }
      } catch {
        /* غیربحرانی — فقط هشدار پیش‌نمایش حذف می‌شود */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [entity, knownBranches.length]);

  /* ============================================================
   * مرحله ۱ — پارس فایل و انتخاب شیت
   * ============================================================ */

  const applySheet = React.useCallback(
    (sheetName: string, guessedEntity?: ImportEntity) => {
      const source = sourceRef.current;
      if (!source) return;
      const jsonTable = jsonTableRef.current;
      let table: { headers: string[]; rows: Record<string, string>[] };
      let injected = false;
      let junk = 0;
      let totals = 0;
      if (jsonTable) {
        table = { headers: jsonTable.headers, rows: jsonTable.rows };
      } else {
        const matrix = matricesRef.current[sheetName] ?? [];
        const smart = parseMatrixSmart(matrix, {
          delimiter: source.delimiter,
          reassemble: source.reassemble,
        });
        table = { headers: smart.headers, rows: smart.rows };
        injected = smart.headerInjected;
        junk = smart.junkRemoved;
        totals = smart.totalsRemoved;
      }
      if (table.rows.length === 0) {
        throw new Error(
          `شیت «${sheetName.slice(0, 20)}» بعد از پاک‌سازی هیچ ردیف داده‌ای ندارد — شیت دیگری را بررسی کنید`
        );
      }

      // حدس موجودیت از هدرها (سوئیچ خودکار تب)
      let target = guessedEntity ?? entity;
      const guess = guessEntityFromHeaders(table.headers);
      if (guess.entity && guess.entity !== target) {
        target = guess.entity;
        setEntity(target);
        toast({
          title: `موجودیت به «${ENTITY_META[target].label}» تغییر کرد`,
          description: "هدرهای فایل شما با فیلدهای این موجودیت مطابقت دارند — به‌صورت خودکار عوض شد.",
        });
      }

      const setup = setupColumnMapping(table.headers, table.rows, target, true);
      setActiveSheet(sheetName);
      setHeaders(table.headers);
      setRows(table.rows);
      setHeaderInjected(injected);
      setJunkRemoved(junk);
      setTotalsRemoved(totals);
      setColumnMapping(setup.columnMapping);
      setAutoColumns(setup.autoColumns);
      setInferredFields(setup.inferredFields);
    },
    [entity, toast]
  );

  const processFile = async (file: File) => {
    setParsing(true);
    try {
      const source = await parseFileSource(file, matricesRef, jsonTableRef);
      sourceRef.current = source;
      setFileName(file.name);
      setFileSize(file.size);
      setFileFormat(source.format);
      setFileInfo(source.info);
      setSheets(source.sheets);

      if (source.format === "json") {
        jsonTableRef.current = jsonTableRef.current; // قبلاً در parseFileSource پر شده
      }

      // شیت پیش‌فرض: پرردیف‌ترین شیت (معمولاً شیت دادهٔ اصلی)
      const best = source.sheets.reduce((a, b) => (b.rowCount > a.rowCount ? b : a), source.sheets[0]);
      const jsonTable = jsonTableRef.current;
      if (jsonTable) {
        applySheet("JSON");
      } else {
        applySheet(best.name);
      }

      const parsedRows = jsonTable ? jsonTable.rows.length : rows.length;
      if (parsedRows > MAX_IMPORT_ROWS) {
        toast({
          title: "فایل خیلی بزرگ است",
          description: `حداکثر ${toPersianDigits(MAX_IMPORT_ROWS)} ردیف مجاز است — این فایل ${toPersianDigits(parsedRows)} ردیف دارد. فایل را بخش‌بندی کنید.`,
          variant: "destructive",
        });
        setParsing(false);
        return;
      }
      toast({
        title: `فایل ${source.format === "csv" ? "CSV/متن" : source.format.toUpperCase()} پارس شد`,
        description: `${toPersianDigits(
          jsonTable ? jsonTable.rows.length : matricesRef.current[best.name]?.length ?? 0
        )} سطر خوانده شد • ${source.sheets.length > 1 ? `${toPersianDigits(source.sheets.length)} شیت` : source.info}`,
      });
    } catch (err) {
      toast({
        title: "خطا در خواندن فایل",
        description: err instanceof Error ? err.message : "فایل قابل خواندن نیست.",
        variant: "destructive",
        duration: 10000,
      });
    } finally {
      setParsing(false);
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processFile(file);
    e.target.value = "";
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) await processFile(file);
  };

  /* FIX(v8-import): درون‌ریزی با چسباندن مستقیم از کلیپ‌بورد — کاربر جدول را
   * در اکسل/گوگل‌شیت انتخاب و Copy می‌زند و همین‌جا Paste: بدون ساخت فایل.
   * اکسل داده را TSV (با Tab) در کلیپ‌بورد می‌گذارد؛ CSV هم پشتیبانی می‌شود. */
  const [pasteMode, setPasteMode] = React.useState(false);
  const [pasteText, setPasteText] = React.useState("");
  const pasteAreaRef = React.useRef<HTMLTextAreaElement | null>(null);

  const handlePasteImport = React.useCallback(() => {
    const text = pasteText.trim();
    if (!text) {
      toast({
        title: "چیزی برای درون‌ریزی نیست",
        description: "دادهٔ جدولی را در کادر بالا بچسبانید (از اکسل: انتخاب همه + کپی).",
        variant: "destructive",
      });
      return;
    }
    try {
      setParsing(true);
      const delimiter = detectDelimiter(text);
      const matrix = parseCsvMatrix(text, delimiter);
      if (matrix.length === 0) {
        throw new Error("متن چسبانده‌شده جدول قابل‌پارسی ندارد");
      }
      matricesRef.current = { "کلیپ‌بورد": matrix };
      jsonTableRef.current = null;
      sourceRef.current = {
        format: "csv",
        info: "کلیپ‌بورد",
        sheets: [{ name: "کلیپ‌بورد", rowCount: matrix.length }],
        reassemble: true,
        delimiter,
      };
      setFileName(`clipboard-${new Date().toISOString().slice(0, 10)}`);
      setFileSize(text.length);
      setFileFormat("csv");
      setFileInfo("چسبانده‌شده از کلیپ‌بورد");
      setSheets(sourceRef.current.sheets);
      applySheet("کلیپ‌بورد");
      if (matrix.length > MAX_IMPORT_ROWS) {
        toast({
          title: "دادهٔ خیلی بزرگ است",
          description: `حداکثر ${toPersianDigits(MAX_IMPORT_ROWS)} ردیف مجاز است — ${toPersianDigits(matrix.length)} ردیف چسبانده شد.`,
          variant: "destructive",
        });
      } else {
        toast({
          title: "دادهٔ کلیپ‌بورد پارس شد",
          description: `${toPersianDigits(matrix.length)} سطر خوانده شد (جداکننده: ${delimiter === "\t" ? "Tab" : delimiter === "," ? "کاما" : delimiter}).`,
        });
      }
    } catch (err) {
      toast({
        title: "خطا در پارس دادهٔ چسبانده‌شده",
        description: err instanceof Error ? err.message : "متن قابل پارس نیست.",
        variant: "destructive",
        duration: 10000,
      });
    } finally {
      setParsing(false);
    }
  }, [pasteText, toast, applySheet]);

  const handleSheetChange = (sheetName: string) => {
    try {
      applySheet(sheetName);
    } catch (err) {
      toast({
        title: "شیت داده‌ای ندارد",
        description: err instanceof Error ? err.message : "این شیت قابل پارس نیست.",
        variant: "destructive",
      });
    }
  };

  /* تغییر موجودیت → نگاشت مجدد برای موجودیت جدید */
  const handleEntityChange = (next: ImportEntity) => {
    if (next === entity || headers.length === 0) {
      setEntity(next);
      return;
    }
    setEntity(next);
    const setup = setupColumnMapping(headers, rows, next, true);
    setColumnMapping(setup.columnMapping);
    setAutoColumns(setup.autoColumns);
    setInferredFields(setup.inferredFields);
  };

  /* تشخیص مجدد خودکار (دکمهٔ بازچینی) */
  const handleRedetect = () => {
    if (headers.length === 0) return;
    const setup = setupColumnMapping(headers, rows, entity, false);
    setColumnMapping(setup.columnMapping);
    setAutoColumns(setup.autoColumns);
    setInferredFields(setup.inferredFields);
    toast({
      title: "تشخیص خودکار مجدد انجام شد",
      description: `${toPersianDigits(setup.mappedCount)} ستون از ${toPersianDigits(headers.length)} ستون نگاشت شد.`,
    });
  };

  /* ═══ FIX(v8-import): قالب‌های ذخیره‌شدهٔ نگاشت ستون‌ها ═══
   * کاربرِ تکراری (مثلاً هر هفته فایل هلو) نگاشتِ دستی‌اش را یک‌بار با نام
   * ذخیره می‌کند و دفعات بعد با یک کلیک اعمال می‌شود — حتی اگر ترتیب/
   * نام‌گذاری ستون‌های فایل کمی فرق کند (تطبیق با پروفایل ستون، نه نام دقیق).
   * ذخیره: localStorage (سبک؛ بدون نیاز به API) */
  const TPL_KEY = "rentalos_import_templates_v1";
  const [savedTemplates, setSavedTemplates] = React.useState<Array<{ name: string; entity: ImportEntity; mapping: Record<string, string> }>>([]);

  React.useEffect(() => {
    try {
      const raw = localStorage.getItem(TPL_KEY);
      if (raw) setSavedTemplates(JSON.parse(raw));
    } catch { /* ignore */ }
  }, []);

  const persistTemplates = React.useCallback((tpls: Array<{ name: string; entity: ImportEntity; mapping: Record<string, string> }>) => {
    setSavedTemplates(tpls);
    try {
      localStorage.setItem(TPL_KEY, JSON.stringify(tpls.slice(-20)));
    } catch { /* ignore */ }
  }, []);

  const [templateName, setTemplateName] = React.useState("");
  const handleSaveTemplate = React.useCallback(() => {
    const name = templateName.trim();
    if (!name) {
      toast({ title: "نام قالب را وارد کنید", variant: "destructive" });
      return;
    }
    const mapped: Record<string, string> = {};
    for (const [h, f] of Object.entries(columnMapping)) {
      if (f) mapped[h] = f;
    }
    if (Object.keys(mapped).length === 0) {
      toast({ title: "هیچ ستونی نگاشت نشده که ذخیره شود", variant: "destructive" });
      return;
    }
    const next = [...savedTemplates.filter((t) => !(t.name === name && t.entity === entity)), { name, entity, mapping: mapped }];
    persistTemplates(next);
    setTemplateName("");
    toast({
      title: "قالب نگاشت ذخیره شد",
      description: `«${name}» — دفعات بعد با یک کلیک اعمال می‌شود.`,
    });
  }, [templateName, columnMapping, entity, savedTemplates, persistTemplates, toast]);

  const handleApplyTemplate = React.useCallback((tpl: { name: string; entity: ImportEntity; mapping: Record<string, string> }) => {
    if (tpl.entity !== entity) {
      toast({
        title: "قالب برای موجودیت دیگری است",
        description: `این قالب برای «${ENTITY_META[tpl.entity].label}» ذخیره شده — تب موجودیت را عوض کنید.`,
        variant: "destructive",
      });
      return;
    }
    // تطبیق هدر به هدر؛ ستون‌های ناشناخته دست نخورده می‌مانند
    const next: Record<string, string> = {};
    let hit = 0;
    for (const h of headers) {
      if (tpl.mapping[h]) {
        next[h] = tpl.mapping[h];
        hit++;
      } else {
        next[h] = columnMapping[h] ?? "";
      }
    }
    setColumnMapping(next);
    toast({
      title: `قالب «${tpl.name}» اعمال شد`,
      description: `${toPersianDigits(hit)} ستون از قالب مطابقت یافت.`,
    });
  }, [entity, headers, columnMapping, toast]);

  const handleDeleteTemplate = React.useCallback((name: string) => {
    persistTemplates(savedTemplates.filter((t) => t.name !== name));
  }, [savedTemplates, persistTemplates]);

  /* ---- تغییر نگاشت یک ستون (هستهٔ ویزارد) ---- */
  const handleColumnMappingChange = (header: string, fieldKey: string) => {
    setColumnMapping((prev) => {
      const next = { ...prev };
      // یک فیلد فقط از یک ستون تغذیه می‌شود — ستون قبلیِ همین فیلد آزاد شود
      if (fieldKey) {
        for (const [h, f] of Object.entries(next)) {
          if (f === fieldKey && h !== header) next[h] = "";
        }
      }
      next[header] = fieldKey;
      return next;
    });
    // انتخاب دستی → بج «خودکار» برداشته می‌شود
    if (autoColumns.includes(header)) {
      setAutoColumns((prev) => prev.filter((h) => h !== header));
    }
  };

  /* ---- دانلود قالب خالی ---- */
  const handleDownloadTemplate = () => {
    const visible = ENTITY_META[entity].fields.filter((f) => !f.hidden);
    const cols = visible.map((f) => f.aliases[0]);
    const csv = "\uFEFF" + cols.join(",") + "\r\n";
    downloadBlob(csv, "text/csv;charset=utf-8", `قالب_${entity}.csv`);
    toast({
      title: "قالب دانلود شد",
      description: "ستون‌ها را همان‌طور که هستند پر کنید — هدرهای فارسی و انگلیسی خودکار تشخیص داده می‌شوند.",
    });
  };

  /* ============================================================
   * مرحله ۳ — ارسال چانکی + تلاش مجدد
   * ============================================================ */

  const postChunkWithRetry = async (
    chunkItems: { row: number; data: Record<string, unknown> }[],
    entityForApi: ImportEntity,
    label: string
  ): Promise<{
    created: number;
    updated: number;
    skipped: number;
    errors: RowError[];
    skippedRows: RowError[];
    equipmentCreated?: number;
  }> => {
    const url = entityForApi === "equipment" ? "/api/import/mapped" : "/api/import";
    let lastErr = "خطای ناشناخته";
    for (let attempt = 0; attempt <= RETRY_WAITS_SEC.length; attempt++) {
      if (attempt > 0) {
        const waitSec = RETRY_WAITS_SEC[attempt - 1];
        for (let s = waitSec; s > 0; s -= 1) {
          setProgressLabel(
            `اتصال به سرور برقرار نشد — تلاش مجدد ${toPersianDigits(attempt)} از ${toPersianDigits(
              RETRY_WAITS_SEC.length
            )} تا ${toPersianDigits(s)} ثانیه دیگر (${label})`
          );
          await new Promise((r) => setTimeout(r, 1000));
        }
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), CHUNK_TIMEOUT_MS);
      try {
        const res = await authFetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            entityType: apiEntity(entityForApi),
            data: chunkItems.map((c) => c.data),
            fileName,
            duplicateStrategy,
          }),
        });
        clearTimeout(timer);
        const data = await res.json().catch(() => ({} as Record<string, unknown>));
        if (!res.ok || !data.success) {
          throw new Error(
            (data.error as string) || "خطای سرور در وارد کردن داده‌ها"
          );
        }
        return {
          created: Number(data.created ?? 0),
          updated: Number(data.updated ?? 0),
          skipped: Number(data.skipped ?? 0),
          errors: Array.isArray(data.errors) ? (data.errors as RowError[]) : [],
          skippedRows: Array.isArray(data.skippedRows) ? (data.skippedRows as RowError[]) : [],
          equipmentCreated: Number(data.equipmentCreated ?? 0),
        };
      } catch (err) {
        clearTimeout(timer);
        const msg = err instanceof Error ? err.message : "ارتباط با سرور برقرار نشد";
        const isNetwork = /Failed to fetch|NetworkError|abort|aborted|ECONN|socket|connection/i.test(msg);
        if (!isNetwork) throw err;
        lastErr = /abort/i.test(msg) ? "پاسخ سرور بیش از حد طول کشید" : "ارتباط با سرور برقرار نشد";
      }
    }
    throw new Error(`${lastErr} — پس از ${toPersianDigits(RETRY_WAITS_SEC.length + 1)} تلاش`);
  };

  /** اجرای درون‌ریزی روی لیستی از ردیف‌ها (با شمارهٔ ردیف اصلی فایل) */
  const runImportRows = async (
    items: { row: number; data: Record<string, unknown> }[],
    mergeInto?: ImportSummary
  ): Promise<ImportSummary> => {
    let created = mergeInto?.created ?? 0;
    let updated = mergeInto?.updated ?? 0;
    let skipped = mergeInto?.skipped ?? 0;
    let equipmentCreated = mergeInto?.equipmentCreated ?? 0;
    const errors: RowError[] = [...(mergeInto?.errors ?? [])];
    const skippedDetails: RowError[] = [...(mergeInto?.skippedDetails ?? [])];
    const stillFailed: { row: number; data: Record<string, unknown> }[] = [];

    const chunks: { row: number; data: Record<string, unknown> }[][] = [];
    for (let i = 0; i < items.length; i += IMPORT_CHUNK_SIZE) {
      chunks.push(items.slice(i, i + IMPORT_CHUNK_SIZE));
    }

    for (let c = 0; c < chunks.length; c++) {
      const chunk = chunks[c];
      const label = `بخش ${toPersianDigits(c + 1)} از ${toPersianDigits(chunks.length)}`;
      setProgressLabel(
        `${label} — ردیف ${toPersianDigits(chunk[0].row)} تا ${toPersianDigits(
          chunk[chunk.length - 1].row
        )} از ${toPersianDigits(totalRows || items.length)}`
      );
      try {
        const r = await postChunkWithRetry(chunk, entity, label);
        created += r.created;
        updated += r.updated;
        skipped += r.skipped;
        equipmentCreated += r.equipmentCreated ?? 0;
        setLiveCreated(created);
        setLiveUpdated(updated);
        setLiveSkipped(skipped);
        // خطاها: row چانک-نسبی (۱..n) → شمارهٔ ردیف اصلی فایل
        for (const e of r.errors) {
          const orig = chunk[Math.max(0, Math.min(chunk.length - 1, e.row - 1))];
          const origRow = orig ? orig.row : chunk[0].row;
          errors.push({ row: origRow, message: e.message });
          const failedItem = chunk[e.row - 1];
          if (failedItem) stillFailed.push(failedItem);
        }
        for (const s of r.skippedRows) {
          const orig = chunk[Math.max(0, Math.min(chunk.length - 1, s.row - 1))];
          skippedDetails.push({ row: orig ? orig.row : chunk[0].row, message: s.message });
        }
      } catch (err) {
        // کل چانک به سرور نرسید — همهٔ ردیف‌هایش «ناموفق» و قابل تلاش مجدد
        const msg = err instanceof Error ? err.message : "ارتباط با سرور برقرار نشد";
        for (const item of chunk) {
          errors.push({ row: item.row, message: `این ردیف به سرور نرسید — ${msg}` });
          stillFailed.push(item);
        }
      }
      setDoneRows((d) => d + chunk.length);
      setProgress(Math.round(((c + 1) / chunks.length) * 100));
    }

    const failed = stillFailed.length + (mergeInto?.failed ?? 0) - (mergeInto ? failedRowsRef.current.length : 0);
    return {
      entity,
      fileName,
      totalRows: rows.length,
      rowsSent: (mergeInto?.rowsSent ?? 0) + items.length,
      created,
      updated,
      skipped,
      failed: Math.max(0, failed),
      equipmentCreated,
      errors,
      skippedDetails,
      finishedAt: new Date().toISOString(),
      duplicateStrategy,
    };
  };

  /* ---- شروع درون‌ریزی (مرحله ۲ → ۳) ---- */
  const handleStartImport = async () => {
    if (rows.length === 0 || missingRequired.length > 0) return;
    setStep(3);
    setImporting(true);
    setProgress(0);
    setDoneRows(0);
    setTotalRows(rows.length);
    setLiveCreated(0);
    setLiveUpdated(0);
    setLiveSkipped(0);
    setProgressLabel("بررسی اتصال به سرور…");
    failedRowsRef.current = [];
    setFailedCount(0);
    try {
      // پیش‌بررسی سلامت — اگر سرور قطع است لحظه‌ای صبر کن (تلاش مجدد چانک‌ها پوشش می‌دهد)
      try {
        await authFetch("/api/health", { method: "GET" });
      } catch {
        setProgressLabel("در انتظار بالا آمدن سرور…");
        await new Promise((r) => setTimeout(r, 3000));
      }
      setProgressLabel("آماده‌سازی داده‌ها…");
      const apiRows = buildApiRows(rows, f2h, entity, currencyUnit);
      const items = apiRows.map((data, i) => ({ row: i + 1, data }));
      const result = await runImportRows(items);
      failedRowsRef.current = [];
      setSummary(result);
      setFailedCount(0);

      // ذخیرهٔ پروفایل نگاشت برای دفعهٔ بعد
      if (mappedColumnsCount > 0) {
        saveMappingProfile({ entity, mapping: f2h, savedAt: Date.now() });
      }

      setImporting(false);
      setStep(4);
      onImportFinished?.();

      if (result.created + result.updated === 0) {
        toast({
          title: "هیچ ردیفی وارد نشد",
          description:
            result.errors[0]?.message ??
            result.skippedDetails[0]?.message ??
            "همهٔ ردیف‌ها خطا داشتند — نگاشت ستون‌ها را بررسی کنید.",
          variant: "destructive",
        });
      } else if (result.failed > 0) {
        toast({
          title: "واردات ناقص انجام شد",
          description: `${toPersianDigits(result.created + result.updated)} ردیف ذخیره شد، ${toPersianDigits(
            result.failed
          )} ناموفق — در مرحلهٔ گزارش، ردیف‌های ناموفق را ببینید و فقط همان‌ها را دوباره درون‌ریزی کنید.`,
        });
      } else {
        toast({
          title: "واردات با موفقیت انجام شد",
          description: `${toPersianDigits(result.created)} ایجاد، ${toPersianDigits(
            result.updated
          )} به‌روزرسانی، ${toPersianDigits(result.skipped)} ردشده.`,
        });
      }
    } catch (err) {
      setImporting(false);
      toast({
        title: "خطا در درون‌ریزی",
        description: err instanceof Error ? err.message : "ارتباط با سرور برقرار نشد.",
        variant: "destructive",
      });
    }
  };

  /* ---- درون‌ریزی مجدد فقط ردیف‌های ناموفق ---- */
  const [retrying, setRetrying] = React.useState(false);
  const handleRetryFailed = async () => {
    const pending = failedRowsRef.current;
    if (pending.length === 0 || !summary) return;
    setRetrying(true);
    setImporting(true);
    setProgress(0);
    setDoneRows(0);
    setTotalRows(pending.length);
    setProgressLabel("آماده‌سازی تلاش مجدد…");
    try {
      // خطاهای قبلیِ همین ردیف‌ها حذف می‌شوند (نتیجهٔ تازه جایگزین می‌شود)
      const pendingRows = new Set(pending.map((p) => p.row));
      const base: ImportSummary = {
        ...summary,
        errors: summary.errors.filter((e) => !pendingRows.has(e.row)),
        failed: 0,
      };
      const result = await runImportRows(pending, base);
      failedRowsRef.current = [];
      setFailedCount(0);
      setSummary(result);
      setImporting(false);
      if (result.created + result.updated > 0) {
        toast({
          title: "ردیف‌های ناموفق دوباره ارسال شدند",
          description: `${toPersianDigits(result.created)} ایجاد و ${toPersianDigits(result.updated)} به‌روزرسانی در این تلاش.`,
        });
        onImportFinished?.();
      }
    } catch (err) {
      setImporting(false);
      toast({
        title: "خطا در تلاش مجدد",
        description: err instanceof Error ? err.message : "ارتباط با سرور برقرار نشد.",
        variant: "destructive",
      });
    } finally {
      setRetrying(false);
    }
  };

  /* ---- دانلود گزارش خطا (CSV) ---- */
  const handleDownloadErrorReport = (s: ImportSummary) => {
    const lines = [
      "ردیف,نوع,دلیل",
      ...s.errors.map((e) => `${e.row},خطا,"${e.message.replace(/"/g, '""')}"`),
      ...s.skippedDetails.map((e) => `${e.row},ردشده,"${e.message.replace(/"/g, '""')}"`),
    ];
    downloadBlob(
      "\uFEFF" + lines.join("\r\n"),
      "text/csv;charset=utf-8",
      `گزارش_ایمپورت_${s.entity}_${new Date().toISOString().slice(0, 10)}.csv`
    );
  };

  /* ---- ریست کامل ویزارد ---- */
  const handleReset = () => {
    setStep(1);
    setFileName("");
    setFileSize(0);
    setFileFormat("csv");
    setFileInfo("");
    setSheets([]);
    setActiveSheet("");
    setHeaders([]);
    setRows([]);
    setColumnMapping({});
    setAutoColumns([]);
    setInferredFields({});
    setSummary(null);
    setErrorsExpanded(false);
    setProgress(0);
    setDoneRows(0);
    setTotalRows(0);
    failedRowsRef.current = [];
    setFailedCount(0);
    matricesRef.current = {};
    jsonTableRef.current = null;
    sourceRef.current = null;
  };

  /* ---- نمونه‌های پیش‌نمایش مرحلهٔ ۲ ---- */
  const previewFields = fields.filter(
    (f) => !f.hidden && (f2h[f.key] || f.key === "category")
  );
  const previewRows = rows.slice(0, 5);
  const errorRowsByIndex = React.useMemo(() => {
    const map = new Map<number, RowError[]>();
    for (const e of validation.errors) {
      const list = map.get(e.row) ?? [];
      list.push(e);
      map.set(e.row, list);
    }
    return map;
  }, [validation.errors]);
  const warnRowsByIndex = React.useMemo(() => {
    const map = new Map<number, RowError[]>();
    for (const w of validation.warnings) {
      const list = map.get(w.row) ?? [];
      list.push(w);
      map.set(w.row, list);
    }
    return map;
  }, [validation.warnings]);

  /* ============================================================
   * رندر
   * ============================================================ */
  const EntityIcon = ENTITY_META[entity].icon;

  return (
    <div className="space-y-4" dir="rtl">
      {/* ---- استپر ---- */}
      <div className="flex items-center gap-1 sm:gap-2 overflow-x-auto pb-1">
        {STEPS.map((s, i) => {
          const done = step > s.n || (s.n === 4 && Boolean(summary));
          const current = step === s.n;
          const Icon = s.icon;
          return (
            <React.Fragment key={s.n}>
              {i > 0 && (
                <div
                  className={cn(
                    "h-px flex-1 min-w-3 transition-colors",
                    done || current ? "bg-primary/50" : "bg-border"
                  )}
                />
              )}
              <div
                className={cn(
                  "flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition-colors",
                  current
                    ? "border-primary bg-primary/10 text-primary"
                    : done
                      ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                      : "border-border bg-muted/40 text-muted-foreground"
                )}
              >
                {done ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : (
                  <Icon className={cn("h-3.5 w-3.5", current && "animate-pulse")} />
                )}
                <span className="hidden sm:inline">{s.label}</span>
                <span className="sm:hidden">{toPersianDigits(s.n)}</span>
              </div>
            </React.Fragment>
          );
        })}
      </div>

      {/* ============ مرحله ۱: بارگذاری ============ */}
      {step === 1 && (
        <Card>
          <CardContent className="space-y-4 pt-6">
            {/* انتخاب موجودیت + قالب */}
            <div className="flex flex-col sm:flex-row gap-3">
              {lockEntity ? (
                <div className="flex h-10 items-center gap-2 rounded-md border border-border bg-muted/40 px-3 text-sm font-bold">
                  {React.createElement(ENTITY_META[entity].icon, { className: "h-4 w-4" })}
                  {ENTITY_META[entity].label}
                </div>
              ) : (
              <Select value={entity} onValueChange={(v) => handleEntityChange(v as ImportEntity)}>
                <SelectTrigger className="w-full sm:w-52">
                  <SelectValue placeholder="نوع داده" />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(ENTITY_META).map(([key, meta]) => {
                    const Icon = meta.icon;
                    return (
                      <SelectItem key={key} value={key}>
                        <div className="flex items-center gap-2">
                          <Icon className="h-3.5 w-3.5" />
                          {meta.label}
                        </div>
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
              )}
              <Button variant="outline" onClick={handleDownloadTemplate} className="gap-2">
                <Download className="h-4 w-4" />
                دانلود قالب {ENTITY_META[entity].label}
              </Button>
            </div>

            {/* ناحیهٔ آپلود */}
            <div
              className={cn(
                "group relative border-2 border-dashed rounded-2xl px-6 py-10 text-center transition-all duration-300 cursor-pointer overflow-hidden",
                dragActive
                  ? "border-primary bg-primary/10 scale-[1.01] shadow-lg shadow-primary/10"
                  : "border-border hover:border-primary/60 hover:bg-primary/[0.03] hover:shadow-md"
              )}
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") fileInputRef.current?.click();
              }}
              aria-label="آپلود فایل برای درون‌ریزی"
            >
              <div
                aria-hidden="true"
                className={cn(
                  "pointer-events-none absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-amber-500/10 transition-opacity duration-500",
                  dragActive ? "opacity-100" : "opacity-0 group-hover:opacity-60"
                )}
              />
              <div className="relative mx-auto mb-4 flex h-16 w-16 items-center justify-center">
                <div
                  className={cn(
                    "absolute inset-0 rounded-2xl bg-gradient-to-br transition-transform duration-300",
                    dragActive
                      ? "from-primary/30 to-amber-500/30 scale-110 rotate-3"
                      : "from-primary/15 to-amber-500/15 group-hover:scale-105 group-hover:-rotate-3"
                  )}
                />
                {parsing ? (
                  <Loader2 className="relative h-7 w-7 animate-spin text-primary" />
                ) : (
                  <Upload
                    className={cn(
                      "relative h-7 w-7 transition-all duration-300",
                      dragActive
                        ? "text-primary scale-110 -translate-y-1"
                        : "text-primary/80 group-hover:text-primary group-hover:-translate-y-0.5"
                    )}
                  />
                )}
              </div>
              <p className="relative text-sm font-semibold text-foreground">
                {parsing
                  ? "در حال پارس فایل…"
                  : dragActive
                    ? "فایل را همین‌جا رها کنید"
                    : "فایل خود را اینجا رها کنید یا کلیک کنید"}
              </p>
              <p className="relative text-xs text-muted-foreground mt-1.5">
                فرمت‌ها: CSV، TXT، TSV، XLSX، XLS، ODS (لیبره‌آفیس)، JSON — حداکثر{" "}
                {toPersianDigits(MAX_IMPORT_ROWS)} ردیف
              </p>
              <div className="relative mt-3 flex flex-wrap items-center justify-center gap-2">
                {[
                  { label: "CSV", icon: FileText },
                  { label: "TSV", icon: FileText },
                  { label: "XLSX", icon: FileSpreadsheet },
                  { label: "XLS", icon: FileSpreadsheet },
                  { label: "ODS", icon: FileSpreadsheet },
                  { label: "JSON", icon: FileJson },
                ].map(({ label, icon: Icon }) => (
                  <span
                    key={label}
                    className="inline-flex items-center gap-1 rounded-full border bg-background/80 px-2.5 py-1 text-[10px] font-medium text-muted-foreground backdrop-blur transition-colors group-hover:text-foreground"
                  >
                    <Icon className="h-3 w-3" />
                    {label}
                  </span>
                ))}
              </div>
              <div className="relative mt-4 inline-flex items-center gap-1.5 rounded-lg border border-primary/20 bg-primary/5 px-3 py-1.5 text-[11px] text-primary/90 dark:text-primary/80">
                <Table2 className="h-3.5 w-3.5 shrink-0" />
                <span>
                  خروجی هلو/سپیدار/محک: انکودینگ Windows-1256 و قیمت‌های شکسته خودکار اصلاح می‌شوند —
                  سپس در مرحلهٔ ۲ هر ستون را دستی هم می‌توانید نگاشت کنید
                </span>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.txt,.tsv,.xlsx,.xls,.ods,.json,text/csv,text/plain,text/tab-separated-values,application/json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,application/vnd.oasis.opendocument.spreadsheet"
                className="hidden"
                onChange={handleFileSelect}
              />
            </div>

            {/* درون‌ریزی با چسباندن از کلیپ‌بورد — بدون فایل (v8) */}
            <div className="mt-3 rounded-xl border border-dashed border-primary/25 bg-primary/[0.03] p-3">
              {!pasteMode ? (
                <button
                  type="button"
                  onClick={() => { setPasteMode(true); setTimeout(() => pasteAreaRef.current?.focus(), 50); }}
                  className="flex w-full items-center justify-center gap-2 text-xs font-semibold text-primary/85 transition hover:text-primary"
                >
                  <ClipboardPaste className="h-4 w-4" aria-hidden="true" />
                  چسباندن مستقیم از اکسل / گوگل‌شیت (بدون فایل)
                </button>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-medium text-muted-foreground">
                      جدول را در اکسل انتخاب و Copy کنید، سپس اینجا Paste بزنید:
                    </p>
                    <button
                      type="button"
                      onClick={() => { setPasteMode(false); setPasteText(""); }}
                      className="rounded-md px-2 py-1 text-[11px] text-muted-foreground transition hover:text-foreground"
                    >
                      بستن
                    </button>
                  </div>
                  <textarea
                    ref={pasteAreaRef}
                    dir="ltr"
                    value={pasteText}
                    onChange={(e) => setPasteText(e.target.value)}
                    rows={5}
                    placeholder={"name\tprice\tqty\nدوربین سونی\t2500000\t3"}
                    className="w-full rounded-lg border bg-background p-2.5 font-mono text-[11px] leading-5 outline-none focus:ring-2 focus:ring-primary/30"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[10.5px] text-muted-foreground">
                      {pasteText.trim() ? `${toPersianDigits(pasteText.trim().split(/\r?\n/).filter(Boolean).length)} سطر تشخیص داده شد` : "در انتظار چسباندن…"}
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      onClick={handlePasteImport}
                      disabled={parsing || !pasteText.trim()}
                      className="h-8 gap-1.5 text-[12px]"
                    >
                      {parsing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ArrowRight className="h-3.5 w-3.5" />}
                      پارس و ادامه
                    </Button>
                  </div>
                </div>
              )}
            </div>

            {/* اطلاعات فایل پارس‌شده */}
            {fileName && headers.length > 0 && (
              <div className="rounded-xl border bg-muted/30 p-3 space-y-3">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <Badge variant="outline" className="gap-1 text-[10px]">
                    {fileFormat === "xlsx" ? (
                      <FileSpreadsheet className="h-3 w-3" />
                    ) : fileFormat === "json" ? (
                      <FileJson className="h-3 w-3" />
                    ) : (
                      <FileText className="h-3 w-3" />
                    )}
                    {fileName.slice(0, 36)}
                  </Badge>
                  <Badge variant="secondary" className="text-[10px]">
                    {formatFileSize(fileSize)}
                  </Badge>
                  {fileInfo && (
                    <Badge variant="secondary" className="text-[10px]">
                      {fileInfo}
                    </Badge>
                  )}
                  <Badge variant="outline" className="text-[10px]">
                    {toPersianDigits(rows.length)} ردیف × {toPersianDigits(headers.length)} ستون
                  </Badge>
                  {headerInjected && (
                    <Badge className="text-[10px] border-amber-300 bg-amber-100 text-amber-800 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
                      بدون هدر — ستون‌ها هوشمند نام‌گذاری شدند
                    </Badge>
                  )}
                  {(junkRemoved > 0 || totalsRemoved > 0) && (
                    <Badge variant="outline" className="text-[10px]">
                      {toPersianDigits(junkRemoved + totalsRemoved)} سطر جانک/جمع حذف شد
                    </Badge>
                  )}
                </div>

                {/* انتخاب شیت (اکسل چند-شیتی) */}
                {sheets.length > 1 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                      <Info className="h-3.5 w-3.5" />
                      شیت فعال:
                    </span>
                    <Select value={activeSheet} onValueChange={handleSheetChange}>
                      <SelectTrigger className="h-8 w-56 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {sheets.map((s) => (
                          <SelectItem key={s.name} value={s.name} className="text-xs">
                            {s.name} ({toPersianDigits(s.rowCount)} سطر)
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {otherSheets.length > 0 && (
                      <span className="text-[10px] text-muted-foreground">
                        شیت‌های دیگر: {otherSheets.slice(0, 3).map((s) => s.name).join("، ")}
                        {otherSheets.length > 3 ? "…" : ""}
                      </span>
                    )}
                  </div>
                )}

                {/* پیش‌نمایش ۱۰ ردیف اول */}
                <div>
                  <p className="text-[11px] text-muted-foreground mb-1.5 flex items-center gap-1">
                    <Eye className="h-3.5 w-3.5 text-primary" />
                    پیش‌نمایش {toPersianDigits(Math.min(10, rows.length))} ردیف اول فایل
                  </p>
                  <ScrollArea className="max-h-56">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-10 text-center text-xs">#</TableHead>
                          {headers.slice(0, 8).map((h) => (
                            <TableHead key={h} className="text-xs max-w-[150px] truncate">
                              {h || "(بی‌نام)"}
                            </TableHead>
                          ))}
                          {headers.length > 8 && (
                            <TableHead className="text-xs text-muted-foreground">
                              +{toPersianDigits(headers.length - 8)} ستون
                            </TableHead>
                          )}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {rows.slice(0, 10).map((row, ri) => (
                          <TableRow key={ri}>
                            <TableCell className="text-center text-xs text-muted-foreground">
                              {toPersianDigits(ri + 1)}
                            </TableCell>
                            {headers.slice(0, 8).map((h) => (
                              <TableCell key={h} className="text-xs max-w-[150px] truncate">
                                {(row[h] ?? "").trim() || "—"}
                              </TableCell>
                            ))}
                            {headers.length > 8 && (
                              <TableCell className="text-xs text-muted-foreground">…</TableCell>
                            )}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </ScrollArea>
                </div>
              </div>
            )}

            <div className="flex items-center justify-end">
              <Button
                onClick={() => setStep(2)}
                disabled={parsing || rows.length === 0}
                className="gap-1.5"
              >
                مرحلهٔ بعد: نگاشت ستون‌ها
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ============ مرحله ۲: نگاشت ستون‌ها (هسته) ============ */}
      {step === 2 && (
        <Card>
          <CardContent className="space-y-4 pt-6">
            {/* بنر خلاصهٔ نگاشت */}
            <div className="rounded-lg border border-primary/25 bg-primary/[0.04] p-3 space-y-2">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2 text-xs font-medium text-foreground">
                  <Wand2 className="h-3.5 w-3.5 text-primary shrink-0" />
                  <span>
                    نگاشت خودکار: {toPersianDigits(mappedColumnsCount)} از {toPersianDigits(headers.length)} ستون
                  </span>
                  {autoColumns.length > 0 && (
                    <Badge
                      className="text-[10px] gap-1 border border-emerald-300 bg-emerald-100 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200"
                    >
                      <Sparkles className="h-3 w-3" />
                      خودکار × {toPersianDigits(autoColumns.length)}
                    </Badge>
                  )}
                  {Object.keys(inferredFields).length > 0 && (
                    <Badge
                      className="text-[10px] gap-1 border border-emerald-300 bg-emerald-100 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200"
                      title={Object.values(inferredFields).join("؛ ")}
                    >
                      <Sparkles className="h-3 w-3" />
                      تشخیص هوشمند × {toPersianDigits(Object.keys(inferredFields).length)}
                    </Badge>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="text-[10px] gap-1">
                    <EntityIcon className="h-3 w-3" />
                    {ENTITY_META[entity].label}
                  </Badge>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 gap-1 text-[11px]"
                    onClick={handleRedetect}
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    تشخیص مجدد خودکار
                  </Button>
                </div>
              </div>
              {mappedColumnsCount === 0 && (
                <p className="text-[11px] text-amber-600 dark:text-amber-400">
                  هیچ ستونی شناسایی نشد — از جدول زیر، هر ستون فایل را دستی به فیلد مقصد وصل کنید.
                </p>
              )}
              {missingRequired.length > 0 && (
                <p className="text-[11px] text-destructive flex items-center gap-1.5">
                  <XCircle className="h-3.5 w-3.5 shrink-0" />
                  {missingRequired.map((f) => f.label).join("، ")} اجباری است ولی ستونی برایش نگاشت
                  نشده — از جدول زیر ستون مربوطه را انتخاب کنید.
                </p>
              )}
            </div>

            {/* ---- قالب‌های ذخیره‌شدهٔ نگاشت (v8) — درون‌ریزی تکراری یک‌کلیکی ---- */}
            <div className="rounded-lg border border-primary/20 bg-primary/[0.03] p-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-primary/90">
                  <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  قالب‌های نگاشت ذخیره‌شده
                </div>
                {savedTemplates.filter((t) => t.entity === entity).length === 0 ? (
                  <p className="text-[11px] text-muted-foreground">
                    هنوز قالبی برای «{ENTITY_META[entity].label}» ندارید — نگاشت را تنظیم و ذخیره کنید تا دفعات بعد یک‌کلیکی شود.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {savedTemplates.filter((t) => t.entity === entity).map((t) => (
                      <span
                        key={t.name}
                        className="group inline-flex items-center gap-1 rounded-full border border-primary/30 bg-background pl-1 pr-2.5 text-[11px] font-medium text-primary"
                      >
                        <button
                          type="button"
                          onClick={() => handleApplyTemplate(t)}
                          className="py-1 transition hover:underline"
                          title="اعمال این قالب"
                        >
                          {t.name}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteTemplate(t.name)}
                          className="rounded-full p-0.5 text-muted-foreground/60 transition hover:bg-destructive/10 hover:text-destructive"
                          title="حذف قالب"
                          aria-label={`حذف قالب ${t.name}`}
                        >
                          <XCircle className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
                <div className="ms-auto flex items-center gap-1.5">
                  <input
                    value={templateName}
                    onChange={(e) => setTemplateName(e.target.value)}
                    placeholder="نام قالب جدید…"
                    className="h-8 w-36 rounded-lg border bg-background px-2.5 text-[11px] outline-none focus:ring-2 focus:ring-primary/30"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleSaveTemplate}
                    className="h-8 gap-1 text-[11px]"
                  >
                    <BookmarkPlus className="h-3.5 w-3.5" />
                    ذخیرهٔ قالب فعلی
                  </Button>
                </div>
              </div>
            </div>

            {/* ---- جدول نگاشت ستون‌محور — خواستهٔ اصلی مالک ---- */}
            <div className="rounded-lg border bg-muted/30">
              <div className="flex items-center gap-1.5 border-b px-3 py-2 text-xs font-medium text-muted-foreground">
                <SlidersHorizontal className="h-3.5 w-3.5 text-primary" />
                هر ستون فایل چه فیلدی می‌شود؟ (قابل ویرایش — ستون‌های نارنجی نگاشت نشده‌اند)
              </div>
              <ScrollArea className="max-h-[26rem]">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs w-[22%]">ستون فایل</TableHead>
                      <TableHead className="text-xs w-[34%]">نمونهٔ داده‌ها (۳ مقدار اول)</TableHead>
                      <TableHead className="text-xs w-[30%]">نگاشت به فیلد</TableHead>
                      <TableHead className="text-xs w-[14%]">وضعیت</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {headers.map((h) => {
                      const samples = sampleValues(h, rows);
                      const mapped = columnMapping[h] ?? "";
                      const isAuto = autoColumns.includes(h);
                      const mappedField = mapped ? fields.find((f) => f.key === mapped) : null;
                      return (
                        <TableRow
                          key={h}
                          className={cn(
                            !mapped && "bg-amber-50/60 dark:bg-amber-950/20",
                            isAuto && "bg-emerald-50/40 dark:bg-emerald-950/20"
                          )}
                        >
                          <TableCell className="text-xs font-medium align-top">
                          <span className="block max-w-[180px] truncate" title={h}>
                              {h || "(بی‌نام)"}
                          </span>
                          </TableCell>
                          <TableCell className="text-xs align-top">
                            <div className="flex flex-wrap gap-1">
                              {samples.length === 0 ? (
                                <span className="text-muted-foreground">(همه خالی)</span>
                              ) : (
                                samples.map((s, i) => (
                                  <span
                                    key={i}
                                    className="inline-block max-w-[140px] truncate rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground"
                                    title={s}
                                  >
                                    {s}
                                  </span>
                                ))
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="align-top">
                            <Select
                              value={mapped || "__ignore__"}
                              onValueChange={(v) =>
                                handleColumnMappingChange(h, v === "__ignore__" ? "" : v)
                              }
                            >
                              <SelectTrigger
                                className={cn(
                                  "h-8 text-xs",
                                  mappedField?.required && "border-emerald-400/70",
                                  !mapped && "border-amber-400/70"
                                )}
                              >
                                <SelectValue placeholder="نادیده گرفته می‌شود" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="__ignore__" className="text-xs text-muted-foreground">
                                  نادیده گرفتن (بدون درون‌ریزی)
                                </SelectItem>
                                {fields.map((f) => (
                                  <SelectItem key={f.key} value={f.key} className="text-xs">
                                    <span className="flex items-center gap-1.5">
                                      {f.label}
                                      {f.required && <span className="text-destructive">*</span>}
                                      {f.hidden && (
                                        <span className="text-[9px] text-muted-foreground">
                                          (پیشرفته)
                                        </span>
                                      )}
                                    </span>
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </TableCell>
                          <TableCell className="align-top">
                            <div className="flex flex-wrap gap-1">
                              {isAuto && mapped && (
                                <Badge
                                  className="text-[9px] gap-0.5 border border-emerald-300 bg-emerald-100 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200"
                                  title="این ستون به‌صورت خودکار تشخیص داده شده — با تغییر انتخاب، دستی می‌شود"
                                >
                                  <Sparkles className="h-2.5 w-2.5" />
                                  خودکار
                                </Badge>
                              )}
                              {mapped && mappedField?.required && (
                                <Badge variant="outline" className="text-[9px] text-emerald-700 dark:text-emerald-300">
                                  اجباری ✓
                                </Badge>
                              )}
                              {!mapped && (
                                <Badge
                                  variant="outline"
                                  className="text-[9px] border-amber-400/70 bg-amber-100 text-amber-800 dark:border-amber-800 dark:bg-amber-900/40 dark:text-amber-200"
                                >
                                  نگاشت نشده
                                </Badge>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </ScrollArea>
            </div>

            {/* ---- گزینه‌های موجودیت ---- */}
            {(entity === "products" || entity === "equipment") && (
              <div className="rounded-lg border bg-muted/30 p-3 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <RefreshCw className="h-3.5 w-3.5 text-primary" />
                  {entity === "products"
                    ? "برخورد با کد کالای تکراری (SKU)"
                    : "برخورد با کد/سریال تجهیز تکراری"}
                </div>
                <RadioGroup
                  value={duplicateStrategy}
                  onValueChange={(v) => onDuplicateStrategyChange(v)}
                  className="grid grid-cols-1 sm:grid-cols-2 gap-2"
                >
                  <label
                    className={cn(
                      "flex items-start gap-2 rounded-lg border p-2.5 cursor-pointer transition-colors",
                      duplicateStrategy === "skip"
                        ? "border-primary/50 bg-primary/5"
                        : "border-border hover:border-primary/30"
                    )}
                  >
                    <RadioGroupItem value="skip" className="mt-0.5" />
                    <span className="space-y-0.5">
                      <span className="block text-xs font-medium">رد ردیف‌های تکراری</span>
                      <span className="block text-[10px] text-muted-foreground">
                        ردیف‌های تکراری با گزارش دلیل رد می‌شوند
                      </span>
                    </span>
                  </label>
                  <label
                    className={cn(
                      "flex items-start gap-2 rounded-lg border p-2.5 cursor-pointer transition-colors",
                      duplicateStrategy === "update"
                        ? "border-primary/50 bg-primary/5"
                        : "border-border hover:border-primary/30"
                    )}
                  >
                    <RadioGroupItem value="update" className="mt-0.5" />
                    <span className="space-y-0.5">
                      <span className="block text-xs font-medium">به‌روزرسانی ردیف‌های تکراری</span>
                      <span className="block text-[10px] text-muted-foreground">
                        فیلدهای موجود با مقادیر فایل به‌روزرسانی می‌شوند
                      </span>
                    </span>
                  </label>
                </RadioGroup>
              </div>
            )}

            {entity === "equipment" && (
              <div className="rounded-lg border bg-muted/30 p-3 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Wallet className="h-3.5 w-3.5 text-primary" />
                  واحد پول مبالغ فایل (قیمت خرید، اجاره‌ها، ودیعه)
                </div>
                <RadioGroup
                  value={currencyUnit}
                  onValueChange={(v) => setCurrencyUnit(v === "rial" ? "rial" : "toman")}
                  className="grid grid-cols-1 sm:grid-cols-2 gap-2"
                >
                  <label
                    className={cn(
                      "flex items-start gap-2 rounded-lg border p-2.5 cursor-pointer transition-colors",
                      currencyUnit === "toman"
                        ? "border-primary/50 bg-primary/5"
                        : "border-border hover:border-primary/30"
                    )}
                  >
                    <RadioGroupItem value="toman" className="mt-0.5" />
                    <span className="space-y-0.5">
                      <span className="block text-xs font-medium">تومان (×۱۰ → ریال)</span>
                      <span className="block text-[10px] text-muted-foreground">
                        مبالغ فایل تومان هستند و ×۱۰ به ریال ذخیره می‌شوند (مثل فرم ثبت تجهیز)
                      </span>
                    </span>
                  </label>
                  <label
                    className={cn(
                      "flex items-start gap-2 rounded-lg border p-2.5 cursor-pointer transition-colors",
                      currencyUnit === "rial"
                        ? "border-primary/50 bg-primary/5"
                        : "border-border hover:border-primary/30"
                    )}
                  >
                    <RadioGroupItem value="rial" className="mt-0.5" />
                    <span className="space-y-0.5">
                      <span className="block text-xs font-medium">ریال (بدون تبدیل)</span>
                      <span className="block text-[10px] text-muted-foreground">
                        مبالغ فایل از قبل ریالی هستند
                      </span>
                    </span>
                  </label>
                </RadioGroup>
                <p className="text-[10px] text-muted-foreground">
                  توجه: ستون «تعداد» هر ردیف فایل را به همان تعداد تجهیز همسان تبدیل می‌کند (کد
                  EQ-###-2، EQ-###-3 و…) — برای ثبت انبوه اقلام یکسان مثل صندلی.
                </p>
              </div>
            )}

            {/* ---- خطاها/هشدارهای اعتبارسنجی ---- */}
            {(validation.errors.length > 0 || validation.warnings.length > 0) && (
              <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 space-y-1">
                <p className="text-xs font-medium text-destructive">
                  خطاهای اعتبارسنجی ({toPersianDigits(validation.errors.length)} — ردیف‌های نامعتبر
                  ارسال می‌شوند و خطایشان در گزارش می‌آید):
                </p>
                <ScrollArea className="max-h-20">
                  {validation.errors.slice(0, 8).map((e, i) => (
                    <p key={i} className="text-[11px] text-destructive/80">
                      ردیف {toPersianDigits(e.row)}: {e.message}
                    </p>
                  ))}
                  {validation.errors.length > 8 && (
                    <p className="text-[11px] text-muted-foreground">
                      و {toPersianDigits(validation.errors.length - 8)} خطای دیگر…
                    </p>
                  )}
                </ScrollArea>
                {validation.warnings.length > 0 && (
                  <p className="text-[11px] text-amber-700 dark:text-amber-400">
                    {toPersianDigits(validation.warnings.length)} هشدار غیرمسدودکننده (مثل شعبه/وضعیت
                    ناشناخته — مقدار پیش‌فرض جایگزین می‌شود). نمونه: {validation.warnings[0].message}
                  </p>
                )}
              </div>
            )}

            {/* ---- پیش‌نمایش اعتبارسنجی: ۵ ردیف به‌روی نگاشت ---- */}
            <div className="rounded-lg border bg-muted/30 p-3 space-y-2">
              <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                <Eye className="h-3.5 w-3.5 text-primary" />
                پیش‌نمایش ۵ ردیف اول بعد از نگاشت (ارقام فارسی نرمال و پول تبدیل می‌شود) —
                {entity === "equipment" && " مبالغ به ریال"}
              </p>
              {previewFields.length === 0 ? (
                <p className="text-[11px] text-amber-600 dark:text-amber-400">
                  هنوز ستونی نگاشت نشده — از جدول بالا ستون هر فیلد را انتخاب کنید.
                </p>
              ) : (
                <ScrollArea className="max-h-56">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-10 text-center text-xs">#</TableHead>
                        <TableHead className="w-8 text-center text-xs" title="خطاهای ردیف">
                          ⚠
                        </TableHead>
                        {previewFields.map((f) => (
                          <TableHead key={f.key} className="text-xs max-w-[140px]">
                            {f.label}
                          </TableHead>
                        ))}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {previewRows.map((row, ri) => {
                        const rowErrors = errorRowsByIndex.get(ri + 1) ?? [];
                        const rowWarns = warnRowsByIndex.get(ri + 1) ?? [];
                        return (
                          <TableRow key={ri}>
                            <TableCell className="text-center text-xs text-muted-foreground">
                              {toPersianDigits(ri + 1)}
                            </TableCell>
                            <TableCell className="text-center">
                              {rowErrors.length > 0 ? (
                                <XCircle
                                  className="h-3.5 w-3.5 text-destructive mx-auto"
                                  title={rowErrors.map((e) => e.message).join("\n")}
                                />
                              ) : rowWarns.length > 0 ? (
                                <AlertTriangle
                                  className="h-3.5 w-3.5 text-amber-500 mx-auto"
                                  title={rowWarns.map((w) => w.message).join("\n")}
                                />
                              ) : (
                                <CheckCircle2
                                  className="h-3.5 w-3.5 text-emerald-600 mx-auto"
                                  title="سالم"
                                />
                              )}
                            </TableCell>
                            {previewFields.map((f) => (
                              <TableCell key={f.key} className="text-xs max-w-[140px] truncate">
                                {previewFieldValue(row, f.key, f2h, entity, currencyUnit) || "—"}
                              </TableCell>
                            ))}
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </ScrollArea>
              )}
            </div>

            {/* ---- ناوبری ---- */}
            <div className="flex items-center justify-between">
              <Button variant="outline" onClick={() => setStep(1)} className="gap-1.5">
                <ArrowRight className="h-4 w-4" />
                بازگشت به فایل
              </Button>
              <Button
                onClick={() => void handleStartImport()}
                disabled={rows.length === 0 || missingRequired.length > 0}
                className="gap-1.5"
              >
                <CheckCircle2 className="h-4 w-4" />
                شروع درون‌ریزی {toPersianDigits(rows.length)} ردیف
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ============ مرحله ۳: درون‌ریزی ============ */}
      {step === 3 && (
        <Card>
          <CardContent className="space-y-5 pt-6">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Loader2 className="h-4 w-4 animate-spin text-primary" />
              در حال درون‌ریزی {ENTITY_META[entity].label} از «{fileName.slice(0, 30)}»…
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">{progressLabel}</span>
                <span className="font-medium">
                  {toPersianDigits(doneRows)} از {toPersianDigits(totalRows)} ردیف —{" "}
                  {toPersianDigits(progress)}٪
                </span>
              </div>
              <Progress value={progress} className="h-2.5" />
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 dark:border-emerald-900/60 dark:bg-emerald-950/30 p-3 text-center">
                <p className="text-[10px] text-emerald-700 dark:text-emerald-300">ایجادشده</p>
                <p className="text-lg font-bold text-emerald-700 dark:text-emerald-300">
                  {toPersianDigits(liveCreated)}
                </p>
              </div>
              <div className="rounded-xl border border-sky-200 bg-sky-50/60 dark:border-sky-900/60 dark:bg-sky-950/30 p-3 text-center">
                <p className="text-[10px] text-sky-700 dark:text-sky-300">به‌روزرسانی</p>
                <p className="text-lg font-bold text-sky-700 dark:text-sky-300">
                  {toPersianDigits(liveUpdated)}
                </p>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50/60 dark:border-amber-900/60 dark:bg-amber-950/30 p-3 text-center">
                <p className="text-[10px] text-amber-700 dark:text-amber-300">ردشده</p>
                <p className="text-lg font-bold text-amber-700 dark:text-amber-300">
                  {toPersianDigits(liveSkipped)}
                </p>
              </div>
            </div>
            <p className="text-[11px] text-muted-foreground flex items-center gap-1.5">
              <Info className="h-3.5 w-3.5 shrink-0" />
              این پنجره را نبندید — اگر اتصال قطع شود، چانک‌ها به‌صورت خودکار تلاش مجدد می‌شوند و
              ردیف‌های نرسیده در گزارش قابل ارسال دوباره هستند.
            </p>
          </CardContent>
        </Card>
      )}

      {/* ============ مرحله ۴: گزارش ============ */}
      {step === 4 && summary && (
        <Card>
          <CardContent className="space-y-4 pt-6">
            <div className="flex items-center gap-2">
              {summary.created + summary.updated === 0 ? (
                <XCircle className="h-5 w-5 text-destructive" />
              ) : summary.failed > 0 ? (
                <AlertTriangle className="h-5 w-5 text-amber-600" />
              ) : (
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              )}
              <span className="text-sm font-bold">
                نتیجهٔ درون‌ریزی {ENTITY_META[summary.entity]?.label ?? ""}
              </span>
              <Badge variant="outline" className="text-[10px] mr-auto max-w-[160px] truncate">
                {summary.fileName || "بدون نام"}
              </Badge>
            </div>

            {/* آمار */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {[
                { label: "ردیف‌های فایل", value: summary.totalRows, cls: "border-border bg-muted/40", txt: "text-foreground" },
                { label: "ایجادشده", value: summary.created, cls: "border-emerald-200 bg-emerald-50/60 dark:border-emerald-900/60 dark:bg-emerald-950/30", txt: "text-emerald-700 dark:text-emerald-300" },
                { label: "به‌روزرسانی", value: summary.updated, cls: "border-sky-200 bg-sky-50/60 dark:border-sky-900/60 dark:bg-sky-950/30", txt: "text-sky-700 dark:text-sky-300" },
                { label: "ردشده", value: summary.skipped, cls: "border-amber-200 bg-amber-50/60 dark:border-amber-900/60 dark:bg-amber-950/30", txt: "text-amber-700 dark:text-amber-300" },
                {
                  label: "ناموفق",
                  value: summary.failed,
                  cls:
                    summary.failed > 0
                      ? "border-destructive/30 bg-destructive/5"
                      : "border-border bg-muted/40",
                  txt: summary.failed > 0 ? "text-destructive" : "text-foreground",
                },
              ].map((s, i) => (
                <div key={i} className={cn("rounded-xl border p-3 text-center", s.cls)}>
                  <p className="text-[10px] text-muted-foreground">{s.label}</p>
                  <p className={cn("text-lg font-bold mt-0.5", s.txt)}>
                    {toPersianDigits(s.value)}
                  </p>
                </div>
              ))}
            </div>

            {summary.entity === "equipment" && summary.equipmentCreated != null && (
              <p className="text-[11px] text-muted-foreground flex items-center gap-1.5">
                <Wrench className="h-3.5 w-3.5 shrink-0" />
                {toPersianDigits(summary.equipmentCreated)} رکورد تجهیز واقعی ساخته شد (ستون «تعداد»
                ردیف‌ها را تکثیر می‌کند — هر ردیف ≥۱ تجهیز).
              </p>
            )}

            {/* راستی‌آزمایی حسابداری */}
            {summary.rowsSent > 0 && (() => {
              const accounted =
                summary.created + summary.updated + summary.skipped + summary.failed;
              const ok = accounted === summary.rowsSent;
              return (
                <div
                  className={cn(
                    "rounded-lg border p-2.5 text-[11px] flex items-center gap-2",
                    ok
                      ? "border-emerald-300/60 bg-emerald-50/50 dark:border-emerald-900/60 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-300"
                      : "border-destructive/40 bg-destructive/5 text-destructive"
                  )}
                >
                  {ok ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span>
                    ایجاد {toPersianDigits(summary.created)} + به‌روزرسانی{" "}
                    {toPersianDigits(summary.updated)} + ردشده {toPersianDigits(summary.skipped)} +
                    خطا {toPersianDigits(summary.failed)} = {toPersianDigits(accounted)} از{" "}
                    {toPersianDigits(summary.rowsSent)} ردیف ارسال‌شده
                    {ok ? " — هیچ ردیفی گم نشده" : " — مغایرت! گزارش خطاها را بررسی کنید"}
                  </span>
                </div>
              );
            })()}

            {/* نوار موفقیت */}
            {summary.rowsSent > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>نرخ موفقیت (ایجاد + به‌روزرسانی)</span>
                  <span className="font-medium">
                    {toPersianDigits(
                      Math.round(
                        ((summary.created + summary.updated) / summary.rowsSent) * 100
                      )
                    )}
                    ٪
                  </span>
                </div>
                <Progress
                  value={((summary.created + summary.updated) / summary.rowsSent) * 100}
                  className="h-2"
                />
              </div>
            )}

            {/* لیست خطاها/ردشده‌ها */}
            {(summary.errors.length > 0 || summary.skippedDetails.length > 0) && (
              <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 space-y-2">
                <button
                  type="button"
                  className="w-full flex items-center justify-between text-xs font-medium text-destructive"
                  onClick={() => setErrorsExpanded((v) => !v)}
                >
                  <span className="flex items-center gap-1.5">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    ردیف‌های ناموفق ({toPersianDigits(summary.failed)} خطا،{" "}
                    {toPersianDigits(summary.skipped)} ردشده)
                  </span>
                  <ChevronDown
                    className={cn(
                      "h-3.5 w-3.5 transition-transform",
                      errorsExpanded && "rotate-180"
                    )}
                  />
                </button>
                {errorsExpanded && (
                  <ScrollArea className="max-h-44">
                    {summary.errors.slice(0, 100).map((e, i) => (
                      <p key={`e-${i}`} className="text-[11px] text-destructive/80">
                        ردیف {toPersianDigits(e.row)} (خطا): {e.message}
                      </p>
                    ))}
                    {summary.skippedDetails.slice(0, 100).map((e, i) => (
                      <p key={`s-${i}`} className="text-[11px] text-amber-700 dark:text-amber-400">
                        ردیف {toPersianDigits(e.row)} (ردشده): {e.message}
                      </p>
                    ))}
                    {summary.errors.length + summary.skippedDetails.length > 100 && (
                      <p className="text-[11px] text-muted-foreground">
                        و {toPersianDigits(summary.errors.length + summary.skippedDetails.length - 100)}{" "}
                        مورد دیگر — برای مشاهدهٔ کامل، گزارش CSV را دانلود کنید.
                      </p>
                    )}
                  </ScrollArea>
                )}
              </div>
            )}

            {/* اکشن‌های گزارش */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              {failedCount > 0 && (
                <Button
                  onClick={() => void handleRetryFailed()}
                  disabled={retrying || importing}
                  className="gap-1.5 flex-1"
                >
                  {retrying ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <RotateCcw className="h-4 w-4" />
                  )}
                  درون‌ریزی مجدد {toPersianDigits(failedCount)} ردیف ناموفق
                </Button>
              )}
              {(summary.errors.length > 0 || summary.skippedDetails.length > 0) && (
                <Button
                  variant="outline"
                  onClick={() => handleDownloadErrorReport(summary)}
                  className="gap-1.5 flex-1"
                >
                  <Download className="h-4 w-4" />
                  دانلود گزارش خطاها (CSV)
                </Button>
              )}
              <Button variant="secondary" onClick={handleReset} className="gap-1.5 flex-1">
                <Upload className="h-4 w-4" />
                درون‌ریزی فایل جدید
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}


/* ============================================================
 * FIX-IMPORT-1 — پوستهٔ دیالوگ برای ویزارد درون‌ریزی
 * ------------------------------------------------------------
 * ماژول تجهیزات اجاره «ImportWizardDialog» را import می‌کرد اما این
 * خروجی وجود نداشت → کل اپ با خطای کامپایل ۵۰۰ بالا نمی‌آمد.
 * این پوسته همان ویزارد ۴ مرحله‌ای را داخل دیالوگ-responsive
 * (تمام‌صفحه در موبایل، max-w-5xl در دسکتاپ) می‌نشاند و موجودیت را
 * قفل می‌کند تا کاربر مستقیم به بارگذاری فایل برسد.
 * ============================================================ */
export function ImportWizardDialog({
  open,
  onOpenChange,
  entity = "equipment",
  lockEntity = true,
  onImportFinished,
  title = "درون‌ریزی داده",
  description,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entity?: ImportEntity;
  lockEntity?: boolean;
  onImportFinished?: () => void;
  title?: string;
  description?: string;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-[96vw] overflow-y-auto p-0 sm:max-w-5xl">
        <DialogHeader className="border-b border-border px-5 pt-5 pb-4">
          <DialogTitle className="text-base font-extrabold sm:text-lg">{title}</DialogTitle>
          {description ? (
            <DialogDescription className="text-xs leading-6 sm:text-[13px]">
              {description}
            </DialogDescription>
          ) : null}
        </DialogHeader>
        <div className="px-3 py-4 sm:px-5">
          {open ? (
            <ImportWizard
              initialEntity={entity}
              lockEntity={lockEntity}
              onImportFinished={() => {
                onImportFinished?.();
                onOpenChange(false);
              }}
            />
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
