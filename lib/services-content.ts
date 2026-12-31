/* ============================================================
 * lib/services-content.ts — محتوای مرکزی صفحات خدمات (fa + en)
 * ============================================================
 * منبع واحد چهار سرویس رشد رنتال برای کسب‌وکارهای اجاره:
 *  • SERVICES — نام/معرفی/مزایا/فرایند هر سرویس (دوزبانه)
 *  • SERVICE_BLOG_GUIDES — راهنماهای مرتبط بلاگ (لینک به مقالهٔ
 *    واقعیِ منتشرشده؛ هر slug باید در BlogPost موجود باشد)
 *  • DIASPORA_* — کشورها/شهرهای هدف دیاسپورا برای بخش اختصاصی
 * مصرف‌کننده: components/services/page-chrome.tsx و صفحات
 * /services و /en/services.
 * ============================================================ */

export type ServiceSlug = "web-design" | "seo" | "google-ads" | "lead-generation";

export interface ServiceInfo {
  /** نام فارسی */
  faName: string;
  /** نام انگلیسی */
  enName: string;
  /** معرفی یک‌خطی فارسی */
  faOneLiner: string;
  /** معرفی یک‌خطی انگلیسی */
  enOneLiner: string;
  /** مزایا — فارسی */
  faBenefits: string[];
  /** مزایا — انگلیسی */
  enBenefits: string[];
  /** گام‌های همکاری — فارسی */
  faProcess: string[];
  /** گام‌های همکاری — انگلیسی */
  enProcess: string[];
  /** بازهٔ قیمت نمایشی (تومان) */
  priceFromFa: string;
  priceNoteFa: string;
}

