import "server-only";

import { randomUUID } from "node:crypto";
import { enquiryLimits, type EnquiryFields } from "./enquiry-fields";
import { isCalendarDate, todayInNepal } from "./travel-dates";

function readText(formData: FormData, key: string, limit: number) {
  const field = formData.get(key);
  return typeof field === "string" ? field.trim().slice(0, limit + 1) : "";
}

export function readEnquirySubmission(formData: FormData) {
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

  return { verifiedId, failure, errors, travellers };
}
