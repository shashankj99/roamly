"use server";

import { redirect } from "next/navigation";
import { bookingServices } from "@/app/_components/direct-search";
import type { SubmissionState } from "@/app/_components/submission-form";
import { getCustomer } from "@/app/_data/customer-account";
import { SabreError } from "@/app/_data/sabre-client";
import type { SabreService } from "@/app/_data/sabre-offers";
import { bookSabreRun, cancelSabreRun, priceSabreRun, readSabreRun, readSabreSearch, startSabreRun } from "@/app/_data/sabre-sandbox";

export async function runCustomerSabreAction(service: SabreService, action: "search" | "price" | "book" | "cancel",
  _state: SubmissionState, form: FormData): Promise<SubmissionState> {
  if (service !== "flights" && service !== "hotels") return { error: "Choose flights or hotels." };
  const field = (name: string) => String(form.get(name) ?? "").trim();
  const id = field("id");
  const path = `${bookingServices[service].href}?inventory=sabre`;
  const validId = /^[a-f0-9-]{36}$/.test(id);
  const customer = await getCustomer();
  if (!customer?.sitewide) {
    const next = validId ? `${path}&run=${id}` : path;
    redirect(`/account?${new URLSearchParams({ next })}`);
  }
  const owner = { customerId: customer.id };

  if (action === "search") {
    const values = { origin: field("origin").slice(0, 3), destination: field("destination").slice(0, 3),
      start: field("start").slice(0, 10), end: field("end").slice(0, 10) };
    let runId: string;
    try {
      runId = await startSabreRun(owner, readSabreSearch(service, form));
    } catch (error) {
      if (error instanceof SabreError) return { error: error.message, values };
      throw error;
    }
    redirect(`${path}&run=${runId}`);
  }

  const version = field("version");
  if (!validId || !/^\d{1,9}$/.test(version) || readSabreRun(owner, id)?.service !== service) {
    return { error: "This test reservation is unavailable. Open Sabre search and try again." };
  }

  try {
    if (action === "price") {
      const selection = field("selection");
      if (!/^\d$/.test(selection)) return { error: "Select an offer." };
      await priceSabreRun(owner, id, Number(version), Number(selection));
    } else if (action === "book") {
      await bookSabreRun(owner, id, Number(version));
    } else if (action === "cancel") {
      await cancelSabreRun(owner, id, Number(version));
    } else {
      return { error: "Choose a reservation action." };
    }
  } catch (error) {
    if (!(error instanceof SabreError)) throw error;
    if (action === "book" || action === "cancel") {
      const state = readSabreRun(owner, id)?.state;
      if (state === "booking" || state === "cancelling") redirect(`${path}&run=${id}`);
    }
    return { error: error.message };
  }
  redirect(`${path}&run=${id}`);
}
