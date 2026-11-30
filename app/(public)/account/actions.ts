"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { bookingReturnPath } from "@/app/_components/direct-search";
import type { SubmissionState } from "@/app/_components/submission-form";
import { clearCustomerSession, sendCustomerCode, updateCustomerName, verifyCustomerCode } from "@/app/_data/customer-account";
import { validContactEmail } from "@/app/_data/site-settings";

function emailFrom(form: FormData) {
  return String(form.get("email") ?? "").trim().toLowerCase().slice(0, 255);
}

export async function requestCode(_state: SubmissionState, form: FormData): Promise<SubmissionState> {
  const email = emailFrom(form);
  const values = { email };
  if (!validContactEmail(email)) return { values, errors: { email: "Enter a valid email address." }, error: "Check the highlighted field." };
  try {
    const result = await sendCustomerCode(email);
    if (result === "sent") return { values, receipt: "Your code is valid for 10 minutes." };
    if (result === "limited") return { values, error: "Please wait before requesting another code." };
  } catch {
    // Return a retryable message without exposing delivery details.
  }
  return { values, error: "The sign-in code could not be sent. Try again shortly." };
}

export async function signInCustomer(_state: SubmissionState, form: FormData): Promise<SubmissionState> {
  const email = emailFrom(form);
  const code = String(form.get("code") ?? "").trim().slice(0, 9);
  if (!validContactEmail(email) || !/^\d{8}$/.test(code)) {
    return { values: { email }, error: "Enter your email address and the eight-digit code." };
  }
  try {
    if (!await verifyCustomerCode(email, code)) return { values: { email }, error: "That code is invalid or has expired. Request a new code if needed." };
  } catch {
    return { values: { email }, error: "Sign-in is temporarily unavailable. Try again shortly." };
  }
  redirect(bookingReturnPath(form.get("next")) ?? "/account");
}

export async function updateProfile(_state: SubmissionState, form: FormData): Promise<SubmissionState> {
  const name = String(form.get("name") ?? "").trim().slice(0, 121);
  if (!name || name.length > 120) return { values: { name }, errors: { name: "Enter a name using up to 120 characters." }, error: "Check the highlighted field." };
  if (!await updateCustomerName(name)) return { error: "Sign in to update your profile." };
  revalidatePath("/account");
  return { receipt: "Profile saved." };
}

export async function signOutCustomer() {
  await clearCustomerSession();
  redirect("/account");
}
