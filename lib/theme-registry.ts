// توجه: این فایل عمداً «use client» ندارد — ماژول دو-حالته (shared) است:
// ثابت‌ها و توابع خالص (THEMES، DEFAULT_THEME_ID، THEME_IDS...) در مسیرهای
// سروری مثل app/api/*/theme-default هم قابل import هستند؛ هوک‌ها و اثرات
// DOM فقط در کامپوننت‌های «use client» فراخوانی می‌شوند (هر importer
// کلاینت خودش Directive دارد، پس مرز کلاینت حفظ می‌شود).
// FIX(v16): با «use client»، import این ماژول در Route Handler سروری
// client-reference می‌شد و DEFAULT_THEME_ID/THEME_IDS روی سرور undefined
// بود → API تم پیش‌فرض themeId برنمی‌گرداند.

/**
 * theme-registry — رجیستری «برترین تم‌های سال» (v16)
 *
 * ۱۰ تم برگزیدهٔ رنگ سال ۲۰۲۳–۲۰۲۵ (Pantone Color of the Year و ترندهای
 * جهانی): هر تم = یک پالت کامل ۴۱-متغیره (روشن/تاریک) که «کل» برنامه را
 * دگرگون می‌کند: پس‌زمینهٔ ته‌رنگ‌دار، کارت‌ها، سایدبار، نمودارها،
 * دکمه‌ها و رینگ فوکوس — نه فقط تعویض یک رنگ!
 *
 * تعریف رنگ‌ها فقط و فقط در app/globals.css است (بلوک‌های
 * [data-theme="x"] و .dark[data-theme="x"]). این فایل فقط متادیتا،
 * آیکون‌ست و سازوکار اعمال را نگه می‌دارد؛ پیش‌نمایش زندهٔ کارت‌ها
 * در ThemePicker و LandingThemeLauncher با ایزوله‌کردن data-theme روی
 * همان کارت انجام می‌شود — یعنی همیشه با رنگ واقعی تم، بدون تکرار داده.
 *
 * تم پیش‌فرض: «مُخمل موکا» (mocha) — رنگ سال ۲۰۲۵ پنتون (Mocha Mousse)
 * با قهوه‌ای گرم و لوکس؛ طبق خواستهٔ مالک تم پیش‌فرض آبی/ایندیگو نیست.
 *
 * سازوکار اعمال:
 * - انتخاب کاربر در localStorage (کلید hoosh_theme) ذخیره می‌شود.
 * - روی <html> ویژگی data-theme="{id}" نوشته می‌شود.
 * - حالت روشن/تاریک (class="dark" از next-themes) کاملاً جدا و
 *   مستقل از تم رنگی است.
 * - سازگاری با گذشته: شناسهٔ تم ذخیره‌شدهٔ قدیمی که در این فهرست نیست،
 *   بی‌سروصدا به mocha برمی‌گردد (getStoredThemeId → DEFAULT_THEME_ID).
 *
 * آیکون‌ها:
 * - iconSet هر تم برای کلیدهای ماژول (dashboard، invoices، wallet و...)
 *   نام آیکون lucide مخصوص همان شخصیت تم را می‌دهد.
 * - useThemeIcon(moduleId, fallback) در سایدبار استفاده می‌شود.
 */

import * as React from "react";
import type { LucideIcon } from "lucide-react";
import {
  // آیکون‌های مرتبط با زمینه — هر آیکون «دقیقاً» معرف همان بخش است
  // (داشبورد=صفحه‌داشبورد، فاکتور=رسید، انبار=بسته، خزانه=کیف پول و...)
  // سه واریانت مرتبط برای چرخش بین تم‌ها — بدون هیچ آیکون متفرقه‌ای.
  LayoutDashboard,
  Gauge,
  LayoutGrid,
  ReceiptText,
  FileText,
  ScrollText,
  Zap,
  FilePlus2,
  FileSignature,
  Package,
  Boxes,
  PackageSearch,
  Wallet,
  PiggyBank,
  Banknote,
  Users,
  UsersRound,
  Handshake,
  Sparkles,
  Brain,
  Bot,
  ShoppingCart,
  ScanLine,
  Store,
  BarChart3,
  ChartColumn,
  FileBarChart,
  UserPlus,
  Share2,
  Gift,
} from "lucide-react";

