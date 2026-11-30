"use server";

import { redirect } from "next/navigation";
import type { SubmissionState } from "@/app/_components/submission-form";
import { readDirectSearch } from "@/app/_components/direct-search";
import { bookingService, readSelections, reserveDirectOffer } from "@/app/_data/direct-booking";

export async function confirmDirectBooking(serviceName: string, query: Record<string, string>, selectionString: string, expected: number, submission: string, _previous: SubmissionState, form: FormData): Promise<SubmissionState> {
  const service = bookingService(serviceName);
  const selection = readSelections(selectionString);
  const name = String(form.get("name") ?? "").trim().slice(0, 121);
  const values = { name, accept: String(form.get("accept") ?? "") };
  if (!service || !selection || !Number.isSafeInteger(expected) || !/^[a-f\d-]{36}$/i.test(submission)) return { error: "Open the booking from search results again." };
  if (!name || name.length > 120 || values.accept !== "yes") return { values, error: "Enter the lead traveller’s name and accept the booking terms." };
  const { search, errors } = readDirectSearch(service, query);
  if (errors.length) return { values, error: errors[0] };
  const reference = await reserveDirectOffer(service, search, selection, name, expected, submission);
  if (!reference) return { values, error: "The price or availability changed. Search again to choose an available option." };
  redirect(`/account/${reference}/checkout`);
}
