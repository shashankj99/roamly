"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { demoService, searchDemo } from "@/app/_components/demo-search";
import type { QuoteCurrency } from "@/app/_components/quote-terms";
import type { SubmissionState } from "@/app/_components/submission-form";
import { demoBrowserCookie, isDemoToken, reserveDemoBooking } from "@/app/_data/demo-bookings";
import { validContactEmail } from "@/app/_data/site-settings";

type Checkout = {
  service: string;
  offerId: string;
  query: string;
  total: number;
  currency: QuoteCurrency;
  submissionId: string;
  browserToken: string;
};

export async function confirmDemoBooking(checkout: Checkout, _previous: SubmissionState, form: FormData): Promise<SubmissionState> {
  const field = (name: string, max: number) => {
    const value = form.get(name);
    return typeof value === "string" ? value.trim().slice(0, max + 1) : "";
  };
  const name = field("name", 120);
  const email = field("email", 254).toLowerCase();
  const values = { name, email };
  const errors: Record<string, string> = {};
  if (!name || name.length > 120) errors.name = "Enter a name of up to 120 characters.";
  if (!validContactEmail(email)) errors.email = "Enter a valid email address.";
  if (Object.keys(errors).length) return { values, errors, error: "Check your contact details." };

  const service = demoService(checkout.service);
  if (!service || !isDemoToken(checkout.browserToken)) return { values, error: "Reopen checkout and try again." };
  const search = searchDemo(service, Object.fromEntries(new URLSearchParams(checkout.query)));
  if (search.errors.length) return { values, error: search.errors[0] };

  const cookieStore = await cookies();
  const cookieToken = cookieStore.get(demoBrowserCookie)?.value;
  const token = isDemoToken(cookieToken) ? cookieToken : checkout.browserToken;
  let receipt: string;
  try {
    const result = reserveDemoBooking({
      service, search: search.values, offerId: checkout.offerId,
      expectedMinor: checkout.total, expectedCurrency: checkout.currency,
      submissionId: checkout.submissionId, browserToken: token, name, email,
    });
    if (!result.receipt) return { values, error: result.error };
    receipt = result.receipt;
  } catch {
    return { values, error: "We couldn’t save the demo booking. Try again shortly." };
  }

  cookieStore.set(demoBrowserCookie, token, { httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 30, secure: process.env.NODE_ENV === "production", path: "/" });
  redirect(`/demo/bookings/${receipt}`);
}