/* ============================================================
 * انواع داده
 * ============================================================ */

/**
 * دستهٔ مود تم (برای فیلتر انتخابگر تم)
 * v16: دستهٔ جدید «trending» = برترین‌های سال (هر ۱۰ تم سال در این دسته‌اند)؛
 * دسته‌های قدیمی فقط برای سازگاری نوعی نگه داشته شده‌اند.
 */
export type ThemeCategory =
  | "trending"
  | "flagship"
  | "trust"
  | "tech"
  | "premium"
  | "classic";

export interface AppTheme {
  id: string;
  /** نام فارسی تم */
  nameFa: string;
  /** یک‌خطی معرفی */
  tagline: string;
  /** توضیح روان‌شناسی رنگ — چرا این تم این حس را می‌دهد */
  psychology: string;
  /** دستهٔ مود */
  category: ThemeCategory;
  /** آیکون lucide هر ماژول بر اساس شخصیت تم */
  iconSet: Record<string, string>;
}

/** کلیدهای ماژول که آیکونشان با تم عوض می‌شود */
export type ThemeModuleId =
  | "dashboard"
  | "invoices"
  | "quick-invoice"
  | "inventory"
  | "wallet"
  | "crm"
  | "ai"
  | "pos"
  | "reports-builder"
  | "referral";

/** برچسب فارسی دسته‌ها — برای UI انتخابگر */
export const THEME_CATEGORIES: { id: ThemeCategory | "all"; label: string }[] = [
  { id: "all", label: "همهٔ تم‌ها" },
  { id: "trending", label: "برترین‌های سال" },
];

/* ============================================================
 * رجیستری «برترین تم‌های سال» (v16) — پالت‌ها در globals.css تعریف شده‌اند
 * ============================================================ */

