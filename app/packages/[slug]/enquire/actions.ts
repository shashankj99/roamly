"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { trips } from "../../../_components/trips";
import { savePackageEnquiry } from "../../../_data/package-enquiries";
import { enquiryLimits, todayInNepal, type EnquiryFields, type EnquiryState } from "./enquiry-fields";

function readText(formData: FormData, key: string, limit: number) {
  const field = formData.get(key);
  return typeof field === "string" ? field.trim().slice(0, limit + 1) : "";
}

function isCalendarDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export async function submitPackageEnquiry(
  slug: string,
  _previous: EnquiryState,
  formData: FormData,
): Promise<EnquiryState> {
  const fields: EnquiryFields = {
    name: readText(formData, "name", enquiryLimits.name),
    email: readText(formData, "email", enquiryLimits.email),
    preferredDate: readText(formData, "preferredDate", 10),
    travellers: readText(formData, "travellers", 2),
    message: readText(formData, "message", enquiryLimits.message),
  };

  const submissionId = formData.get("submissionId");
  const verifiedId = typeof submissionId === "string"
    && /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/.test(submissionId)
    ? submissionId
    : null;
  const failure = {
    submissionId: verifiedId ?? randomUUID(),
    revision: randomUUID(),
    fields,
  } as const;

  if (!trips.some((trip) => trip.slug === slug)) {
    return { ...failure, message: "This travel package is unavailable. Choose a package from the catalogue." };
  }

  const errors: Partial<Record<keyof EnquiryFields, string>> = {};
  if (!fields.name || fields.name.length > enquiryLimits.name) {
    errors.name = `Enter your name using up to ${enquiryLimits.name} characters.`;
  }
  if (fields.email.length > enquiryLimits.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(fields.email)) {
    errors.email = "Enter an email address where we can reach you.";
  }
  const travellers = Number(fields.travellers);
  if (!/^\d{1,2}$/.test(fields.travellers) || travellers < 1 || travellers > enquiryLimits.travellers) {
    errors.travellers = `Enter a whole number from 1 to ${enquiryLimits.travellers}.`;
  }
  if (fields.preferredDate && (!isCalendarDate(fields.preferredDate) || fields.preferredDate < todayInNepal())) {
    errors.preferredDate = "Enter today’s date or a future date, or leave this blank if your dates are flexible.";
  }
  if (fields.message.length > enquiryLimits.message) {
    errors.message = `Keep your message to ${enquiryLimits.message} characters or fewer.`;
  }

  if (Object.keys(errors).length) return { ...failure, errors, message: "Check the highlighted fields and try again." };
  if (!verifiedId) return { ...failure, message: "Your form has been refreshed. Please try sending your enquiry again." };

  let reference: string | null;
  try {
    reference = savePackageEnquiry({
      submissionId: verifiedId,
      packageSlug: slug,
      name: fields.name,
      email: fields.email,
      preferredDate: fields.preferredDate || null,
      travellers,
      message: fields.message || null,
    });
  } catch {
    console.error("Package enquiry database write failed.");
    return { ...failure, message: "We couldn’t save your enquiry. Your details are still here. Please try again." };
  }

  if (reference) redirect(`/packages/${slug}/enquire?ref=${reference}#enquiry-receipt-heading`);

  return {
    ...failure,
    submissionId: randomUUID(),
    message: "An enquiry was already sent from this form. Send again to create a separate enquiry with these details.",
  };
}
