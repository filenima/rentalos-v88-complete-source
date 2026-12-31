/**
 * rw1a.ts — Task 6-A1a: Rewrite blogs batch 1a
 * Rewrite 3 accounting blog posts into rental-equipment-business posts
 * for Persian SaaS رنتال (Rental, https://ren.ofoghplus.ir).
 *
 * Posts (slug IMMUTABLE, status KEEP-UNCHANGED — recorded before update):
 *   1. kardex-inventory-with-example  → کاردکس تجهیزات اجاره‌ای
 *   2. price-tag-with-vat             → قیمت‌گذاری اجاره با مالیات بر ارزش افزوده
 *   3. inventory-valuation-fifo-average → ارزش‌گذاری ناوگان اجاره
 *
 * Usage:
 *   cd /home/z/my-project && bun scripts-tmp/rw1a.ts --dry   (validate only, NO DB writes)
 *   cd /home/z/my-project && bun scripts-tmp/rw1a.ts         (apply + verify)
 */
import { PrismaClient } from '@prisma/client';
import fs from 'node:fs';
import { post as draft1 } from './posts/post-01-kardex';
import { post as draft2 } from './posts/post-02-price-vat';
import { post as draft3 } from './posts/post-03-valuation';

const DRY = process.argv.includes('--dry');
const prisma = new PrismaClient();

// ---------------- helpers ----------------
function applyPatch(label: string, text: string, oldStr: string, newStr: string): string {
  const count = text.split(oldStr).length - 1;
  if (count !== 1) {
    throw new Error(`patch [${label}] matched ${count} times (expected exactly 1). Nothing written.`);
  }
  return text.replace(oldStr, newStr);
}
const stripHtml = (html: string) => html.replace(/<[^>]*>/g, ' ');
const countWords = (html: string) => stripHtml(html).split(/\s+/).filter(Boolean).length;
const readingTime = (words: number) => Math.max(9, Math.round(words / 220));
const stripZwnj = (s: string) => s.replace(/\u200c/g, '');

// ---------------- POST 1: kardex-inventory-with-example ----------------
// Spec: title «کاردکس تجهیزات اجاره‌ای؛ رهگیری هر دستگاه از خرید تا فروش»
// cover /images/rental-generator.avif — per-unit tracking card, 12-month generator example.
let c1 = draft1.content;
// keep related-slug links within the approved pair (rental-deposit-check-tracking / generator-rental-software)
c1 = applyPatch(
  'p1-related-link-lifecycle→deposit',
  c1,
  `می‌سازند و اگر می‌خواهید پیاده‌سازی کل چرخهٔ عمر تجهیزات را عمیق‌تر ببینید، مقالهٔ <a href="/blog/equipment-lifecycle-management">مدیریت چرخهٔ عمر تجهیزات</a> را از دست ندهید.`,
  `می‌سازند و وقتی پای خسارت و وصول تضمین وسط باشد، <a href="/blog/rental-deposit-check-tracking">رهگیری ودیعه و چک تضمین</a> حلقهٔ تکمیلی همین زنجیره است.`,
);
c1 = applyPatch(
  'p1-faq-excel-link-removed',
  c1,
  `برای مقایسهٔ دقیق‌تر، مطلبی که دربارهٔ <a href="/blog/excel-vs-rental-management">تفاوت مدیریت اجاره در اکسل و سامانهٔ تخصصی</a> نوشته‌ایم، گزینه‌هایتان را روشن‌تر می‌کند.`,
  `قاعدهٔ تجربی ساده این است: روزی که دنبال‌کردن یک قرارداد گم‌شده یا یک خسارت بی‌مستند، بیشتر از هزینهٔ سامانه زمان ببرد، یعنی مهاجرت دیر شده است.`,
);

const post1 = {
  slug: 'kardex-inventory-with-example',
  title: draft1.title, // «کاردکس تجهیزات اجاره‌ای؛ رهگیری هر دستگاه از خرید تا فروش»
  excerpt: draft1.excerpt,
  metaTitle: draft1.metaTitle,
  metaDescription: draft1.metaDescription,
  category: 'مدیریت اجاره',
  coverImage: '/images/rental-generator.avif', // per task spec
  tags: draft1.tags, // 8 items — keeps cluster:education (original had it)
  content: c1,
};

