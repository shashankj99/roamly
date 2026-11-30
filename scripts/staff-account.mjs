import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { getDatabase } from "../app/_data/database.ts";
import { deriveStaffPassword } from "../app/_data/staff-password.ts";

const operation = process.argv[2];
const email = process.argv[3]?.trim().toLowerCase();
const value = process.argv[4]?.trim();
const validEmail = email && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email);
const validOperation = operation === "disable"
  || (operation === "create" && value && value.length <= 120)
  || (["booking-access", "booking-management"].includes(operation) && (value === "grant" || value === "revoke"));
if (!validEmail || !validOperation) {
  console.error('Use staff:create -- email "Full Name", staff:disable -- email, staff:booking-access -- email grant|revoke, or staff:booking-management -- email grant|revoke.');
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
} else if (operation === "booking-access" || operation === "booking-management") {
  const column = operation === "booking-access" ? "can_confirm_bookings" : "can_manage_bookings";
  const result = database.prepare(`
    UPDATE staff_users SET ${column} = ? WHERE email = ? AND disabled_at IS NULL
  `).run(value === "grant" ? 1 : 0, email);
  if (!result.changes) {
    console.error("No active staff account found for that email.");
    process.exit(1);
  }
  const permission = operation === "booking-access" ? "Booking confirmation" : "Booking management";
  console.log(`${permission} access ${value === "grant" ? "granted" : "revoked"} for ${email}.`);
} else {
  const password = randomBytes(18).toString("base64url");
  const salt = randomBytes(16).toString("hex");
  const hash = (await deriveStaffPassword(password, salt)).toString("hex");

  const result = database.prepare(`
    INSERT INTO staff_users (email, name, password_salt, password_hash)
    VALUES (?, ?, ?, ?) ON CONFLICT (email) DO NOTHING
  `).run(email, value, salt, hash);

  if (!result.changes) {
    console.error("That staff email is already registered.");
    process.exit(1);
  }

  console.log(`Staff account created for ${email}.`);
  console.log(`Generated password: ${password}`);
}
