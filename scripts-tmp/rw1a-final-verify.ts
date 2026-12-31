// Independent final verification (reads DB directly, no writes)
import { Database } from "bun:sqlite";
const db = new Database("db/custom.db", { readonly: true });
const slugs = ['kardex-inventory-with-example','price-tag-with-vat','inventory-valuation-fifo-average'];
console.log('FINAL INDEPENDENT VERIFICATION');
for (const s of slugs) {
  const p: any = db.query("SELECT slug,title,status,category,coverImage,readingTime,tags,canonicalUrl,excerpt,metaTitle,metaDescription,content FROM BlogPost WHERE slug=?").get(s);
  const words = p.content.replace(/<[^>]+>/g,' ').split(/\s+/).filter(Boolean).length;
  const tags = JSON.parse(p.tags);
  const ofogh = [p.content,p.title,p.excerpt,p.metaTitle,p.metaDescription,p.tags].some((t:any)=>(t||'').includes('ofoghplus'));
  const badCtx = [p.content,p.title,p.excerpt].some((t:any)=>(t||'').includes('مغازه')||(t||'').includes('فروشگاه'));
  console.log(`\n${p.slug}`);
  console.log(`  status=${p.status} | title=${p.title}`);
  console.log(`  contentLen=${p.content.length} (>12000: ${p.content.length>12000}) | words=${words} | rt=${p.readingTime}`);
  console.log(`  no-ofoghplus=${!ofogh} | no-مغازه/فروشگاه=${!badCtx} | tags=${tags.length} ${tags.includes('cluster:education')?'(cluster:education kept)':'(no cluster:education — correct)'}`);
  console.log(`  category=${p.category} | cover=${p.coverImage} | canonical=${p.canonicalUrl}`);
}
db.close();