// ---------------- POST 2: price-tag-with-vat ----------------
// Spec title: «قیمت‌گذاری اجاره با مالیات بر ارزش افزوده؛ از نرخ روزانه تا فاکتور رسمی»
// cover /images/invoice-management.avif — rental pricing + VAT ۱۰٪, deposit VAT treatment, 7-day بالابر invoice.
const title2 = applyPatch(
  'p2-title-add-بر',
  draft2.title,
  `با مالیات ارزش افزوده`,
  `با مالیات بر ارزش افزوده`,
);
const metaDesc2 = applyPatch(
  'p2-metadesc-trim',
  draft2.metaDescription,
  `مثال کامل فاکتور ۷ روزهٔ`,
  `مثال فاکتور ۷ روزهٔ`,
);
let c2 = draft2.content;
// drop link to DRAFT post cogs-calculation-store (non-approved related slug)
c2 = applyPatch(
  'p2-cogs-link-removed',
  c2,
  ` با محاسبه. (اگر می‌خواهید این محاسبه را با جزئیات کامل و جدول‌های سناریو ببینید، مقالهٔ <a href="/blog/cogs-calculation-store">هزینهٔ تمام‌شدهٔ روز اجاره</a> را بخوانید.)`,
  ` با محاسبه.`,
);
// swap non-approved slug link → /features
c2 = applyPatch(
  'p2-invoice-link→features',
  c2,
  `را ببینید، مقالهٔ <a href="/blog/official-invoice-what-is">فاکتور رسمی در کسب‌وکار اجاره</a> دقیقاً همین را باز کرده است.`,
  `را یکجا ببینید، <a href="/features">بخش صدور فاکتور رسمی در رنتال</a> دقیقاً همین چرخه را پوشش می‌دهد.`,
);
// drop link to non-approved slug b2b-corporate-accounts-rental
c2 = applyPatch(
  'p2-b2b-link-removed',
  c2,
  ` شماست. دربارهٔ مدیریت همین مطالبات سازمانی، مطلب <a href="/blog/b2b-corporate-accounts-rental">حساب‌های سازمانی در اجارهٔ تجهیزات</a> را هم ببینید.`,
  ` شماست.`,
);
// add substantive paragraph: partial-day / hourly rental pricing (روز ناقص)
c2 = applyPatch(
  'p2-add-partial-day-rates',
  c2,
  `تعجب می‌کنند که چرا سال پرکارشان سود ویژه نداشت.</p>`,
  `تعجب می‌کنند که چرا سال پرکارشان سود ویژه نداشت.</p>
<p>یک موضوع دیگر که در جدول‌های نرخ غالباً فراموش می‌شود، «روز ناقص» است. مشتری دستگاه را ساعت ۱۰ صبح تحویل می‌گیرد و فردا ساعت ۸ صبح برگرداند؛ این چه حسابی است؟ قاعدهٔ رایج بازار این است که هر ۲۴ ساعت از لحظهٔ تحویل، یک روز کامل شمرده شود؛ روز ناقصِ کمتر از چهار ساعت معمولاً نصف نرخ و بیش از آن، نرخ کامل می‌گیرد. برای اجاره‌های چندساعته — بالابر برای یک شیفت عکاسی معماری یا ژنراتور برای یک مراسم شبانه — نرخ ساعتی مستقلی تعریف کنید که معمولاً بین یک‌پنجم تا یک‌چهارم نرخ روزانه است؛ مشتریِ ساعتی انتظار نرخ خطی ندارد و شما هم روزِ پرتقاضا را با قیمت نصف قفل نمی‌کنید. این نرخ‌ها را از قبل در تعرفهٔ رسمی بنویسید تا سر تحویل، مذاکرهٔ دوباره نکنید.</p>`,
);

const post2 = {
  slug: 'price-tag-with-vat',
  title: title2,
  excerpt: draft2.excerpt,
  metaTitle: draft2.metaTitle,
  metaDescription: metaDesc2,
  category: 'مالی و مالیات',
  coverImage: '/images/invoice-management.avif', // per task spec
  tags: draft2.tags, // 8 items — keeps cluster:education (original had it)
  content: c2,
};

