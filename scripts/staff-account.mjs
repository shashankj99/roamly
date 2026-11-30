import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { getDatabase, writeTransaction } from "../app/_data/database.ts";
import { deriveStaffPassword } from "../app/_data/staff-password.ts";

const operation = process.argv[2];
const email = process.argv[3]?.trim().toLowerCase();
const value = process.argv[4]?.trim();
const validEmail = email && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email);
const validOperation = operation === "disable" || operation === "reset"
  || ((["create", "create-agent", "create-admin"].includes(operation)) && value && value.length <= 120)
  || (["booking-access", "booking-management", "site-access"].includes(operation) && (value === "grant" || value === "revoke"));
if (!validEmail || !validOperation) {
  console.error('Use staff:create, admin:create, or agent:create -- email "Full Name", staff:disable -- email, staff:reset -- email, staff:booking-access -- email grant|revoke, staff:booking-management -- email grant|revoke, or staff:site-access -- email grant|revoke.');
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
} else if (["booking-access", "booking-management", "site-access"].includes(operation)) {
  const permissions = {
    "booking-access": ["can_confirm_bookings", "Booking confirmation"],
    "booking-management": ["can_manage_bookings", "Booking management"],
    "site-access": ["can_manage_site", "Site administration"],
  };
  const [column, permission] = permissions[operation];
  const result = database.prepare(`
    UPDATE staff_users SET ${column} = ? WHERE email = ? AND disabled_at IS NULL AND is_agent = 0 AND is_admin = 0
  `).run(value === "grant" ? 1 : 0, email);
  if (!result.changes) {
    console.error("No active staff account found for that email.");
    process.exit(1);
  }
  console.log(`${permission} access ${value === "grant" ? "granted" : "revoked"} for ${email}.`);
} else {
  const password = randomBytes(18).toString("base64url");
  const salt = randomBytes(16).toString("hex");
  const hash = (await deriveStaffPassword(password, salt)).toString("hex");

  if (operation === "reset") {
    const updated = writeTransaction((db) => {
      const staff = db.prepare(`
        UPDATE staff_users SET password_salt = ?, password_hash = ?, failed_attempts = 0, last_failed_at = 0
        WHERE email = ? AND disabled_at IS NULL RETURNING id
      `).get(salt, hash, email);
      if (!staff) return false;
      db.prepare("DELETE FROM staff_sessions WHERE staff_id = ?").run(staff.id);
      return true;
    });
    if (!updated) {
      console.error("No active staff or agent account found for that email.");
      process.exit(1);
    }
    console.log(`Password reset for ${email}. Existing sessions were revoked.`);
  } else {
    const result = database.prepare(`
      INSERT INTO staff_users (email, name, password_salt, password_hash, is_agent, is_admin, can_confirm_bookings, can_manage_bookings, can_manage_site)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (email) DO NOTHING
    `).run(email, value, salt, hash, Number(operation === "create-agent"), ...Array(4).fill(Number(operation === "create-admin")));

    if (!result.changes) {
      console.error("That staff email is already registered.");
      process.exit(1);
    }
    console.log(`${operation === "create-agent" ? "Agent" : operation === "create-admin" ? "Admin" : "Staff"} account created for ${email}.`);
  }
  console.log(`Generated password: ${password}`);
}
