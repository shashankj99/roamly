"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { confirmPackageBooking } from "@/app/_data/package-bookings";
import { requireStaff } from "@/app/_data/staff-session";
import { normalizeQueueSearch } from "@/app/staff/enquiry-status";

const permissionError = "Your account doesn’t have booking confirmation access.";

export async function confirmBooking(
  reference: string, returnSearch: string, _previous: string, form: FormData,
): Promise<string> {
  const staff = await requireStaff();
  if (!staff.canConfirmBookings) return permissionError;
  if (!/^ENQ-[A-F\d]{16}$/.test(reference)) return "This enquiry is unavailable.";
  if (form.get("availability") !== "verified") return "Verify availability for the quoted trip before confirming.";

  let result: Awaited<ReturnType<typeof confirmPackageBooking>>;
  try {
    result = await confirmPackageBooking(reference);
  } catch {
    return "The booking couldn’t be confirmed. Try again shortly.";
  }

  if (result === "forbidden") return permissionError;
  if (result === "past_departure") return "The quoted departure has passed. Contact the traveller before proceeding.";
  if (result === "unavailable") return "This enquiry is no longer pending confirmation. Review its latest activity.";

  const path = `/staff/enquiries/${reference}`;
  revalidatePath(path);
  revalidatePath("/staff/enquiries");
  revalidatePath("/staff/bookings");
  revalidatePath("/quotes/[token]", "page");
  redirect(`${path}${normalizeQueueSearch(returnSearch)}#quotation`);
}
