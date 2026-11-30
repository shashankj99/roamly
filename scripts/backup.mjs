import { closeSync, existsSync, openSync, rmSync } from "node:fs";
import { isAbsolute, resolve, sep } from "node:path";
import { backup, DatabaseSync } from "node:sqlite";

for (const file of [".env.local", ".env"]) {
  if (existsSync(file)) process.loadEnvFile(file);
}

const destination = process.argv[2] && resolve(process.argv[2]);
const publicDirectory = resolve("public");
const source = resolve(process.env.ROAMLY_DB_PATH || ".data/roamly.sqlite");
if (!destination || !isAbsolute(process.argv[2]) || destination === publicDirectory || destination.startsWith(publicDirectory + sep) || !existsSync(source)) {
  console.error("Pass an absolute, unused backup path outside public/. The application database must already exist.");
  process.exit(1);
}

let reserved = false;
try {
  closeSync(openSync(destination, "wx", 0o600));
  reserved = true;
  const database = new DatabaseSync(source, { readOnly: true, timeout: 5000 });
  try {
    await backup(database, destination);
  } finally {
    database.close();
  }

  const copy = new DatabaseSync(destination, { readOnly: true });
  try {
    if (copy.prepare("PRAGMA quick_check").get()?.quick_check !== "ok") throw new Error("SQLite integrity check failed.");
  } finally {
    copy.close();
  }
  console.log(`Verified SQLite backup created at ${destination}`);
} catch (error) {
  if (reserved) rmSync(destination, { force: true });
  console.error(error instanceof Error ? error.message : "Backup failed.");
  process.exitCode = 1;
}
