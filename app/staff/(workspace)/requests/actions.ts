"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { changeRentalRequest, finishContactRequest } from "@/app/_data/staff-requests";
import { requireStaff } from "@/app/_data/staff-session";
import type { SubmissionState } from "@/app/_components/submission-form";

function refreshRequest(reference: string): never {
  revalidatePath("/staff/requests");
  revalidatePath("/staff/dashboard");
  revalidatePath("/staff/bookings");
  revalidatePath("/account");
  revalidatePath(`/staff/requests/${reference}`);
  redirect(`/staff/requests/${reference}`);
}

export async function markRequestHandled(reference: string): Promise<SubmissionState> {
  await requireStaff();
  if (!/^REQ-[A-F\d]{16}$/.test(reference)) return { error: "This request is unavailable." };
  try {
    await finishContactRequest(reference);
  } catch {
    return { error: "The request couldn’t be updated. Try again shortly." };
  }
  refreshRequest(reference);
}

export async function updateRentalRequest(
  reference: string, kind: "quoted" | "confirmed" | "closed" | "cancelled", _state: SubmissionState, form: FormData,
): Promise<SubmissionState> {
  await requireStaff();
  if (!/^RNT-[A-F\d]{16}$/.test(reference)) return { error: "This rental request is unavailable." };
  const note = String(form.get("note") ?? "").trim().slice(0, 1001);
  const price = String(form.get("amount") ?? "").trim().slice(0, 15);
  const terms = String(form.get("terms") ?? "").trim().slice(0, 2001);
  const provider = String(form.get("provider") ?? "").trim().slice(0, 121);
  const values = { amount: price, terms, provider, note, verified: form.get("verified") === "yes" ? "yes" : "" };
  const errors: Record<string, string> = {};
  const minor = Math.round(Number(price) * 100);
  if (kind === "quoted") {
    if (provider.length > 120) errors.provider = "Use up to 120 characters for the provider.";
    if (!/^\d{1,9}(?:\.\d{1,2})?$/.test(price) || minor < 1) errors.amount = "Enter the quoted total, using up to two decimal places.";
    if (!terms || terms.length > 2000) errors.terms = "Enter the agreed terms and inclusions using up to 2,000 characters.";
  } else if (!note || note.length > 1000) {
    errors.note = "Enter a note using up to 1,000 characters.";
  }
  if ((kind === "quoted" || kind === "confirmed") && !values.verified) errors.verified = "Confirm the required check before continuing.";
  if (Object.keys(errors).length) return { values, errors, error: "Check the highlighted fields." };

  let result;
  try {
    if (kind === "quoted") result = await changeRentalRequest(reference, { kind, amount: minor, terms, provider });
    else if (kind === "confirmed" || kind === "closed" || kind === "cancelled") result = await changeRentalRequest(reference, { kind, note });
  } catch {
    return { values, error: "The rental request couldn’t be updated. Try again shortly." };
  }
  if (result === "forbidden") return { values, error: "Your staff account does not have permission for this booking action." };
  if (result === "provider_required") return { values, errors: { provider: "Enter the confirmed provider." }, error: "Enter the operator listed on the quote." };
  if (result === "past") return { values, error: "The requested pickup time has passed." };
  if (result !== "saved") return { values, error: "This request has changed. Reload it for the latest status." };
  refreshRequest(reference);
}
