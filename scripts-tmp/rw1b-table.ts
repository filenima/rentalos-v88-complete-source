import { Database } from "bun:sqlite";
const db = new Database("db/custom.db", { readonly: true });
const r = db.query("SELECT content FROM BlogPost WHERE slug='generator-rental-software'").get() as any;
const i = r.content.indexOf("<table");
console.log(r.content.slice(i, i + 700));
console.log("\n--- h3 count:", (r.content.match(/<h3/g)||[]).length, "| h2 count:", (r.content.match(/<h2/g)||[]).length, "| table count:", (r.content.match(/<table/g)||[]).length, "| ul count:", (r.content.match(/<ul/g)||[]).length);
const words = r.content.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
console.log("words:", words, "| contentLen:", r.content.length);
db.close();