export const SERVICES: Record<ServiceSlug, ServiceInfo> = {
  "web-design": {
    faName: "طراحی وب‌سایت شرکت اجاره",
    enName: "Rental business website design",
    faOneLiner: "سایت سریع و فارسی با تقویم رزرو، گالری تجهیزات و درخواست آنلاین — ساختافزونه، نه قالب آماده.",
    enOneLiner: "A fast Persian-first website with a booking calendar, equipment gallery and online requests — built for rental businesses.",
    faBenefits: [
      "تقویم رزرو متصل به موجودی تجهیزات — بدون دوبل‌رزرو",
      "صفحات شهر/صنعت آمادهٔ سئوی محلی (الگوی موفق خود رنتال)",
      "سرعت واقعی موبایل؛ Core Web Vitals سبز روی سرور کم‌رم",
      "فرم درخواست اجاره که مستقیم به CRM/واتس‌اپ شما می‌رسد",
    ],
    enBenefits: [
      "Booking calendar synced with your equipment inventory — no double bookings",
      "City/industry landing pages following رنتال's own local-SEO pattern",
      "Real mobile speed; green Core Web Vitals on modest servers",
      "Rental request forms wired straight into your CRM/WhatsApp",
    ],
    faProcess: ["مشاوره و انتخاب صفحات کلیدی", "طراحی و ساخت (۲ تا ۴ هفته)", "محتوای فارسی و عکس تجهیزات", "استقرار + آموزش به‌روزرسانی"],
    enProcess: ["Discovery & key pages", "Design & build (2–4 weeks)", "Persian copy & equipment photos", "Launch + update training"],
    priceFromFa: "از ۴۵ میلیون تومان (پرداخت مرحله‌ای)",
    priceNoteFa: "هزینهٔ دامنه و هاست سالانه جداگانه محاسبه می‌شود.",
  },
  seo: {
    faName: "سئوی تخصصی اجاره تجهیزات",
    enName: "Rental-industry SEO",
    faOneLiner: "رتبهٔ گوگل برای عبارت‌های «اجاره + تجهیز + شهر» — با همان نقشهٔ راهی که صفحات رنتال را ایندکس کرد.",
    enOneLiner: "Google rankings for 'rental + equipment + city' keywords — the exact playbook that got رنتال's pages indexed.",
    faBenefits: [
      "پژوهش کلیدواژهٔ واقعی بازار اجاره ایران (نه کلمات عمومی)",
      "صفحات شهر×صنعت با دادهٔ ساختاریافته و پرسش‌های متداول",
      "سئوی محلی: پروفایل گوگل بیزینس و نقشه",
      "گزارش ماهانه با رتبه‌ها، کلیک‌ها و کار بعدی",
    ],
    enBenefits: [
      "Real keyword research for Iran's rental market (not generic terms)",
      "City×industry pages with structured data and FAQs",
      "Local SEO: Google Business Profile and maps",
      "Monthly reports with rankings, clicks and next actions",
    ],
    faProcess: ["خرده‌ریز کلیدواژه و رقبا", "بهینهٔ فنی + محتوا", "لینک‌سازی داخلی و خارجی", "گزارش و پالایش ماهانه"],
    enProcess: ["Keyword & competitor audit", "Technical + content fixes", "Internal & external linking", "Monthly reporting"],
    priceFromFa: "از ۱۲ میلیون تومان در ماه",
    priceNoteFa: "قرارداد حداقل ۴ ماهه برای دیدن اثر واقعی سئو.",
  },
  "google-ads": {
    faName: "تبلیغات گوگل برای اجاره",
    enName: "Google Ads for rental companies",
    faOneLiner: "کمپین دقیق «اجاره + تجهیز + شهر» با بودجهٔ کنترل‌شده — کلیکِ آمادهٔ قرارداد، نه بازدیدکنندهٔ سرگردان.",
    enOneLiner: "Precise 'rental + equipment + city' campaigns with controlled budgets — contract-ready clicks, not wanderers.",
    faBenefits: [
      "صفحهٔ فرود اختصاصی برای هر کمپین (نرخ تبدیل به‌جای کلیک توخالی)",
      "ردیابی تماس و فرم — هزینهٔ واقعی هر قرارداد را می‌بینید",
      "جغرافیا و ساعت بهینه برای مخاطب پروژه‌ای",
      "بدون قرارداد بلندمدت اجباری؛ ماهانه تمدید می‌شود",
    ],
    enBenefits: [
      "A dedicated landing page per campaign (conversion over hollow clicks)",
      "Call & form tracking — you see the true cost per contract",
      "Geo and dayparting tuned for project-driven buyers",
      "No forced long-term contract; renewed monthly",
    ],
    faProcess: ["راه‌اندازی حساب و تبدیل‌ها", "ساخت کمپین و آگهی‌ها", "بهینه‌سازی هفتگی", "گزارش شفاف هزینه/نتیجه"],
    enProcess: ["Account & conversion setup", "Campaign & ad build", "Weekly optimization", "Transparent cost/result reports"],
    priceFromFa: "مدیریت از ۸ میلیون تومان در ماه + بودجهٔ تبلیغ",
    priceNoteFa: "بودجهٔ تبلیغ مستقیماً در حساب گوگل شما شارژ می‌شود.",
  },
  "lead-generation": {
    faName: "قیف جذب مشتری اجاره",
    enName: "Rental lead-generation funnel",
    faOneLiner: "از آگهی و محتوا تا مشتریِ امضاشده — قیف چندمرحله‌ای با پاسخ زیر ۱۵ دقیقه به هر درخواست.",
    enOneLiner: "From ads and content to a signed customer — a multi-stage funnel with sub-15-minute response to every request.",
    faBenefits: [
      "پاسخ خودکار و سریع به درخواست‌ها (لید سرد نشود)",
      "پیگیری مرحله‌ای با پیامک/واتس‌اپ تا تصمیم",
      "داشبورد سادهٔ وضعیت هر لید برای تیم فروش",
      "اتصال به نرم‌افزار اجارهٔ رنتال — قرارداد با یک کلیک",
    ],
    enBenefits: [
      "Fast, automated responses so leads never go cold",
      "Staged follow-ups via SMS/WhatsApp until decision",
      "A simple pipeline dashboard for your sales team",
      "Connected to the رنتال rental OS — contract in one click",
    ],
    faProcess: ["نقشهٔ قیف و پیام‌ها", "راه‌اندازی اتوماسیون", "آزمون و بهبود پیوسته", "تحویل داشبورد لید"],
    enProcess: ["Funnel & messaging map", "Automation setup", "Continuous A/B improvement", "Lead dashboard handover"],
    priceFromFa: "از ۱۰ میلیون تومان در ماه",
    priceNoteFa: "ترکیب با سئو/ادز تخفیف پکیجی دارد.",
  },
};

