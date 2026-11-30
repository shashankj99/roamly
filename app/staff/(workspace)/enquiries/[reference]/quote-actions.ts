"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isCalendarDate, todayInNepal } from "@/app/_components/travel-dates";
import { quoteCurrencies, type QuoteFields, type QuoteFormState } from "@/app/_components/quote-terms";
import { markPackageQuoteShared, readQuoteEmailDetails, saveStaffPackageQuote } from "@/app/_data/package-quotes";
import { sendAgencyMail } from "@/app/_data/mailer";
import { agencySiteOrigin } from "@/app/_data/site-settings";
import type { SubmissionState } from "@/app/_components/submission-form";
import { requireStaff } from "@/app/_data/staff-session";
import { normalizeQueueSearch } from "@/app/staff/enquiry-status";

function readField(form: FormData, name: string, max: number) {
  const value = form.get(name);
  return typeof value === "string" ? value.trim().slice(0, max + 1) : "";
}

function refreshEnquiry(reference: string, returnSearch: string, anchor: "quotation" | "activity"): never {
  const path = `/staff/enquiries/${reference}`;
  revalidatePath(path);
  revalidatePath("/staff/enquiries");
  redirect(`${path}${normalizeQueueSearch(returnSearch)}#${anchor}`);
}

export async function saveQuote(
  reference: string,
  returnSearch: string,
  expectedRevision: number,
  _previous: QuoteFormState,
  form: FormData,
): Promise<QuoteFormState> {
  await requireStaff();
  if (!/^ENQ-[A-F\d]{16}$/.test(reference) || !Number.isSafeInteger(expectedRevision) || expectedRevision < 0) {
    return { message: "This quote couldn’t be saved. Reopen the enquiry and try again." };
  }

  const fields: QuoteFields = {
    departure: readField(form, "departure", 10),
    returnDate: readField(form, "returnDate", 10),
    validUntil: readField(form, "validUntil", 10),
    travellers: readField(form, "travellers", 2),
    currency: readField(form, "currency", 3),
    total: readField(form, "total", 12),
    inclusions: readField(form, "inclusions", 2000),
    terms: readField(form, "terms", 2000),
  };
  const failure = { fields, attempt: randomUUID() };
  const today = todayInNepal();
  const errors: QuoteFormState["errors"] = {};
  if (!isCalendarDate(fields.departure) || fields.departure < today) {
    errors.departure = "Enter today’s date or a future departure.";
  }
  if (!isCalendarDate(fields.returnDate) || fields.returnDate < fields.departure) {
    errors.returnDate = "Enter a date on or after departure.";
  }
  if (!isCalendarDate(fields.validUntil) || fields.validUntil < today || fields.validUntil > fields.departure) {
    errors.validUntil = "Enter a date between today and departure.";
  }
  const travellers = Number(fields.travellers);
  if (!/^\d{1,2}$/.test(fields.travellers) || travellers < 1 || travellers > 99) {
    errors.travellers = "Enter a whole number from 1 to 99.";
  }
  const currency = quoteCurrencies.find((item) => item === fields.currency);
  if (!currency) errors.currency = "Choose USD or NPR.";
  const amount = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(fields.total);
  const totalMinor = amount ? Number(amount[1]) * 100 + Number((amount[2] ?? "").padEnd(2, "0")) : 0;
  if (totalMinor < 1) errors.total = "Enter a positive total with up to two decimal places.";
  if (!fields.inclusions || fields.inclusions.length > 2000) errors.inclusions = "Describe what is included in up to 2,000 characters.";
  if (!fields.terms || fields.terms.length > 2000) errors.terms = "Enter quote terms in up to 2,000 characters.";
  if (!currency || Object.keys(errors).length) return { ...failure, errors, message: "Check the highlighted quote fields." };

  let saved: boolean;
  try {
    saved = await saveStaffPackageQuote({
      enquiryReference: reference,
      expectedRevision,
      terms: { ...fields, currency, travellers, totalMinor },
      finalize: form.get("intent") === "finalize",
    });
  } catch {
    return { ...failure, message: "The quote couldn’t be saved. Your changes are still here. Try again shortly." };
  }
  if (!saved) return { ...failure, message: "This quote or enquiry changed. Reload to review the latest version before editing." };

  refreshEnquiry(reference, returnSearch, "quotation");
}

export async function recordQuoteShared(
  reference: string,
  returnSearch: string,
): Promise<string> {
  await requireStaff();
  if (!/^ENQ-[A-F\d]{16}$/.test(reference)) return "This enquiry is unavailable.";

  let shared: boolean;
  try {
    shared = await markPackageQuoteShared(reference);
  } catch {
    return "The quote couldn’t be marked as sent. Try again shortly.";
  }
  if (!shared) return "This quote is expired, already recorded as sent, or linked to an enquiry that has changed.";

  refreshEnquiry(reference, returnSearch, "activity");
}


export async function emailTravellerUpdate(
  reference: string, purpose: "quote" | "confirmation",
): Promise<SubmissionState> {
  await requireStaff();
  if (!/^ENQ-[A-F\d]{16}$/.test(reference) || (purpose !== "quote" && purpose !== "confirmation")) return { error: "This enquiry is unavailable." };
  const origin = agencySiteOrigin();
  if (!origin) return { error: "Set the agency website address before emailing booking links." };
  try {
    const recipient = await readQuoteEmailDetails(reference, purpose);
    if (!recipient) return { error: "The enquiry has changed. Reload the page to see its current status." };
    const subject = purpose === "quote" ? `Your Roamly quotation ${recipient.quoteReference}` : `Roamly booking confirmed ${recipient.bookingReference}`;
    const message = purpose === "quote"
      ? `Your quotation for ${recipient.title} is ready. Review the dates, price and terms, then respond at ${origin}/quotes/${recipient.token}.`
      : `Your booking for ${recipient.title} is confirmed. Your booking reference is ${recipient.bookingReference}. Sign in with this email address at ${origin}/account to see your booking and voucher.`;
    if (!await sendAgencyMail(recipient.email, subject, message)) return { error: "The email could not be sent. Check the agency’s Gmail settings and try again." };
    if (purpose === "quote") await markPackageQuoteShared(reference, "email");
    revalidatePath(`/staff/enquiries/${reference}`);
    revalidatePath("/staff/enquiries");
    return { receipt: purpose === "quote" ? "Quotation emailed to the traveller." : "Booking confirmation emailed to the traveller." };
  } catch {
    return { error: "The email update could not be completed. Check the enquiry status before retrying." };
  }
}
