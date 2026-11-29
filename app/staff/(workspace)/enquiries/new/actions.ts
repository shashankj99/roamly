"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isManualEnquirySource, type EnquiryState } from "@/app/_components/enquiry-fields";
import { readEnquirySubmission } from "@/app/_components/parse-enquiry";
import { trips } from "@/app/_components/trips";
import { savePackageEnquiry } from "@/app/_data/package-enquiries";
import { requireStaff } from "@/app/_data/staff-session";

export type ManualEnquiryState = EnquiryState & {
  packageSlug: string;
  source: string;
  packageError?: string;
  sourceError?: string;
};

export async function createManualEnquiry(_previous: ManualEnquiryState, formData: FormData): Promise<ManualEnquiryState> {
  const staff = await requireStaff();
  const { verifiedId, failure, errors, travellers } = readEnquirySubmission(formData);
  const { fields } = failure;
  const packageSlug = String(formData.get("packageSlug") ?? "").slice(0, 100);
  const source = String(formData.get("source") ?? "").slice(0, 20);
  const state = { ...failure, packageSlug, source };
  const packageError = trips.some((trip) => trip.slug === packageSlug) ? undefined : "Choose a package.";
  const validSource = isManualEnquirySource(source);
  if (errors.name) errors.name = "Enter the traveller’s full name.";
  if (errors.email) errors.email = "Enter the traveller’s email address. They’ll use it to respond to the quote.";
  if (packageError || !validSource || Object.keys(errors).length) {
    return {
      ...state, errors, packageError, sourceError: validSource ? undefined : "Choose how the request was received.",
      message: "Check the highlighted fields and try again.",
    };
  }
  if (!verifiedId) return { ...state, message: "The form has been refreshed. Please try saving again." };

  let reference: string | null;
  try {
    reference = savePackageEnquiry({
      submissionId: verifiedId,
      packageSlug,
      name: fields.name,
      email: fields.email,
      preferredDate: fields.preferredDate || null,
      travellers,
      message: fields.message || null,
    }, { source, staffId: staff.id });
  } catch {
    console.error("Manual package enquiry database write failed.");
    return { ...state, message: "The enquiry couldn’t be saved. Your details are still here. Please try again." };
  }

  if (!reference) {
    return { ...state, submissionId: randomUUID(), message: "An enquiry was already saved from this form. Save again to create a separate enquiry." };
  }
  revalidatePath("/staff/enquiries");
  redirect(`/staff/enquiries/${reference}#activity`);
}
