"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { markStaffEnquiryContacted } from "@/app/_data/staff-enquiries";
import { clearStaffSession, requireStaff } from "@/app/_data/staff-session";
import { queueSearch, readQueueFilters } from "@/app/staff/enquiry-status";

export async function signOutStaff() {
  await clearStaffSession();
  redirect("/staff/sign-in");
}

export async function contactEnquiry(reference: string, returnSearch: string, _previous: string, form: FormData): Promise<string> {
  await requireStaff();
  const note = form.get("note");
  if (!/^ENQ-[A-F0-9]{16}$/.test(reference) || typeof note !== "string" || note.length > 500) {
    return "Keep the contact note to 500 characters or fewer and try again.";
  }

  let changed: boolean;
  try {
    changed = await markStaffEnquiryContacted(reference, note.trim() || null);
  } catch {
    return "The enquiry couldn’t be updated. Try again shortly.";
  }

  const path = `/staff/enquiries/${reference}`;
  revalidatePath("/staff/enquiries");
  revalidatePath(path);
  if (!changed) return "The status has already changed. Refresh for the latest activity.";
  const params = new URLSearchParams(typeof returnSearch === "string" ? returnSearch.slice(0, 1250) : "");
  const filters = readQueueFilters({ q: params.get("q"), status: params.get("status"), page: params.get("page") });
  redirect(`${path}${queueSearch(filters)}#activity`);
}
