"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cabins, validLocalDateTime, type BookingService } from "@/app/_components/direct-search";
import type { SubmissionState } from "@/app/_components/submission-form";
import { writeTransaction } from "@/app/_data/database";
import { bookingService } from "@/app/_data/direct-booking";
import { requireStaff } from "@/app/_data/staff-session";

export async function saveInventory(service: BookingService, existing: number | null, _previous: SubmissionState, form: FormData): Promise<SubmissionState> {
  const staff = await requireStaff();
  if (!staff.canManageSite || !bookingService(service)) return { error: "Your account does not have permission to manage inventory." };
  const value = (key: string) => String(form.get(key) ?? "").trim();
  const name = value("name"), provider = value("provider"), terms = value("terms");
  const origin = service === "hotels" ? "" : value("origin");
  const destination = value("destination");
  const starts = value("starts"), ends = value("ends");
  const variant = value("variant");
  const seats = service === "flights" ? 1 : Number(value("occupancy"));
  const capacity = Number(value("capacity"));
  const amount = /^\d{1,9}(?:\.\d{1,2})?$/.test(value("price")) ? Math.round(Number(value("price")) * 100) : 0;
  const published = Number(value("visibility") === "published");
  const values = Object.fromEntries(["name", "provider", "terms", "origin", "destination", "starts", "ends", "variant", "occupancy", "capacity", "price", "visibility"].map((key) => [key, value(key)]));
  if (!name || name.length > 140 || provider.length > 120 || !terms || terms.length > 2000) return { values, error: "Enter the listing name and booking terms and check the supplier name length." };
  if (!destination || destination.length > 100 || (service !== "hotels" && (!origin || origin.length > 100))) return { values, error: "Enter valid locations." };
  if (service === "flights" && (!/^[A-Z]{3}$/.test(origin) || !/^[A-Z]{3}$/.test(destination) || origin === destination || !Object.hasOwn(cabins, variant))) {
    return { values, error: "Enter different three-letter airport codes and select a cabin." };
  }
  if (!validLocalDateTime(starts) || !validLocalDateTime(ends) || starts >= ends || (service === "hotels" && (!starts.endsWith("T00:00") || !ends.endsWith("T00:00")))) {
    return { values, error: service === "hotels" ? "Enter the availability dates at 00:00 Nepal time." : "Enter an end date and time after the start." };
  }
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 1000 || !Number.isInteger(seats) || seats < 1 || seats > 70 || amount < 1000 || amount > 99_999_999_999 || variant.length > 100) {
    return { values, error: "Check capacity, occupancy and rate. The minimum rate is NPR 10." };
  }

  const result = writeTransaction((db) => {
    if (!db.prepare("SELECT 1 FROM staff_users WHERE id = ? AND disabled_at IS NULL AND can_manage_site = 1").get(staff.id)) return "denied";
    const data = [name, provider, origin, destination, starts, ends, variant, capacity, seats, amount, terms, published] as const;
    const record = existing === null ? undefined : db.prepare(`
      SELECT origin, destination, starts_at, ends_at, capacity, occupancy, variant, starter_key
      FROM direct_inventory WHERE id = ? AND service = ?
    `).get(existing, service);
    if (existing !== null && !record) return "denied";
    if (!record?.starter_key && !provider) return "provider";
    if (!record?.starter_key && published && value("verified") !== "yes") return "verify";
    if (existing === null) {
      db.prepare(`
        INSERT INTO direct_inventory (name, provider, origin, destination, starts_at, ends_at, variant, capacity, occupancy, unit_minor, terms, published, service)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(...data, service);
      return "saved";
    }
    if (!record) return "denied";
    const allocated = db.prepare(`
      SELECT 1 FROM direct_allocations a JOIN direct_bookings b ON b.reference = a.booking_reference
      WHERE a.inventory_id = ? AND b.status = 'confirmed' LIMIT 1
    `).get(existing);
    if (allocated && (record.origin !== origin || record.destination !== destination || record.starts_at !== starts || record.ends_at !== ends ||
      record.occupancy !== seats || capacity < Number(record.capacity) || record.variant !== variant)) return "allocated";
    db.prepare(`
      UPDATE direct_inventory SET name = ?, provider = ?, origin = ?, destination = ?, starts_at = ?, ends_at = ?, variant = ?,
        capacity = ?, occupancy = ?, unit_minor = ?, terms = ?, published = ? WHERE id = ? AND service = ?
    `).run(...data, existing, service);
    return "saved";
  });

  if (result === "provider") return { values, error: "Enter the supplier name." };
  if (result === "verify") return { values, error: "Confirm that the agency has verified and can sell this inventory." };
  if (result === "allocated") return { values, error: "This listing has confirmed reservations. Dates, locations, capacity reductions and room or cabin changes require a new listing." };
  if (result !== "saved") return { values, error: "The listing could not be saved." };
  revalidatePath("/", "layout");
  redirect(`/staff/inventory?service=${service}&saved=1`);
}
