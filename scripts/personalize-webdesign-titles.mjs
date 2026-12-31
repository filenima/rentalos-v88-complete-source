#!/usr/bin/env node
// ============================================================================
// scripts/personalize-webdesign-titles.mjs — BLOG-AUDIT (مکمل)
// ----------------------------------------------------------------------------
// ۳ پست منتشرشدهٔ «طراحی سایت» محتوای اجاره‌ای دارند (سایتِ کسب‌وکار اجاره،
// تقویم رزرو، کاتالوگ ناوگان) اما عنوان/خلاصهٔ عمومی‌اند و در ممیزیِ
// heuristic (عنوان/خلاصه/۵۰۰ کاراکتر اول) «اجاره‌ای» تشخیص داده نمی‌شوند.
// این اسکریپت فقط عنوان/خلاصه/متا را اجاره‌ای می‌کند؛ محتوا دست‌نخورده.
// اجرا:  node scripts/personalize-webdesign-titles.mjs
// ============================================================================
import { createRequire } from "module";

const require = createRequire("/home/z/my-project/");
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient({
  datasources: { db: { url: "file:/home/z/my-project/db/custom.db" } },
});

const UPDATES = [
  {
    slug: "website-design-price-iran-1405",
    title: "قیمت طراحی سایت برای شرکت اجاره تجهیزات؛ راهنمای کامل هزینه‌های ۱۴۰۵",
    excerpt:
      "سایتِ شرکت اجاره چقدر تمام می‌شود؟ جدول قیمت قالب آماده، سایت شرکتی با کاتالوگ ناوگان و پورتال رزرو آنلاین در ۱۴۰۵ + هزینه‌های پنهان از عکاسی تجهیزات تا تقویم رزرو و پشتیبانی.",
    metaTitle: "قیمت طراحی سایت اجاره تجهیزات؛ راهنمای ۱۴۰۵",
    metaDescription:
      "سایتِ شرکت اجاره تجهیزات چقدر تمام می‌شود؟ جدول قیمت قالب آماده، سایت شرکتی با کاتالوگ ناوگان و رزرو آنلاین + هزینه‌های پنهان — راهنمای هزینه ۱۴۰۵.",
    focusKeyword: "قیمت طراحی سایت اجاره تجهیزات",
  },
  {
    slug: "website-maintenance-support",
    title: "پشتیبانی و نگهداری سایت شرکت اجاره تجهیزات؛ چرا سایت بدون پشتیبان نصفه است",
    excerpt:
      "آپتایم ۹۹/۹٪ برای شرکتی که درآمدش از رزرو آنلاین می‌آید یعنی تماس‌های ازدست‌رفته. هزینهٔ نگهداری سایت اجاره‌ای، به‌روزرسانی کاتالوگ تجهیزات و تعرفه‌ها و چک‌لیست پشتیبانِ درست.",
    metaTitle: "پشتیبانی سایت شرکت اجاره تجهیزات؛ راهنمای هزینه",
    metaDescription:
      "سایتِ اجاره‌ای بدون پشتیبان، مشتری و رزرو می‌سوزاند. هزینهٔ نگهداری، به‌روزرسانی کاتالوگ تجهیزات و تعرفه‌ها و چک‌لیست انتخاب پشتیبان درست برای شرکت‌های اجاره.",
    focusKeyword: "پشتیبانی سایت شرکت اجاره",
  },
  {
    slug: "choose-web-design-agency",
    title: "انتخاب آژانس طراحی سایت برای کسب‌وکار اجاره تجهیزات؛ ۱۰ سوال قبل از قرارداد",
    excerpt:
      "آژانسِ درست برای سایتِ اجاره، آژانسی است که فرایند رزرو و کاتالوگ ناوگان را فهمیده باشد. ده سوال کلیدی درباره هزینه، تمدید، SEO و پنل مدیریت تجهیزات — قبل از امضای قرارداد.",
    metaTitle: "انتخاب آژانس طراحی سایت اجاره؛ ۱۰ سوال کلیدی",
    metaDescription:
      "آژانسِ درست برای سایتِ اجاره تجهیزات، فرایند رزرو و کاتالوگ ناوگان را می‌فهمد. ۱۰ سوال کلیدی درباره هزینه، تمدید، سئو و پنل تجهیزات قبل از قرارداد.",
    focusKeyword: "آژانس طراحی سایت اجاره تجهیزات",
  },
];

async function main() {
  for (const u of UPDATES) {
    const post = await prisma.blogPost.findUnique({ where: { slug: u.slug } });
    if (!post) {
      console.log(`⚠ پیدا نشد: ${u.slug}`);
      continue;
    }
    await prisma.blogPost.update({
      where: { slug: u.slug },
      data: {
        title: u.title,
        excerpt: u.excerpt,
        metaTitle: u.metaTitle.slice(0, 60),
        metaDescription: u.metaDescription.slice(0, 155),
        focusKeyword: u.focusKeyword,
        // محتوا و وضعیت و اسلاگ عمداً دست‌نخورده
      },
    });
    console.log(`✓ عنوان اجاره‌ای شد: ${u.slug}`);
  }
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});
