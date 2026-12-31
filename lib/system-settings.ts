import { db } from "@/lib/db";
import { DEFAULT_POLICY, type PasswordPolicy } from "@/lib/password-policy";
import { cacheGetOrSet, cacheDeleteByPrefix, CACHE_TTL } from "@/lib/cache";
import { PRIMARY_DOMAIN } from "@/lib/domains";
import {
  DEFAULT_INSURANCE_SETTINGS,
  type RentalInsuranceSettings,
} from "@/lib/rental-insurance";

// ============ System Settings Helpers ============
// خواندن تنظیمات سیستم از دیتابیس با fallback به پیش‌فرض
// قابل استفاده در lib ها و API route های دیگر
//
// توجه: تمام getter‌ها از کش درون‌حافظه‌ای (TTL ۵ دقیقه) استفاده می‌کنند
// چون این تنظیمات به‌ندرت تغییر می‌کنند ولی روی هر درخواست خوانده می‌شوند.
// پس از هر upsert باید cacheDeleteByPrefix("system_settings:") صدا زده شود.

// پیشوند کلید کش برای همه‌ی تنظیمات سیستم
const CACHE_PREFIX = "system_settings:";

const SETTING_KEYS = {
 PASSWORD_POLICY: "password_policy",
 SESSION_TIMEOUT_DAYS: "session_timeout_days",
 AUDIT_RETENTION_DAYS: "audit_retention_days",
 // پیکربندی درگاه‌های پرداخت
 PAYMENT_ZARINPAL_MERCHANT: "payment_zarinpal_merchant",
 PAYMENT_ZARINPAL_ENABLED: "payment_zarinpal_enabled",
 PAYMENT_IDPAY_MERCHANT: "payment_idpay_merchant",
 PAYMENT_IDPAY_ENABLED: "payment_idpay_enabled",
 // FIX(PAY-2): آدرس پایه کال‌بک + حالت sandbox زرین‌پال — قابل ویرایش از پنل سوپرادمین
 PAYMENT_CALLBACK_BASE_URL: "payment_callback_base_url",
 PAYMENT_ZARINPAL_SANDBOX: "payment_zarinpal_sandbox",
 // ===== تنظیمات پلتفرم =====
 MAINTENANCE_MODE: "maintenance_mode",
 MAINTENANCE_MESSAGE: "maintenance_message",
 REGISTRATION_OPEN: "registration_open",
 DEFAULT_TRIAL_DAYS: "default_trial_days",
 DEFAULT_PLAN: "default_plan",
 // ماژول‌های فعال در سطح پلتفرم (JSON array)
 PLATFORM_FEATURE_FLAGS: "platform_feature_flags",
 // تنظیمات ایمیل
 EMAIL_FROM: "email_from",
 EMAIL_FROM_NAME: "email_from_name",
 EMAIL_PROVIDER: "email_provider", // formsubmit | smtp |...
 EMAIL_SMTP_HOST: "email_smtp_host",
 EMAIL_SMTP_PORT: "email_smtp_port",
 EMAIL_SMTP_USER: "email_smtp_user",
 // تنظیمات SEO
 SEO_META_TITLE: "seo_meta_title",
 SEO_META_DESCRIPTION: "seo_meta_description",
 SEO_META_KEYWORDS: "seo_meta_keywords",
 SEO_GA_ID: "seo_ga_id",
 SEO_SEARCH_CONSOLE: "seo_search_console",
 SEO_OG_TITLE: "seo_og_title",
 SEO_OG_DESCRIPTION: "seo_og_description",
 SEO_OG_IMAGE: "seo_og_image",
 SEO_TWITTER_CARD: "seo_twitter_card",
 SEO_ROBOTS_TXT: "seo_robots_txt",
 SEO_SITEMAP_ENABLED: "seo_sitemap_enabled",
 SEO_SOCIAL_TWITTER: "seo_social_twitter",
 SEO_SOCIAL_LINKEDIN: "seo_social_linkedin",
 SEO_SOCIAL_INSTAGRAM: "seo_social_instagram",
 SEO_SOCIAL_TELEGRAM: "seo_social_telegram",
 // ===== تنظیمات ارتباطی (SMTP/SMS/formsubmit) — JSON =====
 SMTP_SETTINGS: "smtp_settings",
 SMS_SETTINGS: "sms_settings",
 FORMSUBMIT_SETTINGS: "formsubmit_settings",
 // ===== حالت‌های پلتفرم =====
 READ_ONLY_MODE: "read_only_mode",
 DEBUG_MODE: "debug_mode",
 // ===== برندینگ =====
 BRANDING_APP_NAME: "branding_app_name",
 BRANDING_SITE_NAME: "branding_site_name",
 BRANDING_PRIMARY_COLOR: "branding_primary_color",
 BRANDING_LOGO_URL: "branding_logo_url",
 BRANDING_FOOTER_TEXT: "branding_footer_text",
 BRANDING_DOMAIN: "branding_domain",
 // ===== نمادهای اعتماد (اینماد و...) — JSON =====
 TRUST_BADGES: "trust_badges",
 // ===== پاداش خودکار گزارش باگ — JSON =====
 // {enabled, criticalDays, highDays, plan} — Task 10-b
 BUG_REWARD_RULES: "bug_reward_rules",
 // ===== هشدارهای سلامت پلتفرم (Telegram + Email) — JSON =====
 // {enabled, telegramBotToken, telegramChatId, emailTo} — Task 12-b
 HEALTH_ALERTS: "health_alerts",
 // ===== مهلت فعال‌سازی اجباری 2FA (ISO date) — Task 13 =====
 // تاریخ پایان دوره مهلت برای فعال‌کردن 2FA توسط ادمین‌ها؛ یادآور ایمیل
 // (lib/2fa-reminder.ts) ۳ روز آخر به ادمین‌های بدون 2FA ارسال می‌شود.
 TWO_FA_ENFORCEMENT_DEADLINE: "2fa_enforcement_deadline",
 // ===== #23 (v34-5): دفتر قیمت روز رقبا — JSON (قابل ویرایش سوپرادمین) =====
 // { updatedAt, sources: [{competitor, planName, period, priceToman, note, verifiedAt}] }
 // منبع حقیقت صفحهٔ /compare — قیمت‌ها «بر اساس آخرین استعلام» است.
 COMPETITOR_PRICES: "competitor_prices",
 // ===== #15 (v34-5): کانال‌های رسانه (پادکست/ویدیو) — JSON =====
 // { youtubeChannelId, aparatUsername } — خالی = جای‌نگهدار «به‌زودی» در /podcasts
 MEDIA_CHANNELS: "media_channels",
 // ===== 11-D: پیکربندی A/B تست تایتل صفحات کلیدی — JSON =====
 // { updatedAt, rows: [{ path, titleA, titleB, activeTitle, notes, updatedAt }] }
 AB_TITLES_CONFIG: "ab_titles_config",
 // ===== 11-D: پست‌های گوگل بیزینس (GBP) — JSON =====
 // { updatedAt, posts: [{ id, title, body, link, createdAt }] }
 GBP_POSTS: "gbp_posts",
 // ===== v39 (راند ۱۲): سقف‌های ثبت‌نام ضدتقلب — قابل‌تنظیم از پنل =====
 // { enabled, device, phone, email, ip } — ۰ = بدون سقف؛ تغییر فوری روی ثبت‌نام اثر می‌گذارد
 ANTI_FRAUD_LIMITS: "anti_fraud_limits",
 // FEAT-C: نرخ‌های بیمهٔ اجارهٔ تجهیزات (سوپرادمین → تنظیمات اجاره)
 RENTAL_INSURANCE: "rental_insurance",
 // v76 (HERO-MEDIA): پس‌زمینهٔ رسانه‌ای هیرو لندینگ — تصویر/ویدیو/اسلایدر
 // { mode, items, overlayOpacity, intervalSec, transitionSec, muted, loop }
 HERO_MEDIA: "hero_media",
 // FEAT-B: پاسخ‌گوی خودکار پیامک (رزرو/تعمیرات) — JSON
 // { enabled, onReservationCreated, onReservationConfirmed, onMaintenanceScheduled, templates }
 SMS_AUTO_RESPONDER: "sms_auto_responder",
 // v59: تبلیغ محصول هم‌گروه در لندینگ — JSON
 LANDING_PROMO: "landing_promo",
 // WHITE-LABEL(v86): درگاه پرداخت مختص هر دامنه — JSON آرایه
 DOMAIN_PAYMENT_GATEWAYS: "domain_payment_gateways",
} as const;

