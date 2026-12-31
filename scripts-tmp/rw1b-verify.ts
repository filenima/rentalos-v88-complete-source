import { Database } from "bun:sqlite";
const db = new Database("db/custom.db", { readonly: true });
const slugs = ["loan-interest-calculator-guide", "official-invoice-what-is", "cogs-calculation-store"];
console.log("slug | status | len>12000 | noOfoghplus | noMaghazeForushgah | tags | rt>=9 | words | links");
for (const s of slugs) {
  const p = db.query("SELECT * FROM BlogPost WHERE slug=?").get(s) as any;
  const words = p.content.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
  const tags = JSON.parse(p.tags).length;
  const blogLinks = (p.content.match(/href="\/blog\//g) || []).length;
  const feat = p.content.includes('href="/features"'), prc = p.content.includes('href="/pricing"');
  console.log(
    `${p.slug} | ${p.status} | ${p.content.length > 12000 ? "PASS" : "FAIL"}(${p.content.length})` +
    ` | ${/ofoghplus/i.test(p.content) ? "FAIL" : "PASS"} | ${/مغازه|فروشگاه/.test(p.content) ? "FAIL" : "PASS"}` +
    ` | ${tags} | ${p.readingTime >= 9 ? "PASS" : "FAIL"}(${p.readingTime}) | ${words} | blog=${blogLinks} feat=${feat} pricing=${prc}`
  );
  console.log(`   title(${p.title.length}): ${p.title}`);
  console.log(`   metaTitle(${p.metaTitle.length}) metaDesc(${p.metaDescription.length}) excerpt(${p.excerpt.length}) cat=${p.category} cover=${p.coverImage}`);
  console.log(`   canonical=${p.canonicalUrl} | tags=${p.tags}`);
}
console.log("\n--- structure sample (post 3 headings) ---");
const c = (db.query("SELECT content FROM BlogPost WHERE slug='cogs-calculation-store'").get() as any).content;
(c.match(/<h[23][^>]*>[^<]+</g) || []).forEach(h => console.log("  " + h.replace(/</g, "").trim()));
db.close();
