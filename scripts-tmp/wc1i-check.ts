import { post as p1 } from './posts/rw1i-post-01-breakeven';
import { post as p2 } from './posts/rw1i-post-02-profitability';
import { post as p3 } from './posts/rw1i-post-03-opportunity';
function stripHtml(html: string): string { return html.replace(/<[^>]*>/g, ' '); }
function countWords(html: string): number { return stripHtml(html).split(/\s+/).filter(Boolean).length; }
const F = ['مغازه','فروشگاه','کاسب','پاوربانک','ofoghplus'];
for (const p of [p1, p2, p3]) {
  const words = countWords(p.content);
  const text = stripHtml(p.content);
  const ascii = text.match(/[0-9]/g)?.join('') ?? 'none';
  const forbidden = F.filter(w => (p.content + p.title + p.excerpt + p.metaTitle + p.metaDescription + p.tags.join(' ')).includes(w));
  const rel = ['/blog/rental-deposit-check-tracking','/blog/generator-rental-software'].filter(s => p.content.includes(`href="${s}"`));
  console.log(`${p.slug}\n  words=${words} (need>=3000) | len=${p.content.length} (need>12000) | rt=${Math.max(9, Math.round(words/220))}`);
  console.log(`  titleLen=${p.title.length} (<=70) | excerptLen=${p.excerpt.length} (150-200) | metaTitleLen=${p.metaTitle.length} (<=60) | metaDescLen=${p.metaDescription.length} (<=155)`);
  console.log(`  tags=${p.tags.length} | cluster=${p.tags.includes(p.clusterTag) ? 'OK' : 'MISSING'} | asciiDigits=${ascii} | forbidden=${forbidden.length ? forbidden.join(',') : 'none'} | related=${rel.length} | features=${p.content.includes('href="/features"')} | pricing=${p.content.includes('href="/pricing"')}`);
}
