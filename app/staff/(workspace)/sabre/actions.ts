"use server";

import { notFound, redirect } from "next/navigation";
import { SabreError } from "@/app/_data/sabre-client";
import { bookSabreRun, cancelSabreRun, priceSabreRun, readSabreSearch, startSabreRun } from "@/app/_data/sabre-sandbox";
import { requireStaff } from "@/app/_data/staff-session";

export async function runSabreAction(_previous: string, form: FormData): Promise<string> {
  const staff = await requireStaff();
  if (!staff.isAdmin) notFound();
  const field = (name: string) => String(form.get(name) ?? "").trim();
  let id = field("id");
  const action = field("action");
  const version = Number(field("version"));
  try {
    if (action === "search") {
      const service = field("service");
      if (service !== "flights" && service !== "hotels") return "Choose flights or hotels.";
      id = await startSabreRun({ staffId: staff.id }, readSabreSearch(service, form));
    } else {
      if (!/^[a-f0-9-]{36}$/.test(id)) return "Reload the sandbox and try again.";
      if (!Number.isSafeInteger(version) || version < 0 || !field("version")) return "Reload the sandbox and try again.";
      if (action === "price") {
        const selection = Number(field("selection"));
        if (!Number.isInteger(selection) || selection < 0 || selection > 9 || !field("selection")) return "Select an offer.";
        await priceSabreRun({ staffId: staff.id }, id, version, selection);
      } else if (action === "book") {
        await bookSabreRun({ staffId: staff.id }, id, version);
      } else if (action === "cancel") {
        await cancelSabreRun({ staffId: staff.id }, id, version);
      } else {
        return "Choose a sandbox action.";
      }
    }
  } catch (error) {
    if (error instanceof SabreError && (action === "search" || action === "price")) return error.message;
    if (error instanceof SabreError && (action === "book" || action === "cancel")) {
      redirect(`/staff/sabre?run=${id}&issue=1`);
    }
    throw error;
  }
  redirect(`/staff/sabre?run=${id}`);
}
