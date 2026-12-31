import { post as p1 } from './posts/rw1h-post-01-catering';
import { post as p2 } from './posts/rw1h-post-02-ratios';
import { post as p3 } from './posts/rw1h-post-03-kpi';
function stripHtml(html: string): string { return html.replace(/<[^>]*>/g, ' '); }
function countWords(html: string): number { return stripHtml(html).split(/\s+/).filter(Boolean).length; }
for (const p of [p1, p2, p3]) {
  console.log(p.slug, '| words=', countWords(p.content), '| len=', p.content.length, '| rt=', Math.max(9, Math.round(countWords(p.content)/220)), '| exc=', p.excerpt.length);
}
