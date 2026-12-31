// اعتبارسنجی کامل بچ ۵ نسخه ۴ — مطابق SPEC و منطق اسکریپت درج
import { LONGFORM_V4_BATCH_5 } from "../rental-longform-content-v4/batch-5";
import { PUBLISHED_RENTAL_SLUGS, ALLOWED_V4_IMAGES, VALID_INDUSTRY_SLUGS, V4_SLUGS } from "../rental-longform-content-v4/types";
import * as fs from "fs";

function countWords(html: string): number {
  return html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
}
const CJK_RE = /[\u4e00-\u9fff\u3400-\u4dbf\u2e80-\u2eff\u3000-\u303f\uff01-\uff5e]/g;
const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{1F900}-\u{1F9FF}]/gu;
function latinDigitsInText(html: string): number {
  const textOnly = html
    .replace(/<[^>]+>/g, " ")
    .replace(/href="[^"]*"/g, " ")
    .replace(/src="[^"]*"/g, " ");
  return (textOnly.match(/[0-9]/g) || []).length;
}
const ALLOWED_TAGS = new Set(["p","h2","h3","ul","ol","li","strong","table","thead","tbody","tr","th","td","a","img","blockquote"]);

const problems_total: string[] = [];
const published = new Set<string>(PUBLISHED_RENTAL_SLUGS);
const allowedImgs = new Set<string>(ALLOWED_V4_IMAGES);
const v4slugs = new Set<string>(V4_SLUGS);
const validIndustries = new Set<string>(VALID_INDUSTRY_SLUGS);

