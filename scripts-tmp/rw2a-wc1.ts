import { post } from './posts/rw2a-post-01-inventory';
function stripHtml(html: string) { return html.replace(/<[^>]*>/g, ' '); }
function wc(html: string) { return stripHtml(html).split(/\s+/).filter(Boolean).length; }
console.log('title len:', post.title.length, '| excerpt len:', post.excerpt.length, '| metaTitle:', post.metaTitle.length, '| metaDesc:', post.metaDescription.length);
console.log('contentLen:', post.content.length, '| words:', wc(post.content));
const text = stripHtml(post.content);
console.log('ASCII digits:', /[0-9]/.test(text));
for (const w of ['مغازه','فروشگاه','کاسب','پاوربانک','ofoghplus','حسابداری افق']) console.log(w, text.includes(w) || post.title.includes(w) || post.excerpt.includes(w));
console.log('features:', post.content.includes('href="/features"'), 'pricing:', post.content.includes('href="/pricing"'));
console.log('related:', ['rental-deposit-check-tracking','generator-rental-software'].map(s=>post.content.includes(`/blog/${s}`)));
