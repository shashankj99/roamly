"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import type { SubmissionState } from "@/app/_components/submission-form";
import { rentalDateErrors } from "@/app/_components/rental-terms";
import { writeTransaction } from "@/app/_data/database";
import { validContactEmail } from "@/app/_data/site-settings";

export async function submitRentalRequest(slug: string, _state: SubmissionState, form: FormData): Promise<SubmissionState> {
  const name = String(form.get("name") ?? "").trim().slice(0, 121);
  const email = String(form.get("email") ?? "").trim().toLowerCase().slice(0, 255);
  const start = String(form.get("start") ?? "").slice(0, 17);
  const end = String(form.get("end") ?? "").slice(0, 17);
  const message = String(form.get("message") ?? "").trim().slice(0, 1001);
  const values = { name, email, start, end, message };
  const errors = rentalDateErrors(start, end);
  if (!name || name.length > 120) errors.name = "Enter a name using up to 120 characters.";
  if (!validContactEmail(email)) errors.email = "Enter a valid email address.";
  if (message.length > 1000) errors.message = "Keep the message to 1,000 characters or fewer.";
  if (Object.keys(errors).length) return { values, errors, error: "Check the highlighted fields." };
  const id = form.get("submissionId");
  if (typeof id !== "string" || !/^[a-f\d-]{36}$/.test(id)) return { values, error: "Reload the form and try again." };

  try {
    const saved = writeTransaction((db) => {
      const existing = db.prepare(`
        SELECT reference, offer_slug, starts_at, ends_at, name, email, message FROM rental_requests WHERE submission_id = ?
      `).get(id);
      if (existing) {
        return existing.offer_slug === slug && existing.starts_at === start && existing.ends_at === end
          && existing.name === name && existing.email === email && existing.message === message
          ? String(existing.reference) : null;
      }
      const reference = `RNT-${randomBytes(8).toString("hex").toUpperCase()}`;
      const result = db.prepare(`
        INSERT INTO rental_requests (
          reference, submission_id, offer_slug, provider, vehicle, pickup, dropoff,
          currency, daily_minor, terms, starts_at, ends_at, name, email, message, created_at
        )
        SELECT ?, ?, slug, provider, vehicle, pickup, dropoff, currency, daily_minor, terms, ?, ?, ?, ?, ?, ?
        FROM rental_offers WHERE slug = ? AND published = 1
      `).run(reference, id, start, end, name, email, message, new Date().toISOString(), slug);
      return result.changes ? reference : null;
    });
    if (!saved) return { values, error: "This request could not be saved. Reopen the offer to check if it is still available." };
    revalidatePath("/staff/requests");
    return { receipt: `Rental request received. Keep reference ${saved}. The travel team will verify the vehicle and rate with the provider and follow up by email.` };
  } catch {
    return { values, error: "The request couldn’t be saved. Try again shortly." };
  }
}