console.log("تعداد پست‌ها:", LONGFORM_V4_BATCH_5.length);
const expectedOrder = ["damage-settlement-workflow","equipment-lifecycle-management","fleet-utilization-optimization","excel-vs-rental-software"];
LONGFORM_V4_BATCH_5.forEach((p, i) => {
  const problems: string[] = [];
  if (p.slug !== expectedOrder[i]) problems.push(`ترتیب/اسلاگ اشتباه: ${p.slug}`);
  if (!v4slugs.has(p.slug)) problems.push(`slug خارج از V4_SLUGS: ${p.slug}`);
  const words = countWords(p.html);
  if (words < 3000) problems.push(`کلمات ${words} < ۳۰۰۰`);
  if (words > 9000) problems.push(`کلمات ${words} > ۹۰۰۰`);
  if (p.title.length > 65) problems.push(`title ${p.title.length} > ۶۵`);
  if (p.metaTitle.length > 65) problems.push(`metaTitle ${p.metaTitle.length} > ۶۵`);
  if (p.excerpt.length < 140 || p.excerpt.length > 175) problems.push(`excerpt=${p.excerpt.length}`);
  if (p.metaDescription.length < 140 || p.metaDescription.length > 175) problems.push(`metaDescription=${p.metaDescription.length}`);
  const h2 = (p.html.match(/<h2[\s>]/g) || []).length;
  if (h2 < 8) problems.push(`h2=${h2} < ۸`);
  const tables = (p.html.match(/<table[\s>]/g) || []).length;
  if (tables < 4) problems.push(`tables=${tables} < ۴`);
  const hasThead = /<thead[\s>]/.test(p.html);
  const hasTbody = /<tbody[\s>]/.test(p.html);
  if (!hasThead || !hasTbody) problems.push("thead/tbody ناقص");
  if (/<h1[\s>]/.test(p.html)) problems.push("h1 ممنوع");
  const faqIdx = p.html.indexOf("سوالات متداول");
  if (faqIdx < 0) problems.push("FAQ ندارد");
  else {
    const faqPart = p.html.slice(faqIdx);
    const faqH3 = (faqPart.match(/<h3[\s>]/g) || []).length;
    if (faqH3 < 5 || faqH3 > 7) problems.push(`FAQ h3=${faqH3}`);
    const h3Parts = faqPart.split(/<h3[^>]*>/).slice(1);
    h3Parts.forEach((seg, idx) => {
      const pMatch = seg.match(/<p>[\s\S]*?<\/p>/);
      if (!pMatch) { problems.push(`FAQ سوال ${idx+1}: پاسخ ندارد`); return; }
      const ansWords = countWords(pMatch[0]);
      if (ansWords < 40) problems.push(`FAQ سوال ${idx+1}: پاسخ ${ansWords} کلمه < ۴۰`);
    });
  }
  const blogLinks = new Set(p.html.match(/href="\/blog\/([^"]+)"/g) || []);
  if (blogLinks.size < 6) problems.push(`لینک /blog یکتا=${blogLinks.size} < ۶`);
  for (const l of blogLinks) {
    const target = l.replace('href="/blog/', "").replace('"', "");
    if (!published.has(target)) problems.push(`لینک نامعتبر: ${target}`);
  }
  const pricingLinks = (p.html.match(/href="\/pricing"/g) || []).length;
  if (pricingLinks < 2 || pricingLinks > 4) problems.push(`/pricing=${pricingLinks} (۲-۴)`);
  const featuresLinks = (p.html.match(/href="\/features"/g) || []).length;
  if (featuresLinks < 1) problems.push("/features ندارد");
  const indLinks = p.html.match(/href="\/industries\/([^"]+)"/g) || [];
  if (indLinks.length < 1) problems.push("/industries ندارد");
  for (const l of indLinks) {
    const t = l.replace('href="/industries/', "").replace('"', "");
    if (!validIndustries.has(t)) problems.push(`صنعت نامعتبر: ${t}`);
  }
  const cjk = (p.html.match(CJK_RE) || []).length;
  if (cjk > 0) problems.push(`CJK=${cjk}`);
  const emoji = (p.html.match(EMOJI_RE) || []).length;
  if (emoji > 0) problems.push(`ایموجی=${emoji}`);
  if (p.html.includes("`")) problems.push("بک‌تیک");
  if (p.html.includes("${")) problems.push("template-inject");
  const lat = latinDigitsInText(p.html);
  if (lat > 5) problems.push(`ارقام لاتین=${lat}`);
  if (p.keywords.length < 8 || p.keywords.length > 12) problems.push(`keywords=${p.keywords.length}`);
  const longtails = p.keywords.filter(k => k.trim().split(/\s+/).length >= 3).length;
  if (longtails < 4) problems.push(`لانگ‌تیل=${longtails} < ۴`);
  if (p.tags.length < 6) problems.push(`tags=${p.tags.length}`);
  if (p.relatedSlugs.length !== 3) problems.push(`relatedSlugs=${p.relatedSlugs.length}`);
  for (const s of p.relatedSlugs) if (!published.has(s)) problems.push(`relatedSlug نامعتبر: ${s}`);
  if (!allowedImgs.has(p.coverImage)) problems.push(`cover نامعتبر: ${p.coverImage}`);
  if (!fs.existsSync(`public${p.coverImage}`)) problems.push(`فایل کاور نیست: ${p.coverImage}`);
  const imgTags = p.html.match(/<img[^>]*>/g) || [];
  if (imgTags.length < 1 || imgTags.length > 2) problems.push(`img count=${imgTags.length}`);
  for (const tag of imgTags) {
    const m = tag.match(/src="([^"]+)"/);
    if (!m || !allowedImgs.has(m[1])) problems.push(`img src نامعتبر: ${m && m[1]}`);
    else if (!fs.existsSync(`public${m[1]}`)) problems.push(`فایل img نیست: ${m[1]}`);
    const expected = /^<img src="[^"]+" alt="[^"]+" loading="lazy" width="1200" height="630" \/>$/;
    if (!expected.test(tag)) problems.push(`ساختار img نادرست: ${tag.slice(0, 80)}`);
  }
  const allTags = p.html.match(/<\/?([a-zA-Z0-9]+)([^>]*)>/g) || [];
  for (const t of allTags) {
    const name = t.match(/^<\/?([a-zA-Z0-9]+)/)![1].toLowerCase();
    if (!ALLOWED_TAGS.has(name)) problems.push(`تگ غیرمجاز: ${name}`);
    if (name === "a") {
      const attrs = t.match(/[a-zA-Z-]+="[^"]*"/g) || [];
      if (attrs.some(a => !a.startsWith("href="))) problems.push(`attribute غیرمجاز در a: ${t.slice(0, 60)}`);
    } else if (name !== "img") {
      const attrs = t.match(/[a-zA-Z-]+="[^"]*"/g) || [];
      if (attrs.length > 0) problems.push(`attribute غیرمجاز در ${name}: ${t.slice(0, 60)}`);
    }
  }
  if (!(p.html.includes("Rental OS"))) problems.push("اشاره به Rental OS ندارد");
  const mark = problems.length ? "FAIL" : "OK";
  console.log(`${mark} ${p.slug} — ${words} کلمه | h2=${h2} | جدول=${tables} | blog یکتا=${blogLinks.size} | pricing=${pricingLinks} | features=${featuresLinks} | industries=${indLinks.length} | img=${imgTags.length}`);
  if (problems.length) { console.log("   مشکلات:", problems.join("؛ ")); problems_total.push(...problems.map(x => `${p.slug}: ${x}`)); }
});
console.log("\nخلاصه:", problems_total.length === 0 ? "همه قواعد پاس شد" : `${problems_total.length} مشکل`);
if (problems_total.length) { console.log(problems_total.join("\n")); process.exit(1); }
