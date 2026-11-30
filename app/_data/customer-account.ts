import "server-only";

import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { cache } from "react";
import { getDatabase, writeTransaction } from "./database";
import { gmailConfigured, sendAgencyMail } from "./mailer";

const cookieName = "roamly_traveller";
const legacyCookieName = "roamly_customer";
const maxAge = 8 * 60 * 60;
const codeAge = 10 * 60 * 1000;

function accountCodeSecret() {
  const secret = process.env.ROAMLY_ACCOUNT_CODE_SECRET;
  return secret && secret.length >= 32 ? secret : null;
}

export function customerLoginAvailable() {
  return Boolean(accountCodeSecret()) && gmailConfigured();
}

function codeHash(secret: string, email: string, code: string) {
  return createHmac("sha256", secret).update(email).update("\0").update(code).digest("hex");
}

function sessionHash(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function sendCustomerCode(email: string) {
  const secret = accountCodeSecret();
  if (!secret || !gmailConfigured()) return "unavailable";
  const code = String(randomInt(100_000_000)).padStart(8, "0");
  const hash = codeHash(secret, email, code);
  const now = Date.now();
  const reserved = writeTransaction((db) => {
    const last = db.prepare("SELECT sent_at FROM customer_sign_in_codes WHERE email = ?").get(email);
    if (last && now - Number(last.sent_at) < 60_000) return false;

    const bucket = Math.floor(now / (15 * 60 * 1000));
    db.prepare("DELETE FROM customer_mail_limits WHERE bucket < ?").run(bucket - 1);
    const capacity = db.prepare(`
      INSERT INTO customer_mail_limits (bucket, sent) VALUES (?, 1)
      ON CONFLICT (bucket) DO UPDATE SET sent = sent + 1 WHERE sent < 100 RETURNING sent
    `).get(bucket);
    if (!capacity) return false;

    db.prepare("DELETE FROM customer_sign_in_codes WHERE sent_at < ?").run(now - codeAge);
    db.prepare(`
      INSERT INTO customer_sign_in_codes (email, code_hash, sent_at) VALUES (?, ?, ?)
      ON CONFLICT (email) DO UPDATE SET code_hash = excluded.code_hash, sent_at = excluded.sent_at, attempts = 0
    `).run(email, hash, now);
    return true;
  });
  if (!reserved) return "limited";

  try {
    const sent = await sendAgencyMail(email, "Your Roamly sign-in code",
      `Your Roamly sign-in code is ${code}. It expires in 10 minutes. If you did not request it, you can ignore this email.`);
    if (sent) return "sent";
  } catch {
    // Keep the resend cooldown in place even when delivery has an uncertain outcome.
  }
  return "unavailable";
}

export async function verifyCustomerCode(email: string, code: string) {
  const secret = accountCodeSecret();
  if (!secret) return false;
  const store = await cookies();
  const token = randomBytes(32).toString("base64url");
  const now = Date.now();
  const oldToken = store.get(cookieName)?.value;
  const legacyToken = store.get(legacyCookieName)?.value;
  const verified = writeTransaction((db) => {
    const eligible = db.prepare(`
      UPDATE customer_sign_in_codes SET attempts = attempts + 1
      WHERE email = ? AND sent_at > ? AND attempts < 5 RETURNING code_hash
    `).get(email, now - codeAge);
    if (!eligible || !timingSafeEqual(Buffer.from(String(eligible.code_hash)), Buffer.from(codeHash(secret, email, code)))) return false;
    db.prepare("DELETE FROM customer_sign_in_codes WHERE email = ?").run(email);
    db.prepare("INSERT INTO customer_users (email, created_at) VALUES (?, ?) ON CONFLICT (email) DO NOTHING")
      .run(email, new Date(now).toISOString());
    const customer = db.prepare("SELECT id FROM customer_users WHERE email = ?").get(email);
    if (!customer) throw new Error("Customer could not be created");
    db.prepare("DELETE FROM customer_sessions WHERE expires_at <= ?").run(now);
    const revoke = db.prepare("DELETE FROM customer_sessions WHERE token_hash = ?");
    for (const previous of [oldToken, legacyToken]) if (previous) revoke.run(sessionHash(previous));
    db.prepare("INSERT INTO customer_sessions VALUES (?, ?, ?)").run(sessionHash(token), customer.id, now + maxAge * 1000);
    return true;
  });
  if (!verified) return false;
  if (legacyToken) clearSessionCookie(store, legacyCookieName, "/account");
  store.set(cookieName, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge });
  return true;
}

export const getCustomer = cache(async () => {
  await connection();
  const store = await cookies();
  const currentToken = store.get(cookieName)?.value;
  const token = currentToken ?? store.get(legacyCookieName)?.value;
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const customer = getDatabase().prepare(`
    SELECT users.id, users.name, users.email FROM customer_sessions AS sessions
    JOIN customer_users AS users ON users.id = sessions.customer_id
    WHERE sessions.token_hash = ? AND sessions.expires_at > ?
  `).get(sessionHash(token), Date.now()) as { id: number; name: string | null; email: string } | undefined;
  return customer ? { ...customer, sitewide: Boolean(currentToken) } : null;
});

export async function updateCustomerName(name: string) {
  const customer = await getCustomer();
  if (!customer) return false;
  return Boolean(getDatabase().prepare("UPDATE customer_users SET name = ? WHERE id = ?").run(name, customer.id).changes);
}

function clearSessionCookie(store: Awaited<ReturnType<typeof cookies>>, name: string, path: string) {
  store.set(name, "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path, maxAge: 0 });
}

export async function clearCustomerSession() {
  const store = await cookies();
  writeTransaction((db) => {
    const revoke = db.prepare("DELETE FROM customer_sessions WHERE token_hash = ?");
    for (const name of [cookieName, legacyCookieName]) {
      const token = store.get(name)?.value;
      if (token) revoke.run(sessionHash(token));
    }
  });
  clearSessionCookie(store, cookieName, "/");
  clearSessionCookie(store, legacyCookieName, "/account");
}
