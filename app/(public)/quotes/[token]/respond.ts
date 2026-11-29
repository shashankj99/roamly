"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { recordTravellerQuoteResponse } from "@/app/_data/package-quotes";

export async function requestToProceed(token: string, _previous: string, form: FormData): Promise<string> {
  const input = form.get("email");
  const email = typeof input === "string" ? input.trim().toLowerCase() : "";
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email)) {
    return "Enter the email address you used for the enquiry.";
  }

  let received: boolean;
  try {
    received = recordTravellerQuoteResponse(token, email);
  } catch {
    return "We couldn’t save your response. Try again shortly.";
  }
  if (!received) return "We couldn’t record your response. Check the email address and that the quote is still open.";

  const path = `/quotes/${token}`;
  revalidatePath(path);
  revalidatePath("/staff/enquiries");
  revalidatePath("/staff/enquiries/[reference]", "page");
  redirect(`${path}#quote-response`);
}
