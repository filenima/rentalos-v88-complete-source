import { post as p1 } from './posts/rw1i-post-01-breakeven';
import { post as p2 } from './posts/rw1i-post-02-profitability';
import { post as p3 } from './posts/rw1i-post-03-opportunity';
function stripHtml(html: string): string { return html.replace(/<[^>]*>/g, ' '); }
for (const p of [p1, p2, p3]) {
  const latin = stripHtml(p.content).match(/[A-Za-z]+/g);
  console.log(`${p.slug}: latin-in-text = ${latin ? [...new Set(latin)].join(',') : 'none'}`);
  const links = p.content.match(/href="[^"]+"/g) ?? [];
  console.log(`  links: ${[...new Set(links)].join(' ')}`);
}