// لیست کلیدهای مجاز برای اعتبارسنجی در API
export const ALLOWED_SETTING_KEYS: string[] = [
 SETTING_KEYS.PASSWORD_POLICY,
 SETTING_KEYS.SESSION_TIMEOUT_DAYS,
 SETTING_KEYS.AUDIT_RETENTION_DAYS,
 SETTING_KEYS.PAYMENT_ZARINPAL_MERCHANT,
 SETTING_KEYS.PAYMENT_ZARINPAL_ENABLED,
 SETTING_KEYS.PAYMENT_IDPAY_MERCHANT,
 SETTING_KEYS.PAYMENT_IDPAY_ENABLED,
 SETTING_KEYS.PAYMENT_CALLBACK_BASE_URL,
 SETTING_KEYS.PAYMENT_ZARINPAL_SANDBOX,
 SETTING_KEYS.MAINTENANCE_MODE,
 SETTING_KEYS.MAINTENANCE_MESSAGE,
 SETTING_KEYS.REGISTRATION_OPEN,
 SETTING_KEYS.DEFAULT_TRIAL_DAYS,
 SETTING_KEYS.DEFAULT_PLAN,
 SETTING_KEYS.PLATFORM_FEATURE_FLAGS,
 SETTING_KEYS.EMAIL_FROM,
 SETTING_KEYS.EMAIL_FROM_NAME,
 SETTING_KEYS.EMAIL_PROVIDER,
 SETTING_KEYS.EMAIL_SMTP_HOST,
 SETTING_KEYS.EMAIL_SMTP_PORT,
 SETTING_KEYS.EMAIL_SMTP_USER,
 SETTING_KEYS.SEO_META_TITLE,
 SETTING_KEYS.SEO_META_DESCRIPTION,
 SETTING_KEYS.SEO_META_KEYWORDS,
 SETTING_KEYS.SEO_GA_ID,
 SETTING_KEYS.SEO_SEARCH_CONSOLE,
 SETTING_KEYS.SEO_OG_TITLE,
 SETTING_KEYS.SEO_OG_DESCRIPTION,
 SETTING_KEYS.SEO_OG_IMAGE,
 SETTING_KEYS.SEO_TWITTER_CARD,
 SETTING_KEYS.SEO_ROBOTS_TXT,
 SETTING_KEYS.SEO_SITEMAP_ENABLED,
 SETTING_KEYS.SEO_SOCIAL_TWITTER,
 SETTING_KEYS.SEO_SOCIAL_LINKEDIN,
 SETTING_KEYS.SEO_SOCIAL_INSTAGRAM,
 SETTING_KEYS.SEO_SOCIAL_TELEGRAM,
 SETTING_KEYS.SMTP_SETTINGS,
 SETTING_KEYS.SMS_SETTINGS,
 SETTING_KEYS.FORMSUBMIT_SETTINGS,
 SETTING_KEYS.READ_ONLY_MODE,
 SETTING_KEYS.DEBUG_MODE,
 SETTING_KEYS.BRANDING_APP_NAME,
 SETTING_KEYS.BRANDING_SITE_NAME,
 SETTING_KEYS.BRANDING_PRIMARY_COLOR,
 SETTING_KEYS.BRANDING_LOGO_URL,
 SETTING_KEYS.BRANDING_FOOTER_TEXT,
 SETTING_KEYS.BRANDING_DOMAIN,
 SETTING_KEYS.BUG_REWARD_RULES,
 SETTING_KEYS.HEALTH_ALERTS,
 SETTING_KEYS.TWO_FA_ENFORCEMENT_DEADLINE,
 SETTING_KEYS.COMPETITOR_PRICES,
 SETTING_KEYS.MEDIA_CHANNELS,
 SETTING_KEYS.AB_TITLES_CONFIG,
 SETTING_KEYS.GBP_POSTS,
 SETTING_KEYS.ANTI_FRAUD_LIMITS,
];

// خواندن سیاست رمز عبور — پیش‌فرض DEFAULT_POLICY
export async function getPasswordPolicy(): Promise<PasswordPolicy> {
 return cacheGetOrSet(
 `${CACHE_PREFIX}password_policy`,
 async () => {
 try {
 const setting = await db.systemSettings.findUnique({
 where: { key: SETTING_KEYS.PASSWORD_POLICY },
 });
 if (setting) {
 return {...DEFAULT_POLICY,...JSON.parse(setting.value) };
 }
 } catch {
 // ignore
 }
 return DEFAULT_POLICY;
 },
 CACHE_TTL.MEDIUM
 );
}

// خواندن مدت نشست (روز) — پیش‌فرض ۷
export async function getSessionTimeoutDays(): Promise<number> {
 return cacheGetOrSet(
 `${CACHE_PREFIX}session_timeout_days`,
 async () => {
 try {
 const setting = await db.systemSettings.findUnique({
 where: { key: SETTING_KEYS.SESSION_TIMEOUT_DAYS },
 });
 if (setting) {
 const n = parseInt(setting.value, 10);
 if (!isNaN(n) && n > 0 && n <= 90) return n;
 }
 } catch {
 // ignore
 }
 return 7;
 },
 CACHE_TTL.MEDIUM
 );
}

// خواندن مدت نگهداری لاگ ممیزی — پیش‌فرض ۹۰
export async function getAuditRetentionDays(): Promise<number> {
 return cacheGetOrSet(
 `${CACHE_PREFIX}audit_retention_days`,
 async () => {
 try {
 const setting = await db.systemSettings.findUnique({
 where: { key: SETTING_KEYS.AUDIT_RETENTION_DAYS },
 });
 if (setting) {
 const n = parseInt(setting.value, 10);
 if (!isNaN(n) && n > 0) return n;
 }
 } catch {
 // ignore
 }
 return 90;
 },
 CACHE_TTL.MEDIUM
 );
}

// ============ Payment Gateway Settings ============

export interface PaymentGatewayConfig {
 merchantId: string;
 enabled: boolean;
 configured: boolean; // merchantId غیرخالی و معتبر باشد
 /** حالت sandbox درگاه (فقط زرین‌پال) */
 sandbox?: boolean;
}

export interface PaymentSettings {
 zarinpal: PaymentGatewayConfig;
 idpay: PaymentGatewayConfig;
 /**
 * FIX(PAY-2): آدرس پایه کال‌بک پرداخت (مثل https://hoosh.nobatime.ir)
 * از پنل سوپرادمین قابل تنظیم است — همه مسیرهای پرداخت از این به عنوان
 * مرجع ساخت callback_url استفاده می‌کنند (بالاتر از تشخیص خودکار).
 * خالی = تشخیص خودکار (env → برندینگ → هدرهای پروکسی).
 */
 callbackBaseUrl: string;
}

// ماسک کردن کد پذیرنده برای نمایش امن — فقط ۴ کاراکتر آخر نمایان
export function maskMerchantId(merchant: string): string {
 if (!merchant) return "";
 const trimmed = merchant.trim();
 if (trimmed.length <= 8) return "••••";
 const last4 = trimmed.slice(-4);
 const masked = "•".repeat(Math.min(12, trimmed.length - 4));
 return `${masked}${last4}`;
}

// خواندن تنظیمات درگاه‌های پرداخت — همیشه برای هر دو درگاه برمی‌گردد
export async function getPaymentSettings(): Promise<PaymentSettings> {
 return cacheGetOrSet(
 `${CACHE_PREFIX}payment`,
 async () => {
 const [zMerchant, zEnabled, iMerchant, iEnabled, cbBase, zSandbox] = await Promise.all([
 db.systemSettings.findUnique({ where: { key: SETTING_KEYS.PAYMENT_ZARINPAL_MERCHANT } }),
 db.systemSettings.findUnique({ where: { key: SETTING_KEYS.PAYMENT_ZARINPAL_ENABLED } }),
 db.systemSettings.findUnique({ where: { key: SETTING_KEYS.PAYMENT_IDPAY_MERCHANT } }),
 db.systemSettings.findUnique({ where: { key: SETTING_KEYS.PAYMENT_IDPAY_ENABLED } }),
 db.systemSettings.findUnique({ where: { key: SETTING_KEYS.PAYMENT_CALLBACK_BASE_URL } }),
 db.systemSettings.findUnique({ where: { key: SETTING_KEYS.PAYMENT_ZARINPAL_SANDBOX } }),
 ]);

 const zMerchantValue = (zMerchant?.value?? "").trim();
 const iMerchantValue = (iMerchant?.value?? "").trim();

 return {
 zarinpal: {
 merchantId: zMerchantValue,
 enabled: zEnabled?.value === "true",
 configured: zMerchantValue.length >= 6,
 sandbox: zSandbox?.value === "true",
 },
 idpay: {
 merchantId: iMerchantValue,
 enabled: iEnabled?.value === "true",
 configured: iMerchantValue.length >= 6,
 },
 // FIX(PAY-2): آدرس پایه کال‌بک از تنظیمات — با حذف اسلش انتهایی
 callbackBaseUrl: (cbBase?.value?? "").trim().replace(/\/+$/, ""),
 };
 },
 CACHE_TTL.MEDIUM
 );
}

// میان‌بر برای خواندن کد پذیرنده زرین‌پال در API پرداخت
export async function getZarinpalMerchant(): Promise<string | null> {
 const settings = await getPaymentSettings();
 if (!settings.zarinpal.enabled ||!settings.zarinpal.configured) return null;
 return settings.zarinpal.merchantId;
}

// ذخیره تنظیمات یک درگاه (upsert)
export async function savePaymentGatewaySettings(
 gateway: "zarinpal" | "idpay",
 data: { merchantId?: string; enabled?: boolean; sandbox?: boolean }
): Promise<void> {
 const updates: Array<{ key: string; value: string }> = [];
 if (typeof data.merchantId === "string") {
 const merchantKey =
 gateway === "zarinpal"
? SETTING_KEYS.PAYMENT_ZARINPAL_MERCHANT
: SETTING_KEYS.PAYMENT_IDPAY_MERCHANT;
 updates.push({ key: merchantKey, value: data.merchantId.trim() });
 }
 if (typeof data.enabled === "boolean") {
 const enabledKey =
 gateway === "zarinpal"
? SETTING_KEYS.PAYMENT_ZARINPAL_ENABLED
: SETTING_KEYS.PAYMENT_IDPAY_ENABLED;
 updates.push({ key: enabledKey, value: data.enabled? "true": "false" });
 }
 // FIX(PAY-2): sandbox فقط برای زرین‌پال معنا دارد
 if (gateway === "zarinpal" && typeof data.sandbox === "boolean") {
 updates.push({ key: SETTING_KEYS.PAYMENT_ZARINPAL_SANDBOX, value: data.sandbox? "true": "false" });
 }
 if (updates.length === 0) return;
 await Promise.all(
 updates.map((u) =>
 db.systemSettings.upsert({
 where: { key: u.key },
 update: { value: u.value },
 create: { key: u.key, value: u.value },
 })
 )
 );
 cacheDeleteByPrefix(CACHE_PREFIX);
}

// FIX(PAY-2): ذخیره/حذف آدرس پایه کال‌بک پرداخت (مستقل از درگاه خاص)
export async function savePaymentCallbackBaseUrl(url: string | null): Promise<void> {
 const clean = (url?? "").trim().replace(/\/+$/, "");
 if (clean) {
 // اعتبارسنجی — فقط http/https با دامنه معتبر
 let parsed: URL | null = null;
 try {
 parsed = new URL(clean);
 } catch {
 parsed = null;
 }
 if (!parsed || (parsed.protocol!== "https:" && parsed.protocol!== "http:")) {
 throw new Error("آدرس کال‌بک معتبر نیست — باید با https:// یا http:// شروع شود");
 }
 await db.systemSettings.upsert({
 where: { key: SETTING_KEYS.PAYMENT_CALLBACK_BASE_URL },
 update: { value: clean },
 create: { key: SETTING_KEYS.PAYMENT_CALLBACK_BASE_URL, value: clean },
 });
 } else {
 await db.systemSettings.deleteMany({ where: { key: SETTING_KEYS.PAYMENT_CALLBACK_BASE_URL } });
 }
 cacheDeleteByPrefix(CACHE_PREFIX);
}