export const THEMES: AppTheme[] = [
  {
    id: "mocha",
    nameFa: "مُخمل موکا",
    tagline: "رنگ سال ۲۰۲۵ پنتون — قهوه‌ای مخملی گرم و لوکس (تم پیش‌فرض)",
    psychology:
      "مخمل موکا (Mocha Mousse — رنگ سال ۲۰۲۵ پنتون) گرمای کاکائو، چرم و اصالت را القا می‌کند؛ حس خلوتِ لوکس، پختگی و آرامش بی‌ادعا — انتخاب پیش‌فرض سال برای برندی که به جای فریاد، وقار دارد.",
    category: "trending",
    iconSet: {
      "dashboard": "Gauge",
      "invoices": "FileText",
      "quick-invoice": "FilePlus2",
      "inventory": "Boxes",
      "wallet": "PiggyBank",
      "crm": "Users",
      "ai": "Brain",
      "pos": "ScanLine",
      "reports-builder": "ChartColumn",
      "referral": "Share2",
    },
  },
  {
    id: "peach",
    nameFa: "مهلابی مخملی",
    tagline: "رنگ سال ۲۰۲۴ پنتون — مهلابی نرم و نوستالژیک",
    psychology:
      "پچ فاز (Peach Fuzz — رنگ سال ۲۰۲۴ پنتون) لطافت، همدلی و نوستالژی می‌آورد؛ رنگی که مثل نور عصر بر پوست می‌نشیند و حس صمیمیت و مراقبت انسانی می‌دهد.",
    category: "trending",
    iconSet: {
      "dashboard": "LayoutDashboard",
      "invoices": "ReceiptText",
      "quick-invoice": "Zap",
      "inventory": "Package",
      "wallet": "Wallet",
      "crm": "UsersRound",
      "ai": "Sparkles",
      "pos": "ShoppingCart",
      "reports-builder": "BarChart3",
      "referral": "UserPlus",
    },
  },
  {
    id: "lavender",
    nameFa: "بنفش دیجیتال",
    tagline: "ترند فناوری — بنفش آرام و آینده‌نگر",
    psychology:
      "بنفش دیجیتال (Digital Lavender — رنگ سال WGSN) تعادل خیال‌پردازی و پایداری دیجیتال است؛ مدرن، تیزبین و بی‌تنش برای ساعات طولانی کار با صفحه‌نمایش.",
    category: "trending",
    iconSet: {
      "dashboard": "LayoutGrid",
      "invoices": "ScrollText",
      "quick-invoice": "FileSignature",
      "inventory": "PackageSearch",
      "wallet": "Banknote",
      "crm": "Handshake",
      "ai": "Bot",
      "pos": "Store",
      "reports-builder": "FileBarChart",
      "referral": "Gift",
    },
  },
  {
    id: "magenta",
    nameFa: "ماژنتای زنده",
    tagline: "رنگ سال ۲۰۲۳ پنتون — سرخابی پرانرژی و شجاع",
    psychology:
      "وایوا ماژنتا (Viva Magenta — رنگ سال ۲۰۲۳ پنتون) شجاعت، قدرت و اشتیاق را فریاد می‌زند؛ جرقهٔ شور و هیجان برای تیم‌های پرحرارتی که می‌خواهند دیده شوند.",
    category: "trending",
    iconSet: {
      "dashboard": "LayoutDashboard",
      "invoices": "ReceiptText",
      "quick-invoice": "Zap",
      "inventory": "Package",
      "wallet": "Wallet",
      "crm": "UsersRound",
      "ai": "Sparkles",
      "pos": "ShoppingCart",
      "reports-builder": "BarChart3",
      "referral": "UserPlus",
    },
  },
  {
    id: "aurora",
    nameFa: "سبز آئورورا",
    tagline: "طبیعت × فناوری — سبز شفق قطبی",
    psychology:
      "سبز آئورورا پیوند طبیعت و فناوری است؛ تازگی جنگل، امید و آرامش در پس‌زمینه‌ای دیجیتال — برای برندهایی که از پایداری حرف می‌زنند.",
    category: "trending",
    iconSet: {
      "dashboard": "LayoutGrid",
      "invoices": "ScrollText",
      "quick-invoice": "FileSignature",
      "inventory": "PackageSearch",
      "wallet": "Banknote",
      "crm": "Handshake",
      "ai": "Bot",
      "pos": "Store",
      "reports-builder": "FileBarChart",
      "referral": "Gift",
    },
  },
  {
    id: "teal",
    nameFa: "فیروزه‌ای عمیق",
    tagline: "کلاسیک اعتماد — فیروزه‌ای عمیق و متعادل",
    psychology:
      "فیروزه‌ای عمیق (#0F766E) اعتماد، ثبات و شفافیت مالی را القا می‌کند؛ انتخاب امن و حرفه‌ای برای گزارش‌های روزمره و حساب‌وکتاب‌های حساس.",
    category: "trending",
    iconSet: {
      "dashboard": "LayoutDashboard",
      "invoices": "ReceiptText",
      "quick-invoice": "Zap",
      "inventory": "Package",
      "wallet": "Wallet",
      "crm": "UsersRound",
      "ai": "Sparkles",
      "pos": "ShoppingCart",
      "reports-builder": "BarChart3",
      "referral": "UserPlus",
    },
  },
  {
    id: "coral",
    nameFa: "مرجانی غروب",
    tagline: "انرژی غروب — مرجانی گرم و صمیمی",
    psychology:
      "مرجانی غروب انرژی، خوش‌بینی و صمیمیت می‌آورد؛ مثل آخرین نور آفتاب روی موج — محرک اقدام و خرید، محبوب صفحات فراخوان.",
    category: "trending",
    iconSet: {
      "dashboard": "Gauge",
      "invoices": "FileText",
      "quick-invoice": "FilePlus2",
      "inventory": "Boxes",
      "wallet": "PiggyBank",
      "crm": "Users",
      "ai": "Brain",
      "pos": "ScanLine",
      "reports-builder": "ChartColumn",
      "referral": "Share2",
    },
  },
  {
    id: "emerald",
    nameFa: "زمرد سلطنتی",
    tagline: "رشد و ثروت — سبز زمردی پادشاهان",
    psychology:
      "زمرد سلطنتی (#049A6F) نماد رشد، باروری و پول است؛ سبزِ اسکناس‌ها و تاج‌ها — برای تصمیم‌های یک‌سره سودده و داشبوردهای درآمدی.",
    category: "trending",
    iconSet: {
      "dashboard": "LayoutGrid",
      "invoices": "ScrollText",
      "quick-invoice": "FileSignature",
      "inventory": "PackageSearch",
      "wallet": "Banknote",
      "crm": "Handshake",
      "ai": "Bot",
      "pos": "Store",
      "reports-builder": "FileBarChart",
      "referral": "Gift",
    },
  },
  {
    id: "sandstone",
    nameFa: "ماسه‌سنگ گرم",
    tagline: "خاکی پرمیوم — شن گرم کویر",
    psychology:
      "ماسه‌سنگ گرم اصالت زمین و صنعتگری را با وقار کویر ترکیب می‌کند؛ خنثیِ گرم و بی‌زمان برای برندهای پخته — مثل دفترچه‌ای جلدچرمی.",
    category: "trending",
    iconSet: {
      "dashboard": "Gauge",
      "invoices": "FileText",
      "quick-invoice": "FilePlus2",
      "inventory": "Boxes",
      "wallet": "PiggyBank",
      "crm": "Users",
      "ai": "Brain",
      "pos": "ScanLine",
      "reports-builder": "ChartColumn",
      "referral": "Share2",
    },
  },
  {
    id: "midnight",
    nameFa: "مرکب نیمه‌شب",
    tagline: "گرافیت مرکبی — تیره، متمرکز، بی‌حاشیه",
    psychology:
      "مرکب نیمه‌شب تمرکز مطلق و وقار سازمانی می‌دهد؛ گرافیتیِ خنثی که هیچ رنگی را فریاد نمی‌زند — مینیمالیسم راستین برای شب‌های شیفت و گزارش‌های جدی.",
    category: "trending",
    iconSet: {
      "dashboard": "LayoutGrid",
      "invoices": "ScrollText",
      "quick-invoice": "FileSignature",
      "inventory": "PackageSearch",
      "wallet": "Banknote",
      "crm": "Handshake",
      "ai": "Bot",
      "pos": "Store",
      "reports-builder": "FileBarChart",
      "referral": "Gift",
    },
  },
];