// ---------------- POST 3: inventory-valuation-fifo-average ----------------
// Spec title: «ارزش‌گذاری ناوگان اجاره؛ استهلاک، تعمیر اساسی و اثر بر نرخ اجاره»
// cover /images/rental-equipment-yard.avif — fleet valuation, depreciation, book value → rate decisions.
let c3 = draft3.content;
c3 = applyPatch(
  'p3-roi-link-removed',
  c3,
  `برای محاسبهٔ درست ارزش اقتصادی، مطلب <a href="/blog/equipment-roi-capital-efficiency">بازدهی سرمایه و کارایی ناوگان</a> را پیشنهاد می‌کنیم؛ در این مقاله`,
  `ارزش اقتصادی را فقط می‌توان با کاردکس درآمد و هزینهٔ هر دستگاه محاسبه کرد — هر تصمیم خرید، نگه‌داری و فروش در نهایت باید با همین عدد سنجیده شود؛ در این مقاله`,
);
c3 = applyPatch(
  'p3-kardex-link→generator-sw',
  c3,
  `متکی است؛ همان چیزی که در <a href="/blog/kardex-inventory-with-example">کاردکس تجهیزات اجاره‌ای</a> درباره‌اش گفتیم.`,
  `متکی است؛ سامانه‌هایی مثل <a href="/blog/generator-rental-software">نرم‌افزار اجارهٔ ژنراتور</a> همین قرائت را خودکار می‌کنند: ساعت کارکرد در هر تحویل ثبت و روی حساب هر دستگاه تحلیل می‌شود.`,
);
// add worked hourly-depreciation example (ژنراتور) to strengthen numeric depth
c3 = applyPatch(
  'p3-add-generator-hourly-example',
  c3,
  `شما آزادید از روش واقع‌بینانه‌تر استفاده کنید.</p>`,
  `شما آزادید از روش واقع‌بینانه‌تر استفاده کنید.</p>
<p>این تفاوت دو روش را با یک قرارداد واقعی هم ببینیم. ژنراتور ۲۵۰ کاوای ناوگان با بهای تمام‌شدهٔ ۸٬۶۰۰٬۰۰۰٬۰۰۰ تومان، ارزش اسقاط ۱۰ درصد و عمر مفید ۲۰٬۰۰۰ ساعت، نرخ استهلاک ساعات کارکردی ۳۸۷٬۰۰۰ تومان به ازای هر ساعت دارد (۷٬۷۴۰٬۰۰۰٬۰۰۰ ÷ ۲۰٬۰۰۰). در یک قرارداد یک‌ماههٔ پروژه‌ای که دستگاه ۳۰۰ ساعت کار می‌کند، فرسایش واقعی همان دوره ۱۱۶٬۱۰۰٬۰۰۰ تومان است؛ اما در قرارداد نمایشگاهیِ هم‌مدت که فقط ۶۰ ساعت روشن می‌ماند، فرسایش ۲۳٬۲۲۰٬۰۰۰ تومان است. اگر نرخ اجارهٔ هر دو قرارداد یکی باشد، در حساب واقعی شرکت، قرارداد نمایشگاهی حدود ۹۳ میلیون تومان بیشتر از قرارداد پروژه‌ای سود ساخته است — تفاوتی که در استهلاک خط مستقیمِ دفتری هرگز دیده نمی‌شود. همین‌جاست که انتخاب روش استهلاک از یک بحث حسابداری به یک تصمیم درآمدی تبدیل می‌شود.</p>`,
);
c3 = applyPatch(
  'p3-depreciation-link-removed',
  c3,
  `در حالی که دستگاه بعد از تعمیر اساسی، شش سال دیگر درآمد می‌سازد. برای ابعاد بزرگ‌تر این تصمیم — چه زمانی تعمیر می‌ارزد و چه زمانی تعویض — مقالهٔ <a href="/blog/equipment-depreciation-rental">استهلاک تجهیزات اجاره‌ای</a> را بخوانید.`,
  `در حالی که دستگاه بعد از تعمیر اساسی، شش سال دیگر درآمد می‌سازد.`,
);
c3 = applyPatch(
  'p3-smart-inventory-link-removed',
  c3,
  `میانگین موزون معمولاً انتخاب عاقلانه‌تری است. اگر موضوع ارزش‌گذاری موجودی برایتان جدی است، بحث کامل‌تر انتخاب روش را در مقالهٔ <a href="/blog/smart-inventory-management-guide">مدیریت هوشمند موجودی</a> دنبال کنید.`,
  `میانگین موزون معمولاً انتخاب عاقلانه‌تری است.`,
);
c3 = applyPatch(
  'p3-excel-migration-link-removed',
  c3,
  `از ناوگان کوچک تا چندشعبه‌ای پوشش داده شود. برای کسانی که هنوز با اکسل کار می‌کنند و می‌خواهند مهاجرت را درست انجام دهند، مطلب <a href="/blog/excel-to-rental-software-migration">مهاجرت از اکسل به سامانهٔ اجاره</a> نقشهٔ راه بی‌دردسر است.`,
  `از ناوگان کوچک تا چندشعبه‌ای پوشش داده شود.`,
);
c3 = applyPatch(
  'p3-faq-residual-link-rephrased',
  c3,
  `اگر ارزش اقتصادیِ نگه‌داشتن (درآمد آینده منهای هزینه‌ها) از قیمت بازار فروش کمتر شده، زمان فروش است. این تصمیم را در مقالهٔ <a href="/blog/equipment-residual-value-optimization">بهینه‌سازی ارزش باقیماندهٔ تجهیزات</a> با مثال عددی باز کرده‌ایم.`,
  `اگر ارزش اقتصادیِ نگه‌داشتن (درآمد آینده منهای هزینه‌ها) از قیمت بازار فروش کمتر شده، زمان فروش است. برای این تصمیم، جدول دوستونه‌ای بسازید: درآمد و هزینهٔ سال‌های باقیماندهٔ نگه‌داری در یک ستون و قیمت فروش امروز به‌علاوهٔ بازدهی جایگزینی سرمایه در ستون دیگر؛ عدد بزرگ‌تر مسیر را مشخص می‌کند.`,
);
// FAQ must be 4-6 h3 Q&A — remove the 7th (inflation) question
c3 = applyPatch(
  'p3-faq-7th-question-removed',
  c3,
  `<h3>در تورم بالا، استهلاک سال‌های اول دستگاه را بیشتر بگیرم؟</h3>
<p>بله، منطق اقتصادی همان را می‌گوید. روش‌های سودآور مثل «کاهش سال‌شمار» یا استهلاک ساعات کارکرد با نرخ بازنگری‌شده، هزینهٔ فرسایش را به سال‌های اول می‌برند؛ همان سال‌هایی که دستگاه بیشترین درآمد و بیشترین ارزش جایگزینی را دارد. محدودیت این‌جاست که روش دفتری رسمی باید با قواعد پذیرفته‌شده سازگار باشد؛ پس باز هم توصیه می‌کنیم نسخهٔ مدیریتی را جدا از نسخهٔ دفتری نگه دارید.</p>

`,
  ``,
);

