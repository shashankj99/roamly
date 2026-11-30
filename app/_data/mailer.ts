import "server-only";

import nodemailer from "nodemailer";
import { validContactEmail } from "./site-settings";

function credentials() {
  const user = process.env.GMAIL_SMTP_USER?.trim() ?? "";
  const pass = process.env.GMAIL_SMTP_APP_PASSWORD?.replace(/\s+/g, "") ?? "";
  return validContactEmail(user) && pass.length === 16 ? { user, pass } : null;
}

export function gmailConfigured() {
  return Boolean(credentials());
}

export async function sendAgencyMail(to: string, subject: string, text: string) {
  const auth = credentials();
  if (!auth || !validContactEmail(to)) return false;
  const transport = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth,
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 10000,
    dnsTimeout: 5000,
  });
  const result = await transport.sendMail({ from: { name: "Roamly", address: auth.user }, to, subject, text });
  return result.accepted.length > 0;
}
