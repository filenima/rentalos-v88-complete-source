import { Database } from "bun:sqlite";
const db = new Database("db/custom.db", { readonly: true });
const SLUGS = ["personal-business-separation", "bad-debt-allowance", "sales-purchase-returns-accounting"];
console.log("=== INDEPENDENT RE-VERIFICATION ===");
for (const s of SLUGS) {
  const r = db.query("SELECT slug,status,title,excerpt,LENGTH(content) len,content,tags,readingTime,metaTitle,metaDescription,canonicalUrl,category,coverImage,updatedAt FROM BlogPost WHERE slug=?").get(s) as any;
  const tags = JSON.parse(r.tags) as string[];
  const latin = (r.content.replace(/<[^>]+>/g, "").match(/[0-9]/g) || []).length;
  console.log(`${s}`);
  console.log(`  status=${r.status} | len=${r.len} | rt=${r.readingTime} | tags=${tags.length} | cluster:education=${tags.includes("cluster:education")} | latinDigits=${latin}`);
  console.log(`  title(${r.title.length})=${r.title}`);
  console.log(`  excerptLen=${r.excerpt.length} metaTitleLen=${r.metaTitle.length} metaDescLen=${r.metaDescription.length}`);
  console.log(`  cat=${r.category} | cover=${r.coverImage} | canonical=${r.canonicalUrl} | updatedAt=${r.updatedAt}`);
  console.log(`  links: /features=${r.content.includes('href="/features"')} /pricing=${r.content.includes('href="/pricing"')} deposit=${r.content.includes("/blog/rental-deposit-check-tracking")} generator=${r.content.includes("/blog/generator-rental-software")} ofoghplus=${/ofoghplus/i.test(r.content)}`);
  console.log(`  tables=${(r.content.match(/<table/g)||[]).length} uls=${(r.content.match(/<ul/g)||[]).length} h2=${(r.content.match(/<h2/g)||[]).length}`);
}
const total = db.query("SELECT COUNT(*) n FROM BlogPost").get() as any;
console.log("TOTAL POSTS:", total.n);
db.close();
