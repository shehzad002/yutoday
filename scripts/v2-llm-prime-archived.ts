/**
 * Prime the LLM extraction cache for every frozen archived packet.
 *
 * The archived suite stops at its first failed assertion, so driving it in
 * record mode never reaches the later packets. This walks the packets directly
 * and caches each source's text, leaving the suite free to replay offline.
 */
process.loadEnvFile(".env.v2.tmp");

import { loadArchivedSnapshots } from "../src/lib/v2/archived-source-evidence";
import { primeLlmExtraction } from "../src/lib/v2/llm-extract";

async function main() {
  const file = loadArchivedSnapshots();
  const texts: string[] = [];
  for (const packet of file.packets) {
    for (const source of packet.sources as { paras?: string[] }[]) {
      if (source.paras?.length) texts.push(source.paras.join("\n\n"));
    }
  }
  console.log(`packets=${file.packets.length} texts=${texts.length}`);
  console.log(JSON.stringify(await primeLlmExtraction(texts)));
}

main();
