import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { getDatabase } from "./database";
import { matchesStaffPassword } from "./staff-password";

const cookieName = "roamly_staff";
const maxAge = 8 * 60 * 60;
const retryWindow = 60 * 1000;
const attemptLimit = 6;
const verificationsLimit = 4;
let activeVerifications = 0;

type Staff = { id: number; name: string; canConfirmBookings: boolean; canManageBookings: boolean };
type Credentials = { id: number; password_salt: string; password_hash: string; failed_attempts: number; last_failed_at: number };

function sessionHash(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export const getStaff = cache(async (): Promise<Staff | null> => {
  await connection();
  const token = (await cookies()).get(cookieName)?.value;
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;

  const staff = getDatabase().prepare(`
    SELECT users.id, users.name, users.can_confirm_bookings, users.can_manage_bookings FROM staff_sessions AS sessions
    JOIN staff_users AS users ON users.id = sessions.staff_id
    WHERE sessions.token_hash = ? AND sessions.expires_at > ? AND users.disabled_at IS NULL
  `).get(sessionHash(token), Date.now());

  return staff ? {
    id: Number(staff.id), name: String(staff.name),
    canConfirmBookings: staff.can_confirm_bookings === 1, canManageBookings: staff.can_manage_bookings === 1,
  } : null;
});

export async function requireStaff() {
  const staff = await getStaff();
  if (!staff) redirect("/staff/sign-in");
  return staff;
}

export async function signInStaff(email: string, password: string): Promise<boolean> {
  const database = getDatabase();
  const credentials = database.prepare(`
    SELECT id, password_salt, password_hash, failed_attempts, last_failed_at
    FROM staff_users WHERE email = ? AND disabled_at IS NULL
  `).get(email) as Credentials | undefined;
  const now = Date.now();
  if (credentials && credentials.failed_attempts >= attemptLimit && credentials.last_failed_at > now - retryWindow) return false;
  if (activeVerifications >= verificationsLimit) return false;

  activeVerifications += 1;
  let verified: boolean;
  try {
    verified = await matchesStaffPassword(
      password,
      credentials?.password_salt ?? "0".repeat(32),
      credentials?.password_hash ?? "0".repeat(128),
    );
  } finally {
    activeVerifications -= 1;
  }

  if (!credentials) return false;
  if (!verified) {
    const failedAt = Date.now();
    database.prepare(`
      UPDATE staff_users
      SET failed_attempts = CASE WHEN last_failed_at > ? THEN failed_attempts + 1 ELSE 1 END,
          last_failed_at = ?
      WHERE id = ?
    `).run(failedAt - retryWindow, failedAt, credentials.id);
    return false;
  }

  const store = await cookies();
  const existing = store.get(cookieName)?.value;
  if (existing) database.prepare("DELETE FROM staff_sessions WHERE token_hash = ?").run(sessionHash(existing));

  const token = randomBytes(32).toString("base64url");
  database.prepare("DELETE FROM staff_sessions WHERE expires_at <= ?").run(now);
  database.prepare("INSERT INTO staff_sessions (token_hash, staff_id, expires_at) VALUES (?, ?, ?)")
    .run(sessionHash(token), credentials.id, now + maxAge * 1000);
  database.prepare("UPDATE staff_users SET failed_attempts = 0, last_failed_at = 0 WHERE id = ?").run(credentials.id);
  store.set(cookieName, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/staff",
    maxAge,
  });
  return true;
}

export async function clearStaffSession() {
  const store = await cookies();
  const token = store.get(cookieName)?.value;
  if (token) getDatabase().prepare("DELETE FROM staff_sessions WHERE token_hash = ?").run(sessionHash(token));
  store.set(cookieName, "", { path: "/staff", maxAge: 0, httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" });
}
