import { existsSync, readFileSync } from "node:fs";
import { saveSiteContent } from "../app/_data/site-content.mjs";

const filePath = process.argv[2];
if (!filePath) {
  console.error("Usage: npm run site:content -- path/to/content.json");
  process.exit(1);
}

for (const file of [".env.local", ".env"]) {
  if (existsSync(file)) process.loadEnvFile(file);
}

try {
  const { campaigns, offers, packages, policies } = saveSiteContent(JSON.parse(readFileSync(filePath, "utf8")));
  console.log(`Saved ${campaigns} homepage entries, ${offers} rental offers, ${packages} travel packages, and ${policies} policies.`);
} catch (error) {
  console.error(error instanceof Error ? error.message : "Unable to save site content.");
  process.exitCode = 1;
}