/* ---------- راهنماهای مرتبط بلاگ — همهٔ slugها واقعی و منتشرشده‌اند ---------- */

export interface ServiceBlogGuide {
  href: string;
  faTitle: string;
  enTitle: string;
}

export const SERVICE_BLOG_GUIDES: Record<ServiceSlug, ServiceBlogGuide[]> = {
  "web-design": [
    {
      href: "/blog/integrated-ecosystem-guide",
      faTitle: "اکوسیستم یکپارچه کسب‌وکار: وب‌سایت، نوبت‌دهی و باشگاه مشتریان در یک حساب",
      enTitle: "The integrated business ecosystem: website, booking and loyalty in one account",
    },
    {
      href: "/blog/customer-portal-rental-business",
      faTitle: "پورتال مشتری برای شرکت‌های اجاره؛ خودخدمتی و رضایت بیشتر",
      enTitle: "Customer portal for rental companies; self-service and satisfaction",
    },
  ],
  seo: [
    {
      href: "/blog/rental-marketing-strategies",
      faTitle: "بازاریابی شرکت اجاره تجهیزات؛ ۱۲ کانال جذب مشتری",
      enTitle: "Marketing a rental equipment company; 12 customer channels",
    },
    {
      href: "/blog/customer-credit-check-rental",
      faTitle: "اعتبارسنجی مشتری در اجاره تجهیزات؛ راهنمای عملی",
      enTitle: "Customer credit checks in equipment rental; a practical guide",
    },
  ],
  "google-ads": [
    {
      href: "/blog/rental-marketing-strategies",
      faTitle: "بازاریابی شرکت اجاره تجهیزات؛ ۱۲ کانال جذب مشتری",
      enTitle: "Marketing a rental equipment company; 12 customer channels",
    },
    {
      href: "/blog/customer-lifetime-value-guide",
      faTitle: "ارزش طول عمر مشتری (LTV)؛ محاسبه و سقف هزینهٔ جذب",
      enTitle: "Customer lifetime value (LTV); calculating your acquisition ceiling",
    },
  ],
  "lead-generation": [
    {
      href: "/blog/rental-customer-loyalty-guide",
      faTitle: "وفادارسازی مشتریان شرکت اجاره‌ای؛ فرمول بازگشتِ ۷۰ درصدی",
      enTitle: "Rental customer loyalty; the 70% return formula",
    },
    {
      href: "/blog/crm-accounting-guide",
      faTitle: "CRM حسابداری: باشگاه مشتریان، امتیاز وفاداری و افزایش فروش تکراری",
      enTitle: "Accounting CRM: loyalty clubs, points and repeat sales",
    },
  ],
};

/* ---------- دیاسپورا — بازارهای ایرانی‌تبار خارج از کشور ---------- */

export const DIASPORA_COUNTRIES_FA: string[] = [
  "کانادا",
  "ایالات متحده",
  "انگلستان",
  "آلمان",
  "استرالیا",
  "امارات متحدهٔ عربی",
  "ترکیه",
];

export const DIASPORA_COUNTRIES_EN: string[] = [
  "Canada",
  "United States",
  "United Kingdom",
  "Germany",
  "Australia",
  "UAE",
  "Türkiye",
];

export const DIASPORA_CITIES_FA: string[] = [
  "ونکوور",
  "تورنتو",
  "مونترال",
  "لس‌آنجلس",
  "سن‌خوزه",
  "دبی",
  "استانبول",
  "لندن",
  "سیدنی",
  "کلن",
  "هامبورگ",
];

export const DIASPORA_CITIES_EN: string[] = [
  "Vancouver",
  "Toronto",
  "Montreal",
  "Los Angeles",
  "San Jose",
  "Dubai",
  "Istanbul",
  "London",
  "Sydney",
  "Cologne",
  "Hamburg",
];
