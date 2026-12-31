// ============================================================
// seo/topics/rental.ts — بانک بریف‌های خوشهٔ «اجاره تجهیزات» (Rental OS v2)
// ------------------------------------------------------------
// خوشهٔ اصلی برند Rental OS — سئوورکر خودکار از این بریف‌ها مقالهٔ
// ۳۰۰۰+ کلمه‌ای می‌سازد. بریف‌ها عمداً مکمل ۲۷+۸ مقالهٔ دست‌نویس‌اند
// (زوایای جدید، نه تکرار) و به پیلار rental-equipment-management-guide
// لینک می‌شوند.
// ============================================================

import type { TopicBrief } from "../topic-bank"; // type-only — چرخهٔ ران‌تایم ندارد

export const RENTAL_TOPIC_BANK: TopicBrief[] = [
  {
    slug: "rental-inventory-audit-guide",
    cluster: "rental",
    title: "ممیزی موجودی شرکت اجاره تجهیزات؛ چک‌لیست فصلی کامل",
    focusKeyword: "ممیزی موجودی اجاره تجهیزات",
    category: "TUTORIAL",
    brief:
      "چرا ممیزی ادواری ناوگان اجاره‌ای با انبار فروش فرق دارد (تجهیز اجاره‌شده بیرون است!). شمارش چرخشی، تطبیق با رزروهای فعال، تجهیزات مفقودشده، کاهش اختلاف. چک‌لیست فصلی جدول‌دار.",
    coverImage: "/images/inventory-warehouse.avif",
  },
  {
    slug: "rental-insurance-guide-iran",
    cluster: "rental",
    title: "بیمه تجهیزات اجاره‌ای در ایران؛ چه ریسک‌هایی را پوشش دهیم؟",
    focusKeyword: "بیمه تجهیزات اجاره‌ای",
    category: "INDUSTRY",
    brief:
      "انواع بیمه (بدنه ماشین‌آلات، مسئولیت مدنی، حوادث انبار)، تفکیک مسئولیت مالک/اجاره‌گیرنده، هزینه واقعی‌نمای حق بیمه، چه چیزهایی بیمه نمی‌شوند، پیوند با ودیعه و قرارداد.",
    coverImage: "/images/rental-contract-sign.avif",
  },
  {
    slug: "equipment-transportation-logistics-rental",
    cluster: "rental",
    title: "لجستیک حمل تجهیزات اجاره‌ای؛ هزینه، ایمنی و زمان‌بندی",
    focusKeyword: "حمل تجهیزات اجاره‌ای",
    category: "TUTORIAL",
    brief:
      "هزینه پنهان حمل در سود هر رزرو، ناوگان حمل داخلی vs برون‌سپاری، بسته‌بندی و ایمنی حمل ماشین‌آلات سنگین، برنامه‌ریزی مسیرهای چندتحویلی، جریمه دیرکرد حمل.",
    coverImage: "/images/rental-delivery.avif",
  },
  {
    slug: "rental-damage-dispute-resolution",
    cluster: "rental",
    title: "اختلاف خسارت در اجاره تجهیزات؛ مستندسازی و حل منصفانه",
    focusKeyword: "اختلاف خسارت اجاره تجهیزات",
    category: "TUTORIAL",
    brief:
      "ایست بازرسی تحویل/بازگشت با عکس به‌عنوان مرجع، استهلاک عادی vs خسارت واقعی، جدول عمر مفید و درصد کسری، مذاکره و سازش، کجا حقوقی شود.",
    coverImage: "/images/rental-delivery.avif",
  },
  {
    slug: "corporate-rental-contracts-guide",
    cluster: "rental",
    title: "قرارداد اجاره سازمانی (B2B)؛ چک‌لیست مدیران پروژه",
    focusKeyword: "قرارداد اجاره سازمانی تجهیزات",
    category: "INDUSTRY",
    brief:
      "تفاوت قرارداد B2B: صورت‌وضعیت ماهانه، تمدید خودکار، SLA، نیروی اپراتور، حواله بار، چک تضمین. نمونه بندبه‌بند + جدول ریسک‌ها. برای پیمانکاران و پتروشیمی‌ها.",
    coverImage: "/images/rental-contract-sign.avif",
  },
  {
    slug: "rental-fleet-financing-iran",
    cluster: "rental",
    title: "تأمین مالی ناوگان اجاره‌ای در ایران؛ از leasing تا مشارکت",
    focusKeyword: "تأمین مالی تجهیزات اجاره",
    category: "INDUSTRY",
    brief:
      "راه‌های خرید ناوگان: وام صنعتی، لیزینگ (اجاره به شرط تملیک)، مشارکت با مالک، خرید اقساطی سازنده. مقایسه هزینه کل هر روش + اثر بر قیمت تمام‌شده اجاره.",
    coverImage: "/images/rental-asset-roi.avif",
  },
  {
    slug: "rental-software-excel-migration-guide",
    cluster: "rental",
    title: "مهاجرت از اکسل به نرم‌افزار اجاره تجهیزات؛ نقشه راه بدون وقفه",
    focusKeyword: "مهاجرت اکسل به نرم‌افزار اجاره",
    category: "TUTORIAL",
    brief:
      "پاک‌سازی داده‌های اکسل، نگاشت ستون‌ها به فیلدهای سیستم، وارد کردن مشتریان/تجهیزات/قراردادهای باز، اجرای موازی، آموزش تیم، زمان‌بندی کات‌آور. جدول نگاشت نمونه.",
    coverImage: "/images/rental-qr-scan.avif",
  },
  {
    slug: "photography-studio-rental-management",
    cluster: "rental",
    title: "مدیریت استودیو اجاره تجهیزات عکاسی و فیلم‌برداری",
    focusKeyword: "مدیریت استودیو اجاره دوربین",
    category: "INDUSTRY",
    brief:
      "چالش‌های خاص اپتیک: بیمه بالای لنز، تست سنسور هنگام تحویل، رزرو ساعتی (نه روزانه)، پکیج‌ها، مشتریان VIP تولیدی. چرخه کاری استودیوی ایرانی.",
    coverImage: "/images/rental-camera-gear.avif",
  },
  {
    slug: "generator-maintenance-rental-operators",
    cluster: "rental",
    title: "نگهداری ژنراتورهای اجاره‌ای؛ راهنمای اپراتورها",
    focusKeyword: "نگهداری ژنراتور اجاره‌ای",
    category: "INDUSTRY",
    brief:
      "سرویس بر اساس ساعت کارکرد، فیلتر و روغن، تست بار، باتری، سوخت و رسوب، آماده‌سازی قبل از هر اجاره، چک‌لیست تحویل. جدول برنامه سرویس.",
    coverImage: "/images/rental-generator.avif",
  },
  {
    slug: "event-rental-night-logistics",
    cluster: "rental",
    title: "لجستیک شبانه مجالس؛ تحویل عصر، جمع‌آوری نیمه‌شب",
    focusKeyword: "لجستیک تجهیزات مجالس",
    category: "INDUSTRY",
    brief:
      "چرا صنعت مجالس با بقیه فرق دارد: پنجره‌های تحویل تنگ، برون‌سپاری جمع‌آوری، استاف شبانه، آسیب‌های پارچه و شیشه، شمارش در محل، تسویه ودیعه همان شب.",
    coverImage: "/images/rental-event.avif",
  },
  {
    slug: "rental-business-kpis-dashboard",
    cluster: "rental",
    title: "KPI های شرکت اجاره تجهیزات؛ ۱۲ شاخص که باید رصد کنید",
    focusKeyword: "شاخص KPI اجاره تجهیزات",
    category: "TUTORIAL",
    brief:
      "نرخ استفاده ناوگان، درآمد هر دستگاه، متوسط مدت اجاره، نرخ لغو، دیرکرد، خسارت، NPS مشتری، گردش ودیعه... هر KPI با فرمول + بازه هدف + مثال عددی ایرانی.",
    coverImage: "/images/rental-asset-roi.avif",
  },
  {
    slug: "rental-employee-training-guide",
    cluster: "rental",
    title: "آموزش نیروی شرکت اجاره تجهیزات؛ از اپراتور تا فروشنده",
    focusKeyword: "آموزش پرسنل شرکت اجاره",
    category: "EDUCATION",
    brief:
      "نقش‌ها (انباردار، اپراتور تحویل، فروشنده، تعمیرکار)، مهارت‌های هر نقش، آموزش نرم‌افزار، استاندارد ایست بازرسی، رویboarding هفتگی، سنجش.",
    coverImage: "/images/rental-hero-fleet.avif",
  },
  {
    slug: "construction-rental-vs-buying-tco",
    cluster: "rental",
    title: "پیمانکاران: اجاره یا خرید ماشین‌آلات؟ تحلیل TCO واقعی",
    focusKeyword: "اجاره یا خرید ماشین‌آلات ساختمانی",
    category: "COMPARISON",
    brief:
      "از دید پیمانکار: تحلیل هزینه کل مالکیت (خرید+حمل+اپراتور+استهلاک+خواب) vs اجاره شیفتی. نقطه سربه‌سر بر اساس روزهای استفاده در ماه. جدول تصمیم پروژه‌ای.",
    coverImage: "/images/rental-construction.avif",
  },
  {
    slug: "rental-customer-scoring-model",
    cluster: "rental",
    title: "امتیازدهی مشتریان اجاره؛ از ریسک تا وفاداری",
    focusKeyword: "اعتبارسنجی مشتری اجاره",
    category: "TUTORIAL",
    brief:
      "مدل امتیاز ساده: سوابق پرداخت، دیرکرد، خسارت، وسعت اجاره. امتیاز → ودیعه و نرخ اختصاصی. کاهش ریسک نکول. جدول نمونه امتیازدهی + آستانه‌ها.",
    coverImage: "/images/crm-customers.avif",
  },
  {
    slug: "rental-data-security-backup",
    cluster: "rental",
    title: "امنیت داده‌های شرکت اجاره‌ای؛ بکاپ، دسترسی و حریم مشتری",
    focusKeyword: "امنیت داده شرکت اجاره",
    category: "TUTORIAL",
    brief:
      "داده‌های حساس (مشتریان، قراردادها، دارایی)، سطح دسترسی کاربران، بکاپ روزانه، رمز و 2FA، آنچه در لپ‌تاپ اپراتور نباید باشد، چک‌لیست امنیتی فصلی.",
    coverImage: "/images/rental-maintenance.avif",
  },
  {
    slug: "seasonal-fleet-preparation",
    cluster: "rental",
    title: "آماده‌سازی ناوگان اجاره‌ای برای فصل پیک",
    focusKeyword: "آماده‌سازی ناوگان فصل اجاره",
    category: "TUTORIAL",
    brief:
      "۶ هفته قبل از پیک (عروسی/ساخت/تابستان): تعمیرات همه، خرید ملزومات، قرارداد فصلی با مشتریان ثابت، قیمت‌گذاری پویا، استخدام موقت. تقویم معکوس جدول‌دار.",
    coverImage: "/images/rental-equipment-yard.avif",
  },
  {
    slug: "rental-competitor-analysis-iran",
    cluster: "rental",
    title: "تحلیل رقبا در بازار اجاره تجهیزات ایران؛ چطور برنده شویم؟",
    focusKeyword: "رقابت بازار اجاره تجهیزات",
    category: "COMPARISON",
    brief:
      "شناسایی رقبای محلی، مقایسه نرخ/خدمت/ناوگان، تمایز (سرعت تحویل؟ تخصص صنف؟ قرارداد شفاف؟)، قیمت‌گذاری رقابتی بدون جنگ قیمتی. ماتریس تمایز.",
    coverImage: "/images/rental-hero-fleet.avif",
  },
  {
    slug: "long-term-rental-strategy",
    cluster: "rental",
    title: "اجاره بلندمدت تجهیزات؛ مدل درآمد پایدار برای ناوگان‌ها",
    focusKeyword: "اجاره بلندمدت تجهیزات",
    category: "INDUSTRY",
    brief:
      "چرا اجاره ماهانه سود پایدارتر است، تخفیف نردبانی درست، قرارداد نگهدارنده، تعویض تجهیز حین دوره، مدیریت فرسودگی، وقتی اجاره بلندمدت ضرر می‌کند.",
    coverImage: "/images/rental-asset-roi.avif",
  },
  {
    slug: "rental-referral-program-design",
    cluster: "rental",
    title: "طراحی سیستم معرفی (Referral) برای شرکت‌های اجاره‌ای",
    focusKeyword: "سیستم معرفی مشتری اجاره",
    category: "TUTORIAL",
    brief:
      "چرا صنعت اجاره دهان‌به‌دهان قوی دارد، طراحی پاداش دوطرفه (تخفیف اجاره بعدی)، لحظه درخواست معرفی (بعد از تحویل رضایت‌بخش)، ابزار و پیگیری.",
    coverImage: "/images/crm-customers.avif",
  },
  {
    slug: "rental-tender-participation-guide",
    cluster: "rental",
    title: "شرکت در مناقصات اجاره تجهیزات؛ راهنمای پیمانکاران",
    focusKeyword: "مناقصه اجاره تجهیزات",
    category: "INDUSTRY",
    brief:
      "مناقصات دولتی و پیمانکاری که تجهیزات اجاره‌ای می‌خواهند، مدارک آماده، قیمت‌گذانی مناقصه (حاشیه سود واقعی)، ضمانت‌نامه‌ها، گزارش‌دهی دوره‌ای، ریسک‌های پرداخت.",
    coverImage: "/images/rental-construction.avif",
  },
];
