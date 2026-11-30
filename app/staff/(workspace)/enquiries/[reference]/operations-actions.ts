"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { SubmissionState } from "@/app/_components/submission-form";
import { isCalendarDate, todayInNepal } from "@/app/_components/travel-dates";
import { assignPackageEnquiry, closePackageEnquiry, recordBookingPayment, recordOfflineAcceptance, updateBookingCommission } from "@/app/_data/booking-operations";
import { requireStaff } from "@/app/_data/staff-session";
import { normalizeQueueSearch } from "@/app/staff/enquiry-status";

const failure = "The booking couldn’t be updated. Try again shortly.";
const forbidden = "Your staff account does not have booking management access.";

function refreshBooking(reference: string, returnSearch: string): never {
  const path = `/staff/enquiries/${reference}`;
  revalidatePath(path);
  revalidatePath("/staff/enquiries");
  revalidatePath("/staff/bookings");
  revalidatePath("/staff/dashboard");
  revalidatePath("/staff/assignments");
  revalidatePath("/quotes/[token]", "page");
  redirect(`${path}${normalizeQueueSearch(returnSearch)}#booking-operations`);
}

export async function changeAssignment(reference: string, returnSearch: string, _state: SubmissionState, form: FormData): Promise<SubmissionState> {
  const staff = await requireStaff();
  if (!staff.canManageBookings) return { error: forbidden };
  const assignee = form.get("assignee");
  if (!/^ENQ-[A-F\d]{16}$/.test(reference) || typeof assignee !== "string" || !/^(?:|[1-9]\d{0,14})$/.test(assignee)) {
    return { error: "Choose an active staff member or agent or leave the request unassigned." };
  }
  let result;
  try { result = await assignPackageEnquiry(reference, assignee ? Number(assignee) : null); } catch { return { error: failure }; }
  if (result === "forbidden") return { error: forbidden };
  if (result !== "saved") return { error: "The enquiry or selected assignee is no longer available." };
  refreshBooking(reference, returnSearch);
}

export async function logOfflineAcceptance(reference: string, returnSearch: string, _state: SubmissionState, form: FormData): Promise<SubmissionState> {
  const staff = await requireStaff();
  if (!staff.canManageBookings) return { error: forbidden };
  const note = String(form.get("note") ?? "").trim().slice(0, 1001);
  if (!/^ENQ-[A-F\d]{16}$/.test(reference)) return { error: "This enquiry is unavailable." };
  if (!note || note.length > 1000) return {
    values: { note }, errors: { note: "Describe how and when the traveller accepted the quote, using up to 1,000 characters." },
    error: "Check the highlighted field.",
  };
  let result;
  try { result = await recordOfflineAcceptance(reference, note); } catch { return { values: { note }, error: failure }; }
  if (result === "forbidden") return { error: forbidden };
  if (result !== "saved") return { error: "The quote is no longer awaiting acceptance or its validity date has passed." };
  refreshBooking(reference, returnSearch);
}

export async function closeBooking(
  reference: string, returnSearch: string, outcome: "rejected" | "cancelled", _state: SubmissionState, form: FormData,
): Promise<SubmissionState> {
  const staff = await requireStaff();
  if (!staff.canManageBookings) return { error: forbidden };
  if (!/^ENQ-[A-F\d]{16}$/.test(reference) || (outcome !== "rejected" && outcome !== "cancelled")) return { error: "This enquiry is unavailable." };
  const reason = String(form.get("reason") ?? "").trim().slice(0, 1001);
  if (!reason || reason.length > 1000) {
    return { values: { reason }, errors: { reason: "Enter an internal reason using up to 1,000 characters." }, error: "Check the highlighted field." };
  }
  let result;
  try { result = await closePackageEnquiry(reference, outcome, reason); } catch { return { values: { reason }, error: failure }; }
  if (result === "forbidden") return { error: forbidden };
  if (result !== "saved") return { error: "The enquiry status has changed. Reload it for the latest status." };
  refreshBooking(reference, returnSearch);
}

export async function logPayment(reference: string, returnSearch: string, _state: SubmissionState, form: FormData): Promise<SubmissionState> {
  const staff = await requireStaff();
  if (!staff.canManageBookings) return { error: forbidden };
  if (!/^ENQ-[A-F\d]{16}$/.test(reference)) return { error: "This booking is unavailable." };
  const id = form.get("entryId");
  const kind = String(form.get("kind") ?? "").slice(0, 15);
  const price = String(form.get("amount") ?? "").trim().slice(0, 15);
  const method = String(form.get("method") ?? "").trim().slice(0, 101);
  const date = String(form.get("date") ?? "").slice(0, 11);
  const amount = Math.round(Number(price) * 100);
  const values = { kind, amount: price, method, date };
  const errors: Record<string, string> = {};
  const validKind = kind === "payment" || kind === "refund";
  if (!validKind) errors.kind = "Choose payment or refund.";
  if (!/^\d{1,9}(?:\.\d{1,2})?$/.test(price) || amount < 1) errors.amount = "Enter a positive amount with up to two decimal places.";
  if (!method || method.length > 100) errors.method = "Enter the payment method or external reference using up to 100 characters.";
  if (!isCalendarDate(date) || date > todayInNepal()) errors.date = "Enter a payment date that has already occurred.";
  if (Object.keys(errors).length || !validKind) return { values, errors, error: "Check the highlighted fields." };
  if (typeof id !== "string" || !/^[a-f\d-]{36}$/.test(id)) return { values, error: "Reload the form and try again." };
  let result;
  try { result = await recordBookingPayment(reference, { id, kind, amount, method, date }); } catch { return { values, error: failure }; }
  if (result === "forbidden") return { error: forbidden };
  if (result === "over_limit") return { values, error: kind === "payment" ? "The amount exceeds the outstanding balance." : "The refund exceeds the recorded balance received." };
  if (result === "duplicate") return { values, error: "This form already recorded an entry. Reload it to record another." };
  if (result !== "saved") return { values, error: "The booking is no longer eligible for this entry." };
  refreshBooking(reference, returnSearch);
}

export async function logCommission(
  reference: string, returnSearch: string, assignedId: number | null, _state: SubmissionState, form: FormData,
): Promise<SubmissionState> {
  const staff = await requireStaff();
  if (!staff.canManageBookings) return { error: forbidden };
  if (!/^ENQ-[A-F\d]{16}$/.test(reference)) return { error: "This booking is unavailable." };
  const note = String(form.get("note") ?? "").trim().slice(0, 1001);
  const price = String(form.get("amount") ?? "").trim().slice(0, 15);
  const amount = Math.round(Number(price) * 100);
  const action = assignedId ? "record" : form.get("outcome");
  const values = { note, amount: price };
  if (!note || note.length > 1000) return { values, error: "Enter an approval or settlement reference using up to 1,000 characters." };
  let change: Parameters<typeof updateBookingCommission>[1];
  if (action === "record" && assignedId) {
    if (!/^\d{1,9}(?:\.\d{1,2})?$/.test(price) || amount < 1) return { values, error: "Enter an approved amount with up to two decimal places." };
    change = { action, amount, agentId: assignedId, note };
  } else if (action === "paid" || action === "void") {
    change = { action, note };
  } else {
    return { values, error: "Choose the commission outcome." };
  }
  let result;
  try { result = await updateBookingCommission(reference, change); } catch { return { values, error: failure }; }
  if (result === "forbidden") return { error: forbidden };
  if (result !== "saved") return { values, error: "The booking or commission changed. Reload it before trying again." };
  refreshBooking(reference, returnSearch);
}