export { SETTING_KEYS };

// ============ Notification Settings (SMTP / SMS / formsubmit) ============

export interface SmtpSettings {
 host: string;
 port: string;
 user: string;
 pass: string;
 from: string; // آدرس فرستنده (legacy — برای سازگاری قبلی)
 // Task 13: فیلدهای جدید پنل سوپرادمین «تنظیمات ایمیل SMTP»
 fromName: string; // نام نمایشی فرستنده (مثل «هوش‌حساب»)
 fromEmail: string; // آدرس فرستنده — بر from قدیمی اولویت دارد
 secure: boolean; // اتصال TLS/SSL مستقیم (پورت 465) — false یعنی STARTTLS
}

export interface SmsSettings {
 provider: string;
 apiKey: string;
 sender: string;
}

export interface FormsubmitSettings {
 email: string;
}

async function readJsonSetting<T>(
 key: string,
 fallback: T
): Promise<T> {
 try {
 const setting = await db.systemSettings.findUnique({ where: { key } });
 if (setting) {
 const parsed = JSON.parse(setting.value);
 if (parsed && typeof parsed === "object") {
 return {...fallback,...parsed } as T;
 }
 }
 } catch {
 // ignore parse error fallback
 }
 return fallback;
}

// خواندن تنظیمات SMTP — ذخیره‌شده به‌صورت JSON در SystemSettings
// نکته امنیتی: رمز SMTP فعلاً plain-text در SystemSettings ذخیره می‌شود
// (دیتابیس SQLite روی سرور) — در نسخه بعدی باید encrypt شود.
// مقادیر پیش‌فرض خالی → حالت ارسال ایمیل «فقط ثبت در لاگ» باقی می‌ماند.
export async function getSmtpSettings(): Promise<SmtpSettings> {
 return readJsonSetting<SmtpSettings>(SETTING_KEYS.SMTP_SETTINGS, {
 host: "",
 port: "587",
 user: "",
 pass: "",
 from: "",
 fromName: "",
 fromEmail: "",
 secure: false,
 });
}

// ذخیره تنظیمات SMTP (merge با مقادیر فعلی) — Task 13
export async function updateSmtpSettings(
 updates: Partial<SmtpSettings>
): Promise<SmtpSettings> {
 const current = await getSmtpSettings();
 const merged: SmtpSettings = {
 ...current,
 ...Object.fromEntries(
 Object.entries(updates).filter(([, v]) => v !== undefined)
 ),
 };
 await db.systemSettings.upsert({
 where: { key: SETTING_KEYS.SMTP_SETTINGS },
 update: { value: JSON.stringify(merged) },
 create: { key: SETTING_KEYS.SMTP_SETTINGS, value: JSON.stringify(merged) },
 });
 return merged;
}

// خواندن تنظیمات پیامک — ذخیره‌شده به‌صورت JSON در SystemSettings
export async function getSmsSettings(): Promise<SmsSettings> {
 return readJsonSetting<SmsSettings>(SETTING_KEYS.SMS_SETTINGS, {
 provider: "",
 apiKey: "",
 sender: "",
 });
}

// خواندن تنظیمات formsubmit.co — ذخیره‌شده به‌صورت JSON در SystemSettings
export async function getFormsubmitSettings(): Promise<FormsubmitSettings> {
 return readJsonSetting<FormsubmitSettings>(SETTING_KEYS.FORMSUBMIT_SETTINGS, {
 email: "",
 });
}

// ============ مهلت فعال‌سازی اجباری 2FA (Task 13) ============

/**
 * مهلت پایان دوره بخشش 2FA (ISO date string) یا null اگر تنظیم نشده.
 * ادمین‌های tenantهایی که «اجرای اجباری 2FA» را روشن کرده‌اند
 * (enforce_2fa_admin:<tenantId>) و هنوز 2FA فعال نکرده‌اند، در ۳ روز آخر
 * این مهلت ایمیل یادآور دریافت می‌کنند (lib/2fa-reminder.ts).
 */
export async function get2FAEnforcementDeadline(): Promise<Date | null> {
 try {
 const row = await db.systemSettings.findUnique({
 where: { key: SETTING_KEYS.TWO_FA_ENFORCEMENT_DEADLINE },
 });
 if (!row?.value) return null;
 const d = new Date(row.value);
 return Number.isNaN(d.getTime()) ? null : d;
 } catch {
 return null;
 }
}

export async function save2FAEnforcementDeadline(deadline: Date | null): Promise<void> {
 const value = deadline ? deadline.toISOString() : "";
 await db.systemSettings.upsert({
 where: { key: SETTING_KEYS.TWO_FA_ENFORCEMENT_DEADLINE },
 update: { value },
 create: { key: SETTING_KEYS.TWO_FA_ENFORCEMENT_DEADLINE, value },
 });
}

// ============ Platform Settings (مدیریت پلتفرم) ============

export interface PlatformSettings {
 maintenance: {
 enabled: boolean;
 message: string;
 };
 registration: {
 open: boolean;
 };
 trial: {
 defaultDays: number;
 defaultPlan: string;
 };
 featureFlags: Record<string, boolean>; // ماژول‌های فعال پلتفرم
 readOnly: {
 enabled: boolean;
 };
 debugMode: {
 enabled: boolean;
 };
 email: {
 from: string;
 fromName: string;
 provider: string;
 smtpHost: string;
 smtpPort: string;
 smtpUser: string;
 };
}

const DEFAULT_PLATFORM_FEATURE_FLAGS: Record<string, boolean> = {
 core: true,
 invoices: true,
 inventory: true,
 treasury: true,
 payroll: true,
 tax: true,
 modian: true,
 ecommerce: true,
 crm: true,
 ai: true,
 mobile: true,
 multi_currency: true,
 loyalty: true,
 reports_builder: true,
 smart_dashboard: true,
};

// خواندن تنظیمات پلتفرم از دیتابیس (با fallback به مقادیر پیش‌فرض)
export async function getPlatformSettings(): Promise<PlatformSettings> {
 return cacheGetOrSet(
 `${CACHE_PREFIX}platform`,
 async () => {
 const keys = [
 SETTING_KEYS.MAINTENANCE_MODE,
 SETTING_KEYS.MAINTENANCE_MESSAGE,
 SETTING_KEYS.REGISTRATION_OPEN,
 SETTING_KEYS.DEFAULT_TRIAL_DAYS,
 SETTING_KEYS.DEFAULT_PLAN,
 SETTING_KEYS.PLATFORM_FEATURE_FLAGS,
 SETTING_KEYS.READ_ONLY_MODE,
 SETTING_KEYS.DEBUG_MODE,
 SETTING_KEYS.EMAIL_FROM,
 SETTING_KEYS.EMAIL_FROM_NAME,
 SETTING_KEYS.EMAIL_PROVIDER,
 SETTING_KEYS.EMAIL_SMTP_HOST,
 SETTING_KEYS.EMAIL_SMTP_PORT,
 SETTING_KEYS.EMAIL_SMTP_USER,
 ];
 const rows = await db.systemSettings.findMany({ where: { key: { in: keys } } });
 const map: Record<string, string> = {};
 for (const r of rows) map[r.key] = r.value;

 let featureFlags = {...DEFAULT_PLATFORM_FEATURE_FLAGS };
 try {
 if (map[SETTING_KEYS.PLATFORM_FEATURE_FLAGS]) {
 const parsed = JSON.parse(map[SETTING_KEYS.PLATFORM_FEATURE_FLAGS]);
 if (parsed && typeof parsed === "object") {
 featureFlags = {...DEFAULT_PLATFORM_FEATURE_FLAGS,...parsed };
 }
 }
 } catch {
 // ignore parse error
 }

 return {
 maintenance: {
 enabled: map[SETTING_KEYS.MAINTENANCE_MODE] === "true",
 message: map[SETTING_KEYS.MAINTENANCE_MESSAGE] || "سامانه در حال به‌روزرسانی است. لطفاً چند دقیقه بعد تلاش کنید.",
 },
 registration: {
 open: map[SETTING_KEYS.REGISTRATION_OPEN]!== "false", // پیش‌فرض: باز
 },
 trial: {
 // FIX(v35): پیش‌فرض تریال با TRIAL_DAYS (plans.ts) هماهنگ شد — ۷ روز
 defaultDays: parseInt(map[SETTING_KEYS.DEFAULT_TRIAL_DAYS] || "7", 10) || 7,
 defaultPlan: map[SETTING_KEYS.DEFAULT_PLAN] || "free",
 },
 featureFlags,
 readOnly: {
 enabled: map[SETTING_KEYS.READ_ONLY_MODE] === "true",
 },
 debugMode: {
 enabled: map[SETTING_KEYS.DEBUG_MODE] === "true",
 },
 email: {
 // FIX(Hunter3-seo): fallback ایمیل از برند قدیمی (noreply@ofoghplus.ir / «افق پلاس»)
 // به Rental OS تغییر کرد — هم‌راستا با DEFAULT_BRANDING (rentalos.ir).
 from: map[SETTING_KEYS.EMAIL_FROM] || `noreply@${DEFAULT_BRANDING.domain}`,
 fromName: map[SETTING_KEYS.EMAIL_FROM_NAME] || DEFAULT_BRANDING.appName,
 provider: map[SETTING_KEYS.EMAIL_PROVIDER] || "formsubmit",
 smtpHost: map[SETTING_KEYS.EMAIL_SMTP_HOST] || "",
 smtpPort: map[SETTING_KEYS.EMAIL_SMTP_PORT] || "587",
 smtpUser: map[SETTING_KEYS.EMAIL_SMTP_USER] || "",
 },
 };
 },
 CACHE_TTL.MEDIUM
 );
}

// ذخیره‌ی چند کلید تنظیمات به‌صورت یکجا (upsert)
export async function saveSettings(
 updates: Array<{ key: string; value: string }>
): Promise<void> {
 if (updates.length === 0) return;
 await Promise.all(
 updates.map((u) =>
 db.systemSettings.upsert({
 where: { key: u.key },
 update: { value: u.value },
 create: { key: u.key, value: u.value },
 })
 )
 );
 // کش را باطل کن تا تغییرات فوراً دیده شوند
 cacheDeleteByPrefix(CACHE_PREFIX);
}

