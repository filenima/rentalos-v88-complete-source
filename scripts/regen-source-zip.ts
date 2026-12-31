/* Force-regenerate the source zip (includes restored files + fresh DB with admin) */
import { regenerateSourceZip } from "@/lib/source-zip";

async function main() {
  console.log("regenerating source zip…");
  const m = await regenerateSourceZip();
  if (m) {
    console.log("OK:", JSON.stringify({ size: m.size, chunks: m.chunkCount, sha: m.sha256.slice(0, 16), generatedAt: m.generatedAt }, null, 2));
  } else {
    console.error("FAILED");
    process.exit(1);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
