"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { trips } from "@/app/_components/trips";
import { savePackageEnquiry } from "@/app/_data/package-enquiries";
import type { EnquiryState } from "@/app/_components/enquiry-fields";
import { readEnquirySubmission } from "@/app/_components/parse-enquiry";

export async function submitPackageEnquiry(
  slug: string,
  _previous: EnquiryState,
  formData: FormData,
): Promise<EnquiryState> {
  const { verifiedId, failure, errors, travellers } = readEnquirySubmission(formData);
  const { fields } = failure;

  if (!trips.some((trip) => trip.slug === slug)) {
    return { ...failure, message: "This travel package is unavailable. Choose a package from the catalogue." };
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
