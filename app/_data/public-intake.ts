"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { getDatabase } from "./database";
import { validContactEmail } from "./site-settings";
import { readContactTopic } from "@/app/_components/site-content";
import type { SubmissionState } from "@/app/_components/submission-form";

export async function submitContact(_state: SubmissionState, form: FormData): Promise<SubmissionState> {
  const name = String(form.get("name") ?? "").trim().slice(0, 121);
  const email = String(form.get("email") ?? "").trim().toLowerCase().slice(0, 255);
  const message = String(form.get("message") ?? "").trim().slice(0, 2001);
  const topic = readContactTopic(form.get("topic"));
  const values = { name, email, message, topic };
  const errors: Record<string, string> = {};
  if (!name || name.length > 120) errors.name = "Enter a name using up to 120 characters.";
  if (!validContactEmail(email)) errors.email = "Enter a valid email address.";
  if (!message || message.length > 2000) errors.message = "Enter a message using up to 2,000 characters.";
  if (Object.keys(errors).length) return { values, errors, error: "Check the highlighted fields." };
  const id = form.get("submissionId");
  if (typeof id !== "string" || !/^[a-f\d-]{36}$/.test(id)) return { values, error: "Reload the form and try again." };

  try {
    const db = getDatabase();
    const reference = `REQ-${randomBytes(8).toString("hex").toUpperCase()}`;
    const saved = db.prepare(`
      INSERT INTO contact_requests (reference, submission_id, topic, name, email, message, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (submission_id) DO NOTHING RETURNING reference
    `).get(reference, id, topic, name, email, message, new Date().toISOString()) ?? db.prepare(`
      SELECT reference FROM contact_requests WHERE submission_id = ? AND topic = ? AND name = ? AND email = ? AND message = ?
    `).get(id, topic, name, email, message);
    if (!saved) return { values, error: "This form has already been used. Reload it to send a new request." };
    revalidatePath("/staff/requests");
    return { receipt: `Request received. Keep reference ${saved.reference}. The travel team will follow up at the email you provided.` };
  } catch {
    return { values, error: "The request couldn’t be saved. Try again shortly." };
  }
}

export async function subscribeNewsletter(_state: SubmissionState, form: FormData): Promise<SubmissionState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase().slice(0, 255);
  const consent = form.get("consent") === "yes" ? "yes" : "";
  const errors: Record<string, string> = {};
  if (!validContactEmail(email)) errors.email = "Enter a valid email address.";
  if (!consent) errors.consent = "Confirm you want travel updates from Roamly.";
  if (Object.keys(errors).length) return { values: { email, consent }, errors, error: "Check the highlighted fields." };

  try {
    getDatabase().prepare("INSERT INTO newsletter_subscriptions VALUES (?, ?) ON CONFLICT (email) DO NOTHING").run(email, new Date().toISOString());
    return { receipt: "Signup received. Thank you for requesting travel updates." };
  } catch {
    return { values: { email, consent }, error: "Your signup couldn’t be saved. Try again shortly." };
  }
}