/** شناسهٔ تم پیش‌فرض — «مُخمل موکا» رنگ سال ۲۰۲۵ پنتون (خواستهٔ مالک) */
export const DEFAULT_THEME_ID = "mocha";

/** کلید localStorage */
export const THEME_STORAGE_KEY = "hoosh_theme";

/** رویداد سفارشی تغییر تم (برای همگام‌سازی چند نمونه از هوک) */
const THEME_CHANGE_EVENT = "hoosh-theme-change";

export const THEME_IDS = THEMES.map((t) => t.id);

/* ============================================================
 * نقشهٔ نام آیکون → کامپوننت lucide (tree-shakeable)
 * ============================================================ */

export const THEME_ICON_COMPONENTS: Record<string, LucideIcon> = {
  // سه‌گانه‌های مرتبط با زمینه (هر ماژول سه واریانت دقیق دارد)
  LayoutDashboard,
  Gauge,
  LayoutGrid,
  ReceiptText,
  FileText,
  ScrollText,
  Zap,
  FilePlus2,
  FileSignature,
  Package,
  Boxes,
  PackageSearch,
  Wallet,
  PiggyBank,
  Banknote,
  Users,
  UsersRound,
  Handshake,
  Sparkles,
  Brain,
  Bot,
  ShoppingCart,
  ScanLine,
  Store,
  BarChart3,
  ChartColumn,
  FileBarChart,
  UserPlus,
  Share2,
  Gift,
};

/* ============================================================
 * توابع خالص
 * ============================================================ */

export function getTheme(id: string | null | undefined): AppTheme {
  const found = THEMES.find((t) => t.id === id);
  return found ?? THEMES[0]; // fallback = mocha (اولین تم = پیش‌فرض)
}

/** آیکون ماژول برای تم مشخص — با fallback */
export function getThemeIcon(
  themeId: string | null | undefined,
  moduleId: string,
  fallback: LucideIcon
): LucideIcon {
  const name = getThemeIconName(themeId, moduleId, "");
  const component = name ? THEME_ICON_COMPONENTS[name] : undefined;
  return component ?? fallback;
}

/** نام آیکون (رشته‌ای) ماژول برای تم مشخص — با fallback رشته‌ای */
export function getThemeIconName(
  themeId: string | null | undefined,
  moduleId: string,
  fallback: string
): string {
  const theme = getTheme(themeId);
  return theme.iconSet[moduleId] ?? fallback;
}

/* ============================================================
 * اعمال تم روی DOM + localStorage
 * ============================================================ */