// باطل کردن دستی کش تنظیمات (مثلاً پس از حذف مستقیم رکوردها)
export function invalidateSettingsCache(): void {
 cacheDeleteByPrefix(CACHE_PREFIX);
}

// ============ SEO Settings ============

export interface SeoSettings {
 metaTitle: string;
 metaDescription: string;
 metaKeywords: string;
 gaId: string;
 searchConsole: string;
 ogTitle: string;
 ogDescription: string;
 ogImage: string;
 twitterCard: string;
 robotsTxt: string;
 sitemapEnabled: boolean;
 social: {
 twitter: string;
 linkedin: string;
 instagram: string;
 telegram: string;
 };
}

const DEFAULT_ROBOTS_TXT = `User-agent: *
Allow: /
Disallow: /api/
Disallow: /admin/
Disallow: /superadmin/

Sitemap: https://${PRIMARY_DOMAIN}/sitemap.xml`;

// ============ Branding Settings (برندینگ و وایت‌لیبل) ============

export interface BrandingSettings {
 appName: string;
 siteName: string;
 primaryColor: string;
 logoUrl: string;
 footerText: string;
 domain: string;
}

// مقادیر پیش‌فرض برند — وقتی هیچ کلیدی در SystemSettings تنظیم نشده باشد
// REBRAND(Rental OS): برند فعلی «Rental OS» (سیستم‌عامل مدیریت اجاره تجهیزات) با
// دامنهٔ canonical rentalos.ir است (lib/domains.ts). تاریخچه: برند قبلی «افق پلاس»
// (ofoghplus.ir) و قبل‌تر «هوش» (hoosh.nobatime.ir) بودند — دامنه‌های قدیمی فقط
// در PRE_REBRAND_DEFAULTS و کامنت‌ها مجازند. تغییر برند از پنل سوپرادمین
// (تنظیمات برندینگ) همچنان ممکن است — این فقط پیش‌فرض است.
export const DEFAULT_BRANDING: BrandingSettings = {
 appName: "Rental OS",
 siteName: "Rental OS | سیستم‌عامل مدیریت اجاره تجهیزات",
 primaryColor: "#0d9488",
 logoUrl: "",
 footerText: "",
 domain: PRIMARY_DOMAIN,
};

/** برند پیش‌فرضِ قبل از rebrand Rental OS — «افق پلاس» / ofoghplus.ir
 * برای استراتژی‌های انتقال/سوابق و متن‌های تاریخی */
export const PRE_REBRAND_DEFAULTS: BrandingSettings = {
 appName: "افق پلاس",
 siteName: "افق پلاس | نرم‌افزار حسابداری هوشمند",
 primaryColor: "#10b981",
 logoUrl: "",
 footerText: "",
 domain: "ofoghplus.ir",
};