const post3 = {
  slug: 'inventory-valuation-fifo-average',
  title: draft3.title, // «ارزش‌گذاری ناوگان اجاره؛ استهلاک، تعمیر اساسی و اثر بر نرخ اجاره»
  excerpt: draft3.excerpt,
  metaTitle: draft3.metaTitle,
  metaDescription: draft3.metaDescription,
  category: 'مالی و مالیات', // fleet valuation/depreciation — matches financial siblings in DB
  coverImage: '/images/rental-equipment-yard.avif', // per task spec
  tags: draft3.tags, // 8 Persian rental keywords — NO cluster:education (original had none)
  content: c3,
};

const posts = [post1, post2, post3];

// ---------------- validation rules (task spec) ----------------
const ALLOWED_HREFS = new Set([
  '/features',
  '/pricing',
  '/blog/rental-deposit-check-tracking',
  '/blog/generator-rental-software',
]);
const RELATED_SLUGS = ['/blog/rental-deposit-check-tracking', '/blog/generator-rental-software'];
const FORBIDDEN = ['مغازه', 'فروشگاه', 'پاوربانک', 'کاسب', 'ofoghplus', 'هوش‌حساب', 'هوش حساب'];

function validate(p: (typeof post1)[]): string[] {
  const errs: string[] = [];
  for (const post of p) {
    const words = countWords(post.content);
    const rt = readingTime(words);
    const hrefs = [...post.content.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
    const relatedCount = hrefs.filter((h) => RELATED_SLUGS.includes(h)).length;
    const visible = stripHtml(post.content);
    const faqH3 = post.content.split('<h3>').length - 1;
    const textAll = [post.title, post.excerpt, post.metaTitle, post.metaDescription, post.content, post.tags.join(' ')].join(' ');

    if (stripZwnj(post.title).length > 70) errs.push(`${post.slug}: title len (zwnj-stripped) ${stripZwnj(post.title).length} > 70`);
    if (!post.excerpt || post.excerpt.length < 150 || post.excerpt.length > 200) errs.push(`${post.slug}: excerpt len ${post.excerpt.length} (need 150-200)`);
    if (!post.metaTitle || post.metaTitle.length > 60) errs.push(`${post.slug}: metaTitle len ${post.metaTitle.length} > 60`);
    if (!post.metaDescription || post.metaDescription.length > 155) errs.push(`${post.slug}: metaDescription len ${post.metaDescription.length} > 155`);
    if (post.tags.length < 6 || post.tags.length > 9) errs.push(`${post.slug}: tags count ${post.tags.length} (need 6-9)`);
    if (words < 3000) errs.push(`${post.slug}: words ${words} < 3000`);
    if (post.content.length <= 12000) errs.push(`${post.slug}: content len ${post.content.length} <= 12000`);
    if (rt < 9) errs.push(`${post.slug}: readingTime ${rt} < 9`);
    if (!post.content.includes('<table')) errs.push(`${post.slug}: no <table>`);
    if (faqH3 < 4 || faqH3 > 6) errs.push(`${post.slug}: FAQ h3 count ${faqH3} (need 4-6)`);
    if (!hrefs.includes('/features')) errs.push(`${post.slug}: missing /features link`);
    if (!hrefs.includes('/pricing')) errs.push(`${post.slug}: missing /pricing link`);
    if (relatedCount < 1 || relatedCount > 2) errs.push(`${post.slug}: related-slug links ${relatedCount} (need 1-2)`);
    for (const h of hrefs) if (!ALLOWED_HREFS.has(h)) errs.push(`${post.slug}: non-approved href ${h}`);
    if (/[0-9]/.test(visible)) errs.push(`${post.slug}: ASCII digits in visible text`);
    for (const w of FORBIDDEN) if (textAll.includes(w)) errs.push(`${post.slug}: forbidden term "${w}"`);
    if (!fs.existsSync('public' + post.coverImage)) errs.push(`${post.slug}: cover file missing public${post.coverImage}`);
  }
  return errs;
}

// ---------------- main ----------------
async function main() {
  console.log('=== TASK 6-A1a: rewrite blogs batch 1a (3 posts → rental) ===\n');

  // 0) verify categories via groupBy (task: verify with groupBy first)
  const cats = await prisma.blogPost.groupBy({ by: ['category'], _count: { _all: true } });
  console.log('--- BlogPost categories (groupBy) ---');
  for (const c of cats.sort((a, b) => b._count._all - a._count._all)) {
    console.log(`  [${String(c._count._all).padStart(3)}] ${c.category}`);
  }
  const dbCategories = new Set(cats.map((c) => c.category));
  for (const p of posts) {
    if (!dbCategories.has(p.category)) throw new Error(`${p.slug}: category "${p.category}" NOT present in DB — aborting.`);
  }
  console.log('  → chosen categories all valid in DB ✓\n');

  // 1) pre-flight content validation
  console.log('--- Pre-flight validation ---');
  const errs = validate(posts);
  for (const p of posts) {
    const words = countWords(p.content);
    const hrefs = [...p.content.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
    console.log(
      `${p.slug}\n    title(len ${p.title.length}/zwnj-stripped ${stripZwnj(p.title).length}) | excerpt ${p.excerpt.length} | mT ${p.metaTitle.length} | mD ${p.metaDescription.length} | tags ${p.tags.length}\n    words=${words} rt=${readingTime(words)} contentLen=${p.content.length} | FAQ h3=${p.content.split('<h3>').length - 1} | table=${p.content.includes('<table')} | links=${hrefs.join(' ')}`
    );
  }
  if (errs.length) {
    console.log('\nPre-flight FAILED:');
    errs.forEach((e) => console.log('  ✗ ' + e));
    process.exit(1);
  }
  console.log('  → all pre-flight checks passed ✓\n');

  // 2) record statuses BEFORE update (immutable)
  console.log('--- Statuses recorded BEFORE update (will be preserved) ---');
  const existing = await prisma.blogPost.findMany({
    where: { slug: { in: posts.map((p) => p.slug) } },
    select: { slug: true, status: true, canonicalUrl: true, tags: true, title: true, publishedAt: true },
  });
  const bySlug = new Map(existing.map((e) => [e.slug, e]));
  const before: Record<string, { status: string; canonicalUrl: string | null; hadEducationCluster: boolean }> = {};
  for (const p of posts) {
    const cur = bySlug.get(p.slug);
    if (!cur) throw new Error(`${p.slug}: NOT FOUND in DB — aborting.`);
    const hadEdu = (() => { try { return (JSON.parse(cur.tags || '[]') as string[]).includes('cluster:education'); } catch { return false; } })();
    before[p.slug] = { status: cur.status, canonicalUrl: cur.canonicalUrl, hadEducationCluster: hadEdu };
    console.log(`  ${p.slug}: status=${cur.status} | canonicalUrl=${cur.canonicalUrl ?? 'NULL'} | original had cluster:education=${hadEdu}`);
    // cluster:education consistency with original
    if (hadEdu && !p.tags.includes('cluster:education')) throw new Error(`${p.slug}: original had cluster:education but new tags lost it — aborting.`);
    if (!hadEdu && p.tags.includes('cluster:education')) throw new Error(`${p.slug}: original had NO cluster:education but new tags added it — aborting.`);
  }
  console.log('');

  if (DRY) {
    console.log('DRY RUN — validation passed, no DB writes performed.');
    return;
  }

  // 3) update (slug/status/publishedAt NOT touched)
  console.log('--- Updating posts ---');
  for (const p of posts) {
    const cur = before[p.slug];
    const words = countWords(p.content);
    const rt = readingTime(words);
    const canonicalUrl =
      cur.canonicalUrl && cur.canonicalUrl.trim() !== '' ? cur.canonicalUrl : `https://ren.ofoghplus.ir/blog/${p.slug}`;
    await prisma.blogPost.update({
      where: { slug: p.slug },
      data: {
        title: p.title,
        excerpt: p.excerpt,
        content: p.content.trim(),
        coverImage: p.coverImage,
        category: p.category,
        readingTime: rt,
        metaTitle: p.metaTitle,
        metaDescription: p.metaDescription,
        tags: JSON.stringify(p.tags),
        canonicalUrl,
      },
    });
    console.log(`  UPDATED ${p.slug} | status=${cur.status} (kept) | rt=${rt} | words=${words} | canonical=${canonicalUrl}`);
  }
  console.log('');

  // 4) verification — read back from DB
  console.log('=== VERIFICATION (read back from DB) ===');
  console.log('slug | status | contentLen>12000 | no "ofoghplus" | tags count | readingTime≥9 | verdict');
  let allPass = true;
  for (const p of posts) {
    const after = await prisma.blogPost.findUnique({ where: { slug: p.slug } });
    if (!after) { console.log(`${p.slug} | MISSING!`); allPass = false; continue; }
    const statusOk = after.status === before[p.slug].status;
    const lenOk = after.content.length > 12000;
    const noOfogh = ![after.content, after.title, after.excerpt ?? '', after.metaTitle ?? '', after.metaDescription ?? '', after.tags ?? ''].some((t) => t.includes('ofoghplus'));
    let tagCount = -1;
    try { tagCount = (JSON.parse(after.tags || '[]') as string[]).length; } catch { /* leave -1 */ }
    const tagsOk = tagCount >= 6 && tagCount <= 9;
    const rtOk = after.readingTime >= 9;
    const pass = statusOk && lenOk && noOfogh && tagsOk && rtOk;
    if (!pass) allPass = false;
    console.log(
      `${p.slug} | ${after.status}${statusOk ? '' : ' (CHANGED!)'} | ${after.content.length} ${lenOk ? '✓' : '✗'} | ${noOfogh ? '✓' : '✗'} | ${tagCount} ${tagsOk ? '✓' : '✗'} | ${after.readingTime} ${rtOk ? '✓' : '✗'} | ${pass ? 'PASS' : 'FAIL'}`
    );
    console.log(
      `    ↳ category=${after.category} | cover=${after.coverImage} | canonical=${after.canonicalUrl} | words=${countWords(after.content)} | mD=${(after.metaDescription ?? '').length} | excerpt=${(after.excerpt ?? '').length}`
    );
  }
  console.log('');
  if (!allPass) { console.log('VERIFICATION FAILED'); process.exit(1); }
  console.log('ALL CHECKS PASSED ✓');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