export function applyThemeToDom(id: string | null | undefined) {
  if (typeof document === "undefined") return;
  const theme = getTheme(id);
  document.documentElement.dataset.theme = theme.id;
}

export function getStoredThemeId(): string {
  if (typeof window === "undefined") return DEFAULT_THEME_ID;
  try {
    const value = window.localStorage.getItem(THEME_STORAGE_KEY);
    // شناسهٔ قدیمی/حذف‌شده → fallback بی‌صدا به mocha
    if (value && THEME_IDS.includes(value)) return value;
  } catch {
    /* private mode */
  }
  return DEFAULT_THEME_ID;
}

/** نام مستعار قدیمی برای سازگاری داخلی */
export const readStoredThemeId = getStoredThemeId;

export function storeThemeId(id: string) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, id);
    // انتخاب صریح کاربر — مهاجرت خودکار دیگر اجرا نمی‌شود
    window.localStorage.setItem("hoosh_theme_explicit", "1");
  } catch {
    /* private mode */
  }
  window.dispatchEvent(new CustomEvent<string>(THEME_CHANGE_EVENT, { detail: id }));
}

/* اعمال اولیه هنگام import ماژول در مرورگر (الگوی settings-dialog)
   — تم پیش از paint روی <html> می‌نشیند */
if (typeof window !== "undefined") {
  applyThemeToDom(getStoredThemeId());
}

/* ============================================================
 * هوک‌های کلاینت
 * ============================================================ */

/**
 * useAppTheme — خواندن/نوشتن تم انتخاب‌شده.
 * تغییر تم بلافاصله روی document اعمال و در localStorage ذخیره می‌شود
 * و همهٔ نمونه‌های دیگر هوک (و تب‌های دیگر) همگام می‌شوند.
 */
export function useAppTheme() {
  const [themeId, setThemeId] = React.useState<string>(DEFAULT_THEME_ID);

  React.useEffect(() => {
    const stored = getStoredThemeId();
    setThemeId(stored);
    applyThemeToDom(stored);

    const sync = (nextId: string | null | undefined) => {
      const theme = getTheme(nextId ?? getStoredThemeId());
      setThemeId(theme.id);
      applyThemeToDom(theme.id);
    };

    const onCustomChange = (event: Event) => {
      sync((event as CustomEvent<string>).detail);
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === THEME_STORAGE_KEY) sync(getStoredThemeId());
    };

    window.addEventListener(THEME_CHANGE_EVENT, onCustomChange);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(THEME_CHANGE_EVENT, onCustomChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const setAppTheme = React.useCallback((id: string) => {
    const theme = getTheme(id);
    storeThemeId(theme.id);
    setThemeId(theme.id);
    applyThemeToDom(theme.id);
  }, []);

  return {
    themeId,
    theme: getTheme(themeId),
    setAppTheme,
    isDefault: themeId === DEFAULT_THEME_ID,
  };
}

/**
 * useThemeIcon — آیکون ماژول مطابق تم فعال.
 * نمونه: const WalletIcon = useThemeIcon("wallet", Wallet);
 */
export function useThemeIcon(moduleId: string, fallback: LucideIcon): LucideIcon {
  const { themeId } = useAppTheme();
  return React.useMemo(
    () => getThemeIcon(themeId, moduleId, fallback),
    [themeId, moduleId, fallback]
  );
}

/* ============================================================
 * v16 — تم پیش‌فرض پلتفرم (کنترل سوپرادمین)
 * ============================================================
 * applyPlatformTheme: اعمال تمِ انتخاب‌شدهٔ سوپرادمین برای کاربرِ بدونِ
 * انتخاب شخصی. برخلاف setAppTheme، پرچم «انتخاب صریح کاربر» را نمی‌نویسد
 * تا بعدها اگر کاربر شخصاً تمی برگزید، اولویتش محفوظ بماند.
 * شناسهٔ قدیمی/نامعتبر به‌صورت خودکار به mocha فالبک می‌کند (getTheme).
 */
export function applyPlatformTheme(id: string): void {
  if (typeof window === "undefined") return;
  const theme = getTheme(id);
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme.id);
  } catch {
    /* private mode */
  }
  applyThemeToDom(theme.id);
  window.dispatchEvent(new CustomEvent<string>(THEME_CHANGE_EVENT, { detail: theme.id }));
}