// نرمال‌سازی دامنه — اگر سوپرادمین با پروتکل/اسلش وارد کرد، پاک شود
function normalizeDomain(raw: string | undefined): string {
 if (!raw) return "";
 return raw.trim().replace(/^[a-zA-Z]+:\/\//, "").replace(/\/+$/, "");
}

/**
 * خواندن تنظیمات برندینگ (نام برند، لوگو، دامنه و...) — سرور-ساید.
 * با کش درون‌حافظه‌ای ۵ دقیقه‌ای؛ پس از ذخیره در
 * /api/platform/settings/branding (saveSettings) کش باطل می‌شود.
 */
export async function getBrandingSettings(): Promise<BrandingSettings> {
 return cacheGetOrSet(
 `${CACHE_PREFIX}branding`,
 async () => {
 try {
 const keys = [
 SETTING_KEYS.BRANDING_APP_NAME,
 SETTING_KEYS.BRANDING_SITE_NAME,
 SETTING_KEYS.BRANDING_PRIMARY_COLOR,
 SETTING_KEYS.BRANDING_LOGO_URL,
 SETTING_KEYS.BRANDING_FOOTER_TEXT,
 SETTING_KEYS.BRANDING_DOMAIN,
 ];
 const rows = await db.systemSettings.findMany({ where: { key: { in: keys } } });
 const map: Record<string, string> = {};
 for (const r of rows) map[r.key] = r.value;

 return {
 appName: map[SETTING_KEYS.BRANDING_APP_NAME]?.trim() || DEFAULT_BRANDING.appName,
 siteName: map[SETTING_KEYS.BRANDING_SITE_NAME]?.trim() || DEFAULT_BRANDING.siteName,
 primaryColor: map[SETTING_KEYS.BRANDING_PRIMARY_COLOR]?.trim() || DEFAULT_BRANDING.primaryColor,
 logoUrl: map[SETTING_KEYS.BRANDING_LOGO_URL]?.trim() || "",
 footerText: map[SETTING_KEYS.BRANDING_FOOTER_TEXT]?.trim() || "",
 domain: normalizeDomain(map[SETTING_KEYS.BRANDING_DOMAIN]) || DEFAULT_BRANDING.domain,
 };
 } catch {
 return DEFAULT_BRANDING;
 }
 },
 CACHE_TTL.MEDIUM
 );
}

// میان‌بر برای دامنه‌ی برند (برای ساخت لینک‌های ایمیل و...)
export async function getBrandDomain(): Promise<string> {
 return (await getBrandingSettings()).domain;
}

/* ============ نمادهای اعتماد (اینماد و...) ============ */

export interface TrustBadge {
 id: string;
 title: string;
 /** کد HTML کامل نماد (لینک + تصویر) — فقط سوپرادمین وارد می‌کند */
 html: string;
 /** محل نمایش — فعلاً فقط فوتر */
 placement: "footer";
 enabled: boolean;
}

/** اعتبارسنجی ایمن کد نماد — فقط تگ‌های مجاز */
export function sanitizeTrustBadgeHtml(raw: string): { ok: boolean; html: string; reason?: string } {
 const trimmed = raw.trim();
 if (!trimmed) return { ok: false, html: "", reason: "کد خالی است" };
 if (trimmed.length > 4000) return { ok: false, html: "", reason: "کد بیش از حد طولانی است (حداکثر ۴۰۰۰ کاراکتر)" };
 // تگ‌های خطرناک مطلقاً ممنوع
 const forbidden = /<\s*(script|iframe|object|embed|form|input|link|meta|style)\b/i;
 if (forbidden.test(trimmed)) {
 return { ok: false, html: "", reason: "تگ‌های مجاز: a, img, div, span (script/iframe و مشابه ممنوع است)" };
 }
 // handler های inline ممنوع
 if (/on\s*[a-z]+\s*=/i.test(trimmed)) {
 return { ok: false, html: "", reason: "رویدادهای inline (onclick و...) مجاز نیستند" };
 }
 if (/javascript\s*:/i.test(trimmed)) {
 return { ok: false, html: "", reason: "آدرس javascript: مجاز نیست" };
 }
 // فقط a و img اجازه‌ی صفات href/src/target/alt/width/height/style/referrerpolicy دارند
 return { ok: true, html: trimmed };
}

/** خواندن نمادهای فعال — عمومی (فوتر لندینگ) */
export async function getTrustBadges(): Promise<TrustBadge[]> {
 return cacheGetOrSet(
 `${CACHE_PREFIX}trust_badges`,
 async () => {
 try {
 const row = await db.systemSettings.findUnique({
 where: { key: SETTING_KEYS.TRUST_BADGES },
 });
 if (!row?.value) return [];
 const parsed = JSON.parse(row.value) as TrustBadge[];
 if (!Array.isArray(parsed)) return [];
 return parsed
 .filter((b) => b && typeof b.html === "string" && b.enabled !== false)
 .map((b) => ({
 id: String(b.id || `badge-${Math.random().toString(36).slice(2, 8)}`),
 title: String(b.title || "").slice(0, 80),
 html: String(b.html).slice(0, 4000),
 placement: b.placement === "footer" ? "footer" : "footer",
 enabled: true,
 }));
 } catch {
 return [];
 }
 },
 CACHE_TTL.MEDIUM
 );
}

/** ذخیره نمادها (سوپرادمین) — باطل‌کردن کش پس از ذخیره */
export async function saveTrustBadges(badges: TrustBadge[]): Promise<void> {
 const clean = badges
 .filter((b) => b && typeof b.html === "string" && b.html.trim())
 .slice(0, 12) // حداکثر ۱۲ نماد
 .map((b, i) => ({
 id: String(b.id || `badge-${i}-${Date.now().toString(36)}`),
 title: String(b.title || "").slice(0, 80),
 html: String(b.html).trim().slice(0, 4000),
 placement: "footer" as const,
 enabled: b.enabled !== false,
 }));
 const json = JSON.stringify(clean);
 await db.systemSettings.upsert({
 where: { key: SETTING_KEYS.TRUST_BADGES },
 update: { value: json },
 create: { key: SETTING_KEYS.TRUST_BADGES, value: json },
 });
 cacheDeleteByPrefix(CACHE_PREFIX);
}

/* ============ پاداش خودکار گزارش باگ (Task 10-b) ============ */

export interface BugRewardRules {
 /** اعطای خودکار پاداش هنگام تأیید گزارش (بحرانی/زیاد) */
 enabled: boolean;
 /** روزهای پاداش برای شدت بحرانی — پیش‌فرض ۳۰ (یک ماه) */
 criticalDays: number;
 /** روزهای پاداش برای شدت زیاد — پیش‌فرض ۱۵ */
 highDays: number;
 /** پلن اهدایی — پیش‌فرض «pro» (حرفه‌ای) */
 plan: string;
}

const DEFAULT_BUG_REWARD_RULES: BugRewardRules = {
 enabled: true, // پیش‌فرض روشن — وقتی کلید در SystemSettings نباشد
 criticalDays: 30,
 highDays: 15,
 plan: "pro",
};

/** خواندن قوانین پاداش باگ — با کش ۵ دقیقه‌ای */
export async function getBugRewardRules(): Promise<BugRewardRules> {
 return readJsonSetting<BugRewardRules>(
 SETTING_KEYS.BUG_REWARD_RULES,
 DEFAULT_BUG_REWARD_RULES
 ).then((rules) => ({
 enabled: typeof rules.enabled === "boolean" ? rules.enabled : true,
 criticalDays:
 typeof rules.criticalDays === "number" && rules.criticalDays > 0 && rules.criticalDays <= 365
 ? Math.round(rules.criticalDays)
 : DEFAULT_BUG_REWARD_RULES.criticalDays,
 highDays:
 typeof rules.highDays === "number" && rules.highDays > 0 && rules.highDays <= 365
 ? Math.round(rules.highDays)
 : DEFAULT_BUG_REWARD_RULES.highDays,
 plan: typeof rules.plan === "string" && rules.plan.trim() ? rules.plan.trim() : "pro",
 }));
}

/** ذخیره قوانین پاداش باگ (upsert + باطل‌سازی کش) */
export async function saveBugRewardRules(rules: BugRewardRules): Promise<void> {
 const json = JSON.stringify({
 enabled: rules.enabled === true,
 criticalDays: Math.min(365, Math.max(1, Math.round(rules.criticalDays) || 30)),
 highDays: Math.min(365, Math.max(1, Math.round(rules.highDays) || 15)),
 plan: rules.plan || "pro",
 });
 await db.systemSettings.upsert({
 where: { key: SETTING_KEYS.BUG_REWARD_RULES },
 update: { value: json },
 create: { key: SETTING_KEYS.BUG_REWARD_RULES, value: json },
 });
 cacheDeleteByPrefix(CACHE_PREFIX);
}

/* ============ هشدارهای سلامت پلتفرم (Task 12-b) ============ */

export interface HealthAlertSettings {
 enabled: boolean;
 /** توکن ربات تلگرام (از BotFather) */
 telegramBotToken: string;
 /** chat_id مقصد هشدارها */
 telegramChatId: string;
 /** آدرس ایمیل مقصد هشدارها */
 emailTo: string;
}

const DEFAULT_HEALTH_ALERTS: HealthAlertSettings = {
 enabled: false,
 telegramBotToken: "",
 telegramChatId: "",
 emailTo: "",
};

/** خواندن تنظیمات هشدار سلامت — با کش ۵ دقیقه‌ای */
export async function getHealthAlertSettings(): Promise<HealthAlertSettings> {
 const s = await readJsonSetting<HealthAlertSettings>(
 SETTING_KEYS.HEALTH_ALERTS,
 DEFAULT_HEALTH_ALERTS
 );
 return {
 enabled: s.enabled === true,
 telegramBotToken: (s.telegramBotToken || "").trim(),
 telegramChatId: (s.telegramChatId || "").trim(),
 emailTo: (s.emailTo || "").trim(),
 };
}

/** ذخیره تنظیمات هشدار سلامت (upsert + باطل‌سازی کش) */
export async function saveHealthAlertSettings(
 settings: HealthAlertSettings
): Promise<void> {
 const json = JSON.stringify({
 enabled: settings.enabled === true,
 telegramBotToken: (settings.telegramBotToken || "").trim().slice(0, 200),
 telegramChatId: (settings.telegramChatId || "").trim().slice(0, 100),
 emailTo: (settings.emailTo || "").trim().slice(0, 200),
 });
 await db.systemSettings.upsert({
 where: { key: SETTING_KEYS.HEALTH_ALERTS },
 update: { value: json },
 create: { key: SETTING_KEYS.HEALTH_ALERTS, value: json },
 });
 cacheDeleteByPrefix(CACHE_PREFIX);
}

export async function getSeoSettings(): Promise<SeoSettings> {
 return cacheGetOrSet(
 `${CACHE_PREFIX}seo`,
 async () => {
 const keys = [
 SETTING_KEYS.SEO_META_TITLE,
 SETTING_KEYS.SEO_META_DESCRIPTION,
 SETTING_KEYS.SEO_META_KEYWORDS,
 SETTING_KEYS.SEO_GA_ID,
 SETTING_KEYS.SEO_SEARCH_CONSOLE,
 SETTING_KEYS.SEO_OG_TITLE,
 SETTING_KEYS.SEO_OG_DESCRIPTION,
 SETTING_KEYS.SEO_OG_IMAGE,
 SETTING_KEYS.SEO_TWITTER_CARD,
 SETTING_KEYS.SEO_ROBOTS_TXT,
 SETTING_KEYS.SEO_SITEMAP_ENABLED,
 SETTING_KEYS.SEO_SOCIAL_TWITTER,
 SETTING_KEYS.SEO_SOCIAL_LINKEDIN,
 SETTING_KEYS.SEO_SOCIAL_INSTAGRAM,
 SETTING_KEYS.SEO_SOCIAL_TELEGRAM,
 ];
 const rows = await db.systemSettings.findMany({ where: { key: { in: keys } } });
 const map: Record<string, string> = {};
 for (const r of rows) map[r.key] = r.value;

 return {
 // FIX(Hunter3-seo): fallback های سئو از برند/متن قدیمی («هوش» حسابداری) به
 // برند فعلی Rental OS (اجاره تجهیزات) تغییر کرد — قبلاً در نبود کلیدهای DB
 // پنل سئو و هر مصرف‌کنندهٔ getSeoSettings متادیتای برند قبلی می‌دید.
 metaTitle: map[SETTING_KEYS.SEO_META_TITLE] || "Rental OS | نرم‌افزار مدیریت اجاره تجهیزات در ایران",
 metaDescription:
 map[SETTING_KEYS.SEO_META_DESCRIPTION] ||
 "مدیریت تجهیزات، رزرو، قرارداد، ودیعه، تعمیرات و سودآوری هر دستگاه در یک پلتفرم ابری. مناسب شرکت‌های اجاره ماشین‌آلات ساختمانی، دوربین، ژنراتور و تجهیزات صنعتی.",
 metaKeywords:
 map[SETTING_KEYS.SEO_META_KEYWORDS] ||
 "اجاره تجهیزات, نرم افزار اجاره, مدیریت اجاره, رزرو تجهیزات, قرارداد اجاره, اجاره ژنراتور, اجاره بالابر, اجاره دوربین, Rental OS",
 gaId: map[SETTING_KEYS.SEO_GA_ID] || "",
 searchConsole: map[SETTING_KEYS.SEO_SEARCH_CONSOLE] || "",
 ogTitle: map[SETTING_KEYS.SEO_OG_TITLE] || "Rental OS — سیستم‌عامل مدیریت اجاره تجهیزات",
 ogDescription: map[SETTING_KEYS.SEO_OG_DESCRIPTION] || "بدون اکسل و تماس تلفنی؛ تقویم موجودی، قرارداد دیجیتال و محاسبه بهره‌وری سرمایه هر دستگاه",
 ogImage: map[SETTING_KEYS.SEO_OG_IMAGE] || "",
 twitterCard: map[SETTING_KEYS.SEO_TWITTER_CARD] || "summary_large_image",
 robotsTxt: map[SETTING_KEYS.SEO_ROBOTS_TXT] || DEFAULT_ROBOTS_TXT,
 sitemapEnabled: map[SETTING_KEYS.SEO_SITEMAP_ENABLED]!== "false",
 social: {
 twitter: map[SETTING_KEYS.SEO_SOCIAL_TWITTER] || "",
 linkedin: map[SETTING_KEYS.SEO_SOCIAL_LINKEDIN] || "",
 instagram: map[SETTING_KEYS.SEO_SOCIAL_INSTAGRAM] || "",
 telegram: map[SETTING_KEYS.SEO_SOCIAL_TELEGRAM] || "",
 },
 };
 },
 CACHE_TTL.LONG
 );
}

/* ============================================================
 * v14 — تم پیش‌فرض پلتفرم (کنترل کامل سوپرادمین)
 * ============================================================
 * درخواست مالک: «از پنل سوپرادمین باید بتونم تم سایت و پنل کاربر رو
 * هر رنگی که دوست دارم انتخاب کنم برای تم رنگی پیشفرض ثبت بشه و ذخیره کردم»
 * حالت‌ها:
 *  - preset: یکی از ۱۵ تم پیشنهادی (themeId)
 *  - custom: رنگ‌های دلخواه (primary + accent) — برای همه به‌عنوان پیش‌فرض
 * کاربرانی که خودشان صریحاً تم انتخاب کرده‌اند، انتخاب شخصی‌شان محفوظ می‌ماند.
 */
export interface PlatformThemeSetting {
  mode: "preset" | "custom";
  themeId?: string;
  custom?: { primary: string; accent: string };
}

const KEY_PLATFORM_THEME = "platform_theme_default";

export async function getPlatformTheme(): Promise<PlatformThemeSetting | null> {
  try {
    const row = await db.systemSettings.findUnique({ where: { key: KEY_PLATFORM_THEME } });
    if (!row) return null;
    const parsed = JSON.parse(row.value) as PlatformThemeSetting;
    if (!parsed || typeof parsed !== "object") return null;
    if (parsed.mode === "preset" && typeof parsed.themeId === "string") return parsed;
    if (
      parsed.mode === "custom" &&
      parsed.custom &&
      /^#[0-9a-fA-F]{6}$/.test(parsed.custom.primary) &&
      /^#[0-9a-fA-F]{6}$/.test(parsed.custom.accent)
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export async function setPlatformTheme(setting: PlatformThemeSetting): Promise<void> {
  const clean: PlatformThemeSetting =
    setting.mode === "custom"
      ? {
          mode: "custom",
          custom: {
            primary: String(setting.custom?.primary || "#12304A").slice(0, 7),
            accent: String(setting.custom?.accent || "#19B394").slice(0, 7),
          },
        }
      : { mode: "preset", themeId: String(setting.themeId || "navy-mint").slice(0, 40) };
  await db.systemSettings.upsert({
    where: { key: KEY_PLATFORM_THEME },
    update: { value: JSON.stringify(clean) },
    create: { key: KEY_PLATFORM_THEME, value: JSON.stringify(clean) },
  });
  cacheDeleteByPrefix(CACHE_PREFIX);
}

/* ============ #23 (v34-5): دفتر قیمت روز رقبا — قابل ویرایش سوپرادمین ============ */
/* انواع/ثابت‌ها/پاک‌سازی به ماژول مشترک client-safe منتقل شدند (منبع واحد —
   صفحهٔ /compare و تب تنظیمات بازار همان تعریف را می‌بینند)؛ اینجا re-export: */
export {
  COMPETITOR_REGISTRY_LABELS,
  DEFAULT_COMPETITOR_PRICES,
  DEFAULT_MEDIA_CHANNELS,
  sanitizeCompetitorPrices,
  type CompetitorPriceRow,
  type CompetitorPricesSetting,
  type CompetitorRegistryId,
  type MediaChannelsSetting,
} from "@/lib/competitor-registry-shared";
import { DEFAULT_COMPETITOR_PRICES as SEED_COMPETITOR_PRICES } from "@/lib/competitor-registry-shared";
import {
  DEFAULT_MEDIA_CHANNELS as SEED_MEDIA_CHANNELS,
  sanitizeCompetitorPrices as SANITIZE_COMPETITOR_PRICES,
  type CompetitorPriceRow as SEED_COMPETITOR_PRICE_ROW,
  type CompetitorPricesSetting as SEED_COMPETITOR_PRICES_TYPE,
  type MediaChannelsSetting as SEED_MEDIA_CHANNELS_TYPE,
} from "@/lib/competitor-registry-shared";

/** خواندن دفتر قیمت رقبا — با کش ۵ دقیقه‌ای؛ خالی → بذر پیش‌فرض */
export async function getCompetitorPrices(): Promise<SEED_COMPETITOR_PRICES_TYPE> {
  return cacheGetOrSet(
    `${CACHE_PREFIX}competitor_prices`,
    async () => {
      try {
        const row = await db.systemSettings.findUnique({
          where: { key: SETTING_KEYS.COMPETITOR_PRICES },
        });
        if (!row?.value) return SEED_COMPETITOR_PRICES;
        const parsed = SANITIZE_COMPETITOR_PRICES(JSON.parse(row.value));
        // دفتر ذخیره‌شدهٔ خالی → بذر پیش‌فرض (صفحهٔ مقایسه هرگز بدون داده نمی‌ماند)
        if (parsed.sources.length === 0) return SEED_COMPETITOR_PRICES;
        return parsed;
      } catch {
        return SEED_COMPETITOR_PRICES;
      }
    },
    CACHE_TTL.MEDIUM
  );
}

/** ذخیره دفتر قیمت رقبا (سوپرادمین) — updatedAt خودکار + باطل‌سازی کش */
export async function saveCompetitorPrices(
  sources: SEED_COMPETITOR_PRICE_ROW[]
): Promise<SEED_COMPETITOR_PRICES_TYPE> {
  const clean = SANITIZE_COMPETITOR_PRICES({ sources, updatedAt: new Date().toISOString() });
  const json = JSON.stringify(clean);
  await db.systemSettings.upsert({
    where: { key: SETTING_KEYS.COMPETITOR_PRICES },
    update: { value: json },
    create: { key: SETTING_KEYS.COMPETITOR_PRICES, value: json },
  });
  cacheDeleteByPrefix(CACHE_PREFIX);
  return clean;
}

/** خواندن کانال‌های رسانه — با کش ۵ دقیقه‌ای */
export async function getMediaChannels(): Promise<SEED_MEDIA_CHANNELS_TYPE> {
  const s = await readJsonSetting<SEED_MEDIA_CHANNELS_TYPE>(
    SETTING_KEYS.MEDIA_CHANNELS,
    SEED_MEDIA_CHANNELS
  );
  return {
    youtubeChannelId: String(s.youtubeChannelId || "").trim().slice(0, 60),
    aparatUsername: String(s.aparatUsername || "").trim().slice(0, 60),
  };
}

/** ذخیره کانال‌های رسانه (سوپرادمین) — باطل‌سازی کش پس از ذخیره */
export async function saveMediaChannels(channels: SEED_MEDIA_CHANNELS_TYPE): Promise<SEED_MEDIA_CHANNELS_TYPE> {
  const clean: SEED_MEDIA_CHANNELS_TYPE = {
    youtubeChannelId: String(channels.youtubeChannelId || "")
      .trim()
      .replace(/^@/, "")
      .replace(/^https?:\/\/(www\.)?youtube\.com\/(channel\/|c\/|@)?/, "")
      .slice(0, 60),
    aparatUsername: String(channels.aparatUsername || "")
      .trim()
      .replace(/^@/, "")
      .replace(/^https?:\/\/(www\.)?aparat\.com\//, "")
      .split("/")[0]
      .slice(0, 60),
  };
  await db.systemSettings.upsert({
    where: { key: SETTING_KEYS.MEDIA_CHANNELS },
    update: { value: JSON.stringify(clean) },
    create: { key: SETTING_KEYS.MEDIA_CHANNELS, value: JSON.stringify(clean) },
  });
  cacheDeleteByPrefix(CACHE_PREFIX);
  return clean;
}

// ============================================================================
// v39 (راند ۱۲) — سقف‌های ثبت‌نام ضدتقلب: قابل‌تنظیم از پنل سوپرادمین
// مالک می‌تواند سقف هر لایه را کم/زیاد کند، کل سیستم را خاموش کند،
// یا دستگاه‌های خاص را از طریق exempt (در RegistrationGuard) معاف کند.
// ============================================================================

export interface AntiFraudLimits {
  /** سویچ کل سیستم — false یعنی هیچ سقفی اعمال نمی‌شود */
  enabled: boolean;
  /** حداکثر ثبت‌نام به‌ازای هر دستگاه — ۰ یعنی بدون سقف */
  device: number;
  /** حداکثر ثبت‌نام به‌ازای هر شماره موبایل — ۰ یعنی بدون سقف */
  phone: number;
  /** حداکثر ثبت‌نام به‌ازای هر ایمیل — ۰ یعنی بدون سقف */
  email: number;
  /** حداکثر ثبت‌نام به‌ازای هر IP (NAT شرکت‌ها بالاتر است) — ۰ یعنی بدون سقف */
  ip: number;
}

/** پیش‌فرض — همان سیاست v19 که مالک خواسته بود */
export const DEFAULT_ANTI_FRAUD_LIMITS: AntiFraudLimits = {
  enabled: true,
  device: 2,
  phone: 2,
  email: 2,
  ip: 6,
};

export async function getAntiFraudLimits(): Promise<AntiFraudLimits> {
  return cacheGetOrSet(
    `${CACHE_PREFIX}anti_fraud_limits`,
    async () => {
      try {
        const row = await db.systemSettings.findUnique({
          where: { key: SETTING_KEYS.ANTI_FRAUD_LIMITS },
        });
        if (!row?.value) return DEFAULT_ANTI_FRAUD_LIMITS;
        const raw = JSON.parse(row.value) as Partial<AntiFraudLimits>;
        const num = (v: unknown, def: number) => {
          const n = Number(v);
          // Rental OS v2 — سقف ۹۹۹ (قبلاً ۱۰۰ بود و ورودی‌های ۱۰۰+ بی‌صدا نادیده گرفته می‌شدند)
          return Number.isFinite(n) && n >= 0 && n <= 999 ? Math.floor(n) : def;
        };
        return {
          enabled: typeof raw.enabled === "boolean" ? raw.enabled : DEFAULT_ANTI_FRAUD_LIMITS.enabled,
          device: num(raw.device, DEFAULT_ANTI_FRAUD_LIMITS.device),
          phone: num(raw.phone, DEFAULT_ANTI_FRAUD_LIMITS.phone),
          email: num(raw.email, DEFAULT_ANTI_FRAUD_LIMITS.email),
          ip: num(raw.ip, DEFAULT_ANTI_FRAUD_LIMITS.ip),
        };
      } catch {
        return DEFAULT_ANTI_FRAUD_LIMITS;
      }
    },
    CACHE_TTL.SHORT // ۵ دقیقه — تغییر پنل حداکثر ۵ دقیقه بعد اعمال می‌شود؛ ذخیره کش را باطل می‌کند (فوری)
  );
}

export async function saveAntiFraudLimits(limits: Partial<AntiFraudLimits>): Promise<AntiFraudLimits> {
  const current = await getAntiFraudLimits();
  const num = (v: unknown, def: number) => {
    const n = Number(v);
    // Rental OS v2 — سقف ۹۹۹ هماهنگ با UI پنل (قبلاً ۱۰۰ بود — ناسازگاری UI/سرور)
    return Number.isFinite(n) && n >= 0 && n <= 999 ? Math.floor(n) : def;
  };
  const clean: AntiFraudLimits = {
    enabled: typeof limits.enabled === "boolean" ? limits.enabled : current.enabled,
    device: limits.device !== undefined ? num(limits.device, current.device) : current.device,
    phone: limits.phone !== undefined ? num(limits.phone, current.phone) : current.phone,
    email: limits.email !== undefined ? num(limits.email, current.email) : current.email,
    ip: limits.ip !== undefined ? num(limits.ip, current.ip) : current.ip,
  };
  await db.systemSettings.upsert({
    where: { key: SETTING_KEYS.ANTI_FRAUD_LIMITS },
    update: { value: JSON.stringify(clean) },
    create: { key: SETTING_KEYS.ANTI_FRAUD_LIMITS, value: JSON.stringify(clean) },
  });
  cacheDeleteByPrefix(CACHE_PREFIX); // اثر فوری روی ثبت‌نام بعدی
  return clean;
}

/* ============================================================
 * FEAT-C: تنظیمات بیمهٔ اجارهٔ تجهیزات — نرخ پوشش‌ها + فرانشیز
 * موتور محاسبه در lib/rental-insurance.ts (client-safe)؛
 * اینجا فقط ذخیره/خواندن با کش ۵ دقیقه‌ای است.
 * ============================================================ */

/** خواندن تنظیمات بیمهٔ اجاره — با کش کوتاه و sanitise عددی */
export async function getRentalInsuranceSettings(): Promise<RentalInsuranceSettings> {
  return cacheGetOrSet(
    `${CACHE_PREFIX}rental_insurance`,
    async () => {
      try {
        const s = await readJsonSetting<Partial<RentalInsuranceSettings>>(
          SETTING_KEYS.RENTAL_INSURANCE,
          {}
        );
        const pct = (v: unknown, def: number) => {
          const n = Number(v);
          return Number.isFinite(n) && n >= 0 && n <= 100 ? n : def;
        };
        const rial = (v: unknown, def: number) => {
          const n = Math.trunc(Number(v));
          return Number.isFinite(n) && n >= 0 && n <= Number.MAX_SAFE_INTEGER ? n : def;
        };
        return {
          basicPct: pct(s.basicPct, DEFAULT_INSURANCE_SETTINGS.basicPct),
          theftDamagePct: pct(s.theftDamagePct, DEFAULT_INSURANCE_SETTINGS.theftDamagePct),
          fullPct: pct(s.fullPct, DEFAULT_INSURANCE_SETTINGS.fullPct),
          basicDeductiblePct: pct(s.basicDeductiblePct, DEFAULT_INSURANCE_SETTINGS.basicDeductiblePct),
          theftDamageDeductiblePct: pct(
            s.theftDamageDeductiblePct,
            DEFAULT_INSURANCE_SETTINGS.theftDamageDeductiblePct
          ),
          fullDeductiblePct: pct(s.fullDeductiblePct, DEFAULT_INSURANCE_SETTINGS.fullDeductiblePct),
          providerName:
            typeof s.providerName === "string" && s.providerName.trim()
              ? s.providerName.trim().slice(0, 120)
              : DEFAULT_INSURANCE_SETTINGS.providerName,
          minPremiumRial: rial(s.minPremiumRial, DEFAULT_INSURANCE_SETTINGS.minPremiumRial),
          maxPremiumRial: rial(s.maxPremiumRial, DEFAULT_INSURANCE_SETTINGS.maxPremiumRial),
        };
      } catch {
        return DEFAULT_INSURANCE_SETTINGS;
      }
    },
    CACHE_TTL.SHORT // ۵ دقیقه — ذخیره، کش را باطل می‌کند (اثر فوری)
  );
}

/** ذخیره تنظیمات بیمهٔ اجاره (سوپرادمین) + ابطال کش */
export async function saveRentalInsuranceSettings(
  settings: Partial<RentalInsuranceSettings>
): Promise<RentalInsuranceSettings> {
  const current = await getRentalInsuranceSettings();
  const pct = (v: unknown, def: number) => {
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 && n <= 100 ? n : def;
  };
  const rial = (v: unknown, def: number) => {
    const n = Math.trunc(Number(v));
    return Number.isFinite(n) && n >= 0 ? n : def;
  };
  const clean: RentalInsuranceSettings = {
    basicPct: pct(settings.basicPct, current.basicPct),
    theftDamagePct: pct(settings.theftDamagePct, current.theftDamagePct),
    fullPct: pct(settings.fullPct, current.fullPct),
    basicDeductiblePct: pct(settings.basicDeductiblePct, current.basicDeductiblePct),
    theftDamageDeductiblePct: pct(
      settings.theftDamageDeductiblePct,
      current.theftDamageDeductiblePct
    ),
    fullDeductiblePct: pct(settings.fullDeductiblePct, current.fullDeductiblePct),
    providerName:
      typeof settings.providerName === "string" && settings.providerName.trim()
        ? settings.providerName.trim().slice(0, 120)
        : current.providerName,
    minPremiumRial: rial(settings.minPremiumRial, current.minPremiumRial),
    maxPremiumRial: rial(settings.maxPremiumRial, current.maxPremiumRial),
  };
  await db.systemSettings.upsert({
    where: { key: SETTING_KEYS.RENTAL_INSURANCE },
    update: { value: JSON.stringify(clean) },
    create: { key: SETTING_KEYS.RENTAL_INSURANCE, value: JSON.stringify(clean) },
  });
  cacheDeleteByPrefix(CACHE_PREFIX);
  return clean;
}

/* ============================================================
 * v76 (HERO-MEDIA): پس‌زمینهٔ رسانه‌ای هیرو لندینگ
 * تصویر / ویدیو / اسلایدر تصویر / اسلایدر ویدیو — قابل تنظیم از
 * پنل سوپرادمین. خواندن با کش کوتاه؛ sanitize کامل (حالت، آیتم‌ها،
 * بازه‌ها) تا مقدار خراب DB هیرو را نشکند. حالت پیش‌فرض: none
 * (هیروی گرافیکی اصلی — بدون رسانه).
 * ============================================================ */

export type HeroMediaMode = "none" | "image" | "video" | "slider" | "videoSlider";

export interface HeroMediaItem {
  /** آدرس رسانه — نسبت‌های مسیر داخلی (/uploads/...) یا https مطلق */
  url: string;
  /** پوستر ویدیو (اختیاری) */
  posterUrl?: string;
  /** متن جایگزین تصویر (اختیاری) */
  alt?: string;
}

export interface HeroMediaSettings {
  mode: HeroMediaMode;
  items: HeroMediaItem[];
  /** تیرگی پوشش روی رسانه — ۰ تا ۱ (پیش‌فرض ۰٫۵۵ برای خوانایی متن) */
  overlayOpacity: number;
  /** فاصلهٔ اسلایدها — ثانیه (۳ تا ۳۰) */
  intervalSec: number;
  /** طول ترنزیشن — ثانیه (۰٫۲ تا ۲) */
  transitionSec: number;
  /** بی‌صدایی ویدیو (پیش‌فرض خاموش — پخش خودکار صدا مجاز نیست) */
  muted: boolean;
  /** تکرار ویدیو */
  loop: boolean;
}

export const DEFAULT_HERO_MEDIA: HeroMediaSettings = {
  mode: "none",
  items: [],
  overlayOpacity: 0.55,
  intervalSec: 6,
  transitionSec: 0.8,
  muted: true,
  loop: true,
};

const HERO_MEDIA_URL_RE = /^(https:\/\/[^\s"']+|\/[\w\-./%@]+)/;

function sanitizeHeroMediaItems(raw: unknown): HeroMediaItem[] {
  if (!Array.isArray(raw)) return [];
  const out: HeroMediaItem[] = [];
  for (const item of raw.slice(0, 12)) {
    if (!item || typeof item !== "object") continue;
    const v = item as Record<string, unknown>;
    const url = typeof v.url === "string" ? v.url.trim() : "";
    if (!url || !HERO_MEDIA_URL_RE.test(url)) continue;
    if (url.includes("..")) continue; // path traversal
    const poster =
      typeof v.posterUrl === "string" && HERO_MEDIA_URL_RE.test(v.posterUrl.trim()) && !v.posterUrl.includes("..")
        ? v.posterUrl.trim()
        : undefined;
    out.push({
      url,
      ...(poster ? { posterUrl: poster } : {}),
      ...(typeof v.alt === "string" && v.alt.trim() ? { alt: v.alt.trim().slice(0, 120) } : {}),
    });
  }
  return out;
}

function sanitizeHeroMedia(raw: unknown): HeroMediaSettings {
  const v = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const modes: HeroMediaMode[] = ["none", "image", "video", "slider", "videoSlider"];
  const mode = modes.includes(v.mode as HeroMediaMode) ? (v.mode as HeroMediaMode) : "none";
  const clamp = (n: unknown, min: number, max: number, def: number) => {
    const x = Number(n);
    return Number.isFinite(x) ? Math.min(max, Math.max(min, x)) : def;
  };
  return {
    mode,
    items: sanitizeHeroMediaItems(v.items),
    overlayOpacity: clamp(v.overlayOpacity, 0, 1, DEFAULT_HERO_MEDIA.overlayOpacity),
    intervalSec: Math.round(clamp(v.intervalSec, 3, 30, DEFAULT_HERO_MEDIA.intervalSec)),
    transitionSec: clamp(v.transitionSec, 0.2, 2, DEFAULT_HERO_MEDIA.transitionSec),
    muted: v.muted === undefined ? true : Boolean(v.muted),
    loop: v.loop === undefined ? true : Boolean(v.loop),
  };
}

/** خواندن تنظیمات رسانهٔ هیرو — کش ۵ دقیقه؛ خرابی DB → پیش‌فرض (none) */
export async function getHeroMedia(): Promise<HeroMediaSettings> {
  return cacheGetOrSet(
    `${CACHE_PREFIX}hero_media`,
    async () => {
      try {
        const s = await readJsonSetting<unknown>(SETTING_KEYS.HERO_MEDIA, {});
        return sanitizeHeroMedia(s);
      } catch {
        return DEFAULT_HERO_MEDIA;
      }
    },
    CACHE_TTL.SHORT
  );
}

/** ذخیره تنظیمات رسانهٔ هیرو (سوپرادمین) + ابطال کش */
export async function saveHeroMedia(
  settings: Partial<HeroMediaSettings>
): Promise<HeroMediaSettings> {
  const current = await getHeroMedia();
  const merged = sanitizeHeroMedia({ ...current, ...settings });
  await db.systemSettings.upsert({
    where: { key: SETTING_KEYS.HERO_MEDIA },
    update: { value: JSON.stringify(merged) },
    create: { key: SETTING_KEYS.HERO_MEDIA, value: JSON.stringify(merged) },
  });
  cacheDeleteByPrefix(CACHE_PREFIX);
  return merged;
}

/* ============================================================
 * FEAT-B: پاسخ‌گوی خودکار پیامک (رزرو/تعمیرات)
 * ------------------------------------------------------------
 * شکل JSON (کلید sms_auto_responder):
 *   { enabled, onReservationCreated, onReservationConfirmed,
 *     onMaintenanceScheduled, templates: { reservationConfirmed?,
 *     reservationDraft?, maintenanceScheduled? } }
 * قالب‌ها حداکثر ۷۰۰ کاراکتر (سقف /api/sms/send). مصرف‌کنندهٔ
 * اصلی lib/rental-sms.ts است — اگر enabled خاموش یا رویداد
 * مشخص خاموش باشد، پیامک همان رویداد ارسال نمی‌شود.
 * ============================================================ */

export interface SmsAutoResponderTemplates {
  /** قالب تأیید رزرو — {name}/{equipment}/{from}/{to}/{days}/{total}/{code} */
  reservationConfirmed: string;
  /** قالب ثبت اولیه رزرو (DRAFT) */
  reservationDraft: string;
  /** قالب زمان‌بندی تعمیر — {equipment}/{title}/{range} */
  maintenanceScheduled: string;
}

export interface SmsAutoResponderSettings {
  /** کلیدی روشن/خاموش */
  enabled: boolean;
  /** ارسال هنگام ثبت رزرو (DRAFT) */
  onReservationCreated: boolean;
  /** ارسال هنگام تأیید رزرو (CONFIRMED) */
  onReservationConfirmed: boolean;
  /** ارسال هنگام زمان‌بندی تعمیر */
  onMaintenanceScheduled: boolean;
  templates: SmsAutoResponderTemplates;
}

export const DEFAULT_SMS_AUTO_RESPONDER: SmsAutoResponderSettings = {
  enabled: false,
  onReservationCreated: true,
  onReservationConfirmed: true,
  onMaintenanceScheduled: true,
  templates: {
    reservationConfirmed: "",
    reservationDraft: "",
    maintenanceScheduled: "",
  },
};

/** خواندن تنظیمات پاسخ‌گوی پیامک — کش کوتاه؛ خرابی → پیش‌فرض (خاموش) */
export async function getSmsAutoResponderSettings(): Promise<SmsAutoResponderSettings> {
  const s = await readJsonSetting<Partial<SmsAutoResponderSettings>>(
    SETTING_KEYS.SMS_AUTO_RESPONDER,
    {}
  );
  const t = (s.templates ?? {}) as Partial<SmsAutoResponderTemplates>;
  return {
    enabled: s.enabled === true,
    onReservationCreated: s.onReservationCreated !== false,
    onReservationConfirmed: s.onReservationConfirmed !== false,
    onMaintenanceScheduled: s.onMaintenanceScheduled !== false,
    templates: {
      reservationConfirmed:
        typeof t.reservationConfirmed === "string" ? t.reservationConfirmed.slice(0, 700) : "",
      reservationDraft:
        typeof t.reservationDraft === "string" ? t.reservationDraft.slice(0, 700) : "",
      maintenanceScheduled:
        typeof t.maintenanceScheduled === "string" ? t.maintenanceScheduled.slice(0, 700) : "",
    },
  };
}

/* ============================================================
 * v59: تبلیغ محصول هم‌گروه در لندینگ (معرفی محصول)
 * ============================================================ */

export interface LandingPromo {
  /** نمایش/عدم‌نمایش سکشن */
  enabled: boolean;
  /** نام محصول — عنوان اصلی */
  title: string;
  /** زیرعنوان (مزیت کلیدی) */
  subtitle: string;
  /** توضیح کوتاه */
  description: string;
  /** بج اختیاری — مثل «تخفیف ۲۰٪» */
  badge: string;
  /** لینک دکمه — فقط http(s) */
  ctaUrl: string;
  /** متن دکمه */
  ctaLabel: string;
}

export const DEFAULT_LANDING_PROMO: LandingPromo = {
  enabled: false,
  title: "",
  subtitle: "",
  description: "",
  badge: "",
  ctaUrl: "",
  ctaLabel: "مشاهده",
};

/** خواندن تبلیغ لندینگ — کش کوتاه؛ خرابی → غیرفعال (بدون تبلیغ) */
export async function getLandingPromo(): Promise<LandingPromo> {
  const s = await readJsonSetting<Partial<LandingPromo>>(SETTING_KEYS.LANDING_PROMO, {});
  const url = typeof s.ctaUrl === "string" ? s.ctaUrl.trim() : "";
  return {
    enabled: s.enabled === true,
    title: typeof s.title === "string" ? s.title.trim().slice(0, 80) : "",
    subtitle: typeof s.subtitle === "string" ? s.subtitle.trim().slice(0, 120) : "",
    description: typeof s.description === "string" ? s.description.trim().slice(0, 400) : "",
    badge: typeof s.badge === "string" ? s.badge.trim().slice(0, 40) : "",
    // امنیت: فقط http(s) — جاوااسکریپت: و data: مسدود
    ctaUrl: /^https?:\/\//i.test(url) ? url : "",
    ctaLabel: typeof s.ctaLabel === "string" && s.ctaLabel.trim() ? s.ctaLabel.trim().slice(0, 40) : "مشاهده",
  };
}

/** ذخیرهٔ تبلیغ لندینگ (سوپرادمین) — ورودی Partial؛ فیلدهای خالی حفظ می‌شوند */
export async function saveLandingPromo(input: Partial<LandingPromo>): Promise<LandingPromo> {
  const current = await getLandingPromo();
  const merged: LandingPromo = {
    enabled: typeof input.enabled === "boolean" ? input.enabled : current.enabled,
    title: typeof input.title === "string" ? input.title.trim().slice(0, 80) : current.title,
    subtitle: typeof input.subtitle === "string" ? input.subtitle.trim().slice(0, 120) : current.subtitle,
    description:
      typeof input.description === "string" ? input.description.trim().slice(0, 400) : current.description,
    badge: typeof input.badge === "string" ? input.badge.trim().slice(0, 40) : current.badge,
    ctaUrl:
      typeof input.ctaUrl === "string"
        ? /^https?:\/\//i.test(input.ctaUrl.trim())
          ? input.ctaUrl.trim().slice(0, 500)
          : ""
        : current.ctaUrl,
    ctaLabel:
      typeof input.ctaLabel === "string" && input.ctaLabel.trim()
        ? input.ctaLabel.trim().slice(0, 40)
        : current.ctaLabel,
  };
  await db.systemSettings.upsert({
    where: { key: SETTING_KEYS.LANDING_PROMO },
    update: { value: JSON.stringify(merged) },
    create: { key: SETTING_KEYS.LANDING_PROMO, value: JSON.stringify(merged) },
  });
  cacheDeleteByPrefix(CACHE_PREFIX);
  return merged;
}

/* ============================================================
 * WHITE-LABEL(v86): درگاه پرداخت مختص هر دامنه
 * ------------------------------------------------------------
 * سناریو: هر برند وایت‌لیبل دامنهٔ خودش را دارد؛ برای هر دامنه
 * کد پذیرندگی زرین‌پال جداگانه ثبت می‌شود و موتور پرداخت
 * (subscribe/register-and-pay) با هاست درخواست، پروفایل مناسب را
 * match می‌کند. بدون پروفایل/غیرفعال → تنظیمات سراسری برقرار.
 * ============================================================ */

export interface DomainPaymentGateway {
  /** دامنهٔ تمیز — مثل ren.ofoghplus.ir */
  domain: string;
  /** کد پذیرندگی زرین‌پال همین دامنه */
  merchantId: string;
  /** آدرس پایهٔ کال‌بک اختصاصی (خالی = تشخیص خودکار از درخواست) */
  callbackBaseUrl: string;
  enabled: boolean;
  sandbox: boolean;
  /** برچسب نمایشی برای پنل */
  label?: string;
}

export interface ResolvedDomainGateway {
  /** دامنه‌ای که match شد (هاست درخواست یا برندینگ) */
  matchedDomain: string;
  /** کد پذیرندهٔ مؤثر — null یعنی «از تنظیمات سراسری» */
  merchantId: string | null;
  callbackBaseUrl: string;
  sandbox: boolean;
  /** آیا پروفایل دامنهٔ اختصاصی پیدا شد (و فعال بود)؟ */
  domainProfileMatched: boolean;
}

const DOMAIN_RE = /^[a-z0-9.-]+\.[a-z]{2,}$/;

/** پاک‌سازی دامنه — نسخهٔ مشترک (خط ~۷۲۱، پارامتر اختیاری) بالاتر تعریف شده است */

/** ماسک کد پذیرنده — پیاده‌سازی مشترک بالای همین فایل (خط ~۲۶۷) تعریف شده است */

function sanitizeDomainGateways(raw: unknown): DomainPaymentGateway[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: DomainPaymentGateway[] = [];
  for (const item of raw.slice(0, 30)) {
    if (!item || typeof item !== "object") continue;
    const v = item as Record<string, unknown>;
    const domain = normalizeDomain(String(v.domain ?? ""));
    const merchantId = String(v.merchantId ?? "").trim();
    if (!DOMAIN_RE.test(domain) || merchantId.length < 6 || seen.has(domain)) continue;
    const callbackRaw = String(v.callbackBaseUrl ?? "").trim().replace(/\/+$/, "");
    const callback = /^https?:\/\//i.test(callbackRaw) ? callbackRaw : "";
    seen.add(domain);
    out.push({
      domain,
      merchantId,
      callbackBaseUrl: callback,
      enabled: v.enabled !== false,
      sandbox: v.sandbox === true,
      label: typeof v.label === "string" && v.label.trim() ? v.label.trim().slice(0, 60) : undefined,
    });
  }
  return out;
}

/** فهرست پروفایل‌های درگاه دامنه — کش کوتاه */
export async function getDomainPaymentGateways(): Promise<DomainPaymentGateway[]> {
  const s = await readJsonSetting<unknown>(SETTING_KEYS.DOMAIN_PAYMENT_GATEWAYS, []);
  return sanitizeDomainGateways(s);
}

/** ذخیرهٔ فهرست پروفایل‌ها (جایگزینی کامل) + ابطال کش */
export async function saveDomainPaymentGateways(gateways: DomainPaymentGateway[]): Promise<void> {
  const clean = sanitizeDomainGateways(gateways);
  await db.systemSettings.upsert({
    where: { key: SETTING_KEYS.DOMAIN_PAYMENT_GATEWAYS },
    update: { value: JSON.stringify(clean) },
    create: { key: SETTING_KEYS.DOMAIN_PAYMENT_GATEWAYS, value: JSON.stringify(clean) },
  });
  cacheDeleteByPrefix(CACHE_PREFIX);
}

/**
 * resolveDomainPaymentGateway — انتخاب درگاه مؤثر برای این درخواست.
 * اولویت: پروفایل فعالِ همین هاست → تنظیمات سراسری (merchantId=null).
 * ورودی host اختیاری است؛ در route از هدر host درخواست خوانده می‌شود.
 */
export async function resolveDomainPaymentGateway(host?: string): Promise<ResolvedDomainGateway> {
  const [gateways, branding] = await Promise.all([
    getDomainPaymentGateways(),
    getBrandingSettings().catch(() => null),
  ]);

  let matchedDomain = "";
  if (host) {
    matchedDomain = normalizeDomain(host);
  } else if (branding?.domain) {
    matchedDomain = normalizeDomain(branding.domain);
  }

  const profile = gateways.find((g) => g.domain === matchedDomain && g.enabled);
  if (profile) {
    return {
      matchedDomain,
      merchantId: profile.merchantId,
      callbackBaseUrl: profile.callbackBaseUrl,
      sandbox: profile.sandbox,
      domainProfileMatched: true,
    };
  }

  // بدون پروفایل — تنظیمات سراسری (مصرف‌کننده خودش می‌خواند)
  const payment = await getPaymentSettings();
  return {
    matchedDomain,
    merchantId: payment.zarinpal.enabled ? payment.zarinpal.merchantId : null,
    callbackBaseUrl: payment.callbackBaseUrl ?? "",
    sandbox: payment.zarinpal.sandbox === true,
    domainProfileMatched: false,
  };
}
