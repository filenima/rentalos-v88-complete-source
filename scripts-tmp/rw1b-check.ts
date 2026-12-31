import { Database } from "bun:sqlite";
const db = new Database("db/custom.db", { readonly: true });

console.log("=== CATEGORIES (groupBy) ===");
const cats = db.query("SELECT category, COUNT(*) as n FROM BlogPost GROUP BY category ORDER BY n DESC").all();
console.log(JSON.stringify(cats, null, 1));

console.log("\n=== TARGET POSTS ===");
const slugs = ["loan-interest-calculator-guide", "official-invoice-what-is", "cogs-calculation-store"];
for (const s of slugs) {
  const p = db.query("SELECT slug, title, status, category, coverImage, readingTime, canonicalUrl, tags, excerpt, LENGTH(content) as len FROM BlogPost WHERE slug=?").get(s) as any;
  if (!p) { console.log(`NOT FOUND: ${s}`); continue; }
  console.log(JSON.stringify({ ...p, excerpt: (p.excerpt||"").slice(0,80), tags: (p.tags||"").slice(0,150) }, null, 1));
}

console.log("\n=== RELATED SLUGS EXIST? ===");
for (const s of ["rental-deposit-check-tracking", "generator-rental-software"]) {
  const r = db.query("SELECT slug, title, status FROM BlogPost WHERE slug=?").get(s) as any;
  console.log(s, "->", r ? `${r.status} | ${r.title}` : "NOT FOUND");
}

console.log("\n=== COVER IMAGES EXIST? ===");
for (const c of ["/images/rental-generator.avif", "/images/invoice-management.avif", "/images/rental-asset-roi.avif"]) {
  console.log(c, "->", db.query("SELECT COUNT(*) as n FROM BlogPost WHERE coverImage=?").get(c));
}
db.close();
