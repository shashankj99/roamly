"use server";

import { redirect } from "next/navigation";
import type { SubmissionState } from "@/app/_components/submission-form";
import { isBookingReference } from "@/app/_data/booking-documents";
import { beginSandboxCheckout, refreshCustomerSandbox } from "@/app/_data/khalti";

import type { Gateway } from "@/app/_data/sandbox-gateways";

export async function openCheckout(reference: string, gateway: Gateway): Promise<SubmissionState> {
  let result;
  try {
    result = await beginSandboxCheckout(reference, gateway);
  } catch {
    return { error: "Checkout is temporarily unavailable. Try again shortly." };
  }
  if (result.url) redirect(result.url);
  if (result.reload) redirect(`/account/${reference}/checkout`);
  return { error: result.message };
}

export async function refreshCheckout(reference: string) {
  if (!isBookingReference(reference)) redirect("/account");
  await refreshCustomerSandbox(reference);
  redirect(`/account/${reference}/checkout`);
}
