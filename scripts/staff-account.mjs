import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { getDatabase } from "../app/_data/database.ts";
import { deriveStaffPassword } from "../app/_data/staff-password.ts";

const operation = process.argv[2];
const email = process.argv[3]?.trim().toLowerCase();
const name = process.argv[4]?.trim();
const validEmail = email && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email);
const validOperation = operation === "disable" || (operation === "create" && name && name.length <= 120);
if (!validEmail || !validOperation) {
  console.error('Use npm run staff:create -- staff@example.com "Full Name" or npm run staff:disable -- staff@example.com');
  process.exit(1);
}

for (const file of [".env.local", ".env"]) {
  if (existsSync(file)) process.loadEnvFile(file);
}

const database = getDatabase();

if (operation === "disable") {
  const result = database.prepare(`
    UPDATE staff_users SET disabled_at = ? WHERE email = ? AND disabled_at IS NULL
  `).run(Date.now(), email);
  if (!result.changes) {
    console.error("No active staff account found for that email.");
    process.exit(1);
  }
  console.log(`Staff access disabled for ${email}.`);
} else {
  const password = randomBytes(18).toString("base64url");
  const salt = randomBytes(16).toString("hex");
  const hash = (await deriveStaffPassword(password, salt)).toString("hex");

  const result = database.prepare(`
    INSERT INTO staff_users (email, name, password_salt, password_hash)
    VALUES (?, ?, ?, ?) ON CONFLICT (email) DO NOTHING
  `).run(email, name, salt, hash);

  if (!result.changes) {
    console.error("That staff email is already registered.");
    process.exit(1);
  }

  console.log(`Staff account created for ${email}.`);
  console.log(`Generated password: ${password}`);
}
