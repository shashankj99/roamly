import "server-only";

import { randomBytes } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { bookingServices, type BookingService, type DirectQuery } from "@/app/_components/direct-search";
import { nepalNow } from "@/app/_components/rental-terms";
import { getCustomer } from "./customer-account";
import { getDatabase, writeTransaction } from "./database";

export type DirectInventory = {
  id: number; service: BookingService; name: string; provider: string; origin: string; destination: string;
  starts_at: string; ends_at: string; variant: string; capacity: number; occupancy: number; unit_minor: number;
  terms: string; published: number; starter_key: string | null;
};
export type DirectBooking = {
  reference: string; email: string; contact_name: string; service: BookingService; title: string; summary: string;
  starts_at: string; ends_at: string; travellers: number; total_minor: number; status: "confirmed" | "cancelled";
  created_at: string; terms: string; cancelled_at: string | null; is_sample: number;
};
type Allocation = { item: DirectInventory; start: string; end: string; units: number };
export type DirectOffer = { title: string; summary: string; start: string; end: string; terms: string; allocations: Allocation[]; total: number; sample: boolean };

export function bookingService(value: unknown): BookingService | null {
  return typeof value === "string" && Object.hasOwn(bookingServices, value) ? value as BookingService : null;
}

function capacityAvailable(db: DatabaseSync, { item, start, end, units }: Allocation) {
  if (item.capacity < units) return false;
  const overlapping = db.prepare(`
    SELECT a.starts_at, a.ends_at, a.units FROM direct_allocations a
    JOIN direct_bookings b ON b.reference = a.booking_reference
    WHERE a.inventory_id = ? AND b.status = 'confirmed' AND a.starts_at < ? AND a.ends_at > ?
  `).all(item.id, end, start) as { starts_at: string; ends_at: string; units: number }[];
  const events = overlapping.flatMap((entry) => [
    { at: entry.starts_at < start ? start : entry.starts_at, delta: entry.units }, { at: entry.ends_at, delta: -entry.units },
  ]).sort((a, b) => a.at.localeCompare(b.at) || a.delta - b.delta);
  let used = units;
  for (const event of events) {
    if (event.at >= end) break;
    used += event.delta;
    if (used > item.capacity) return false;
  }
  return true;
}

function matchingInventory(db: DatabaseSync, service: BookingService, search: DirectQuery, returnLeg = false, id?: number) {
  const from = returnLeg ? search.to : search.from;
  const to = returnLeg ? search.from : search.to;
  const start = returnLeg ? search.end : search.start;
  const dateTime = (value: string) => value.length === 10 ? value + "T00:00" : value;
  const rows = service === "flights" ? db.prepare(`
    SELECT * FROM direct_inventory WHERE service = 'flights' AND published = 1
      AND lower(origin) = lower(?) AND lower(destination) = lower(?) AND variant = ?
      AND substr(starts_at,1,10) = ? AND starts_at >= ? AND (? IS NULL OR id = ?)
    ORDER BY unit_minor, starts_at LIMIT 150
  `).all(from, to, search.cabin, start, nepalNow(), id ?? null, id ?? null)
    : db.prepare(`
    SELECT * FROM direct_inventory WHERE service = ? AND published = 1
      AND (? = '' OR lower(origin) = lower(?)) AND lower(destination) = lower(?)
      AND starts_at <= ? AND ends_at >= ? AND occupancy >= ? AND (? IS NULL OR id = ?)
    ORDER BY unit_minor, name LIMIT 150
  `).all(service, from, from, to, dateTime(start), dateTime(search.end),
      service === "hotels" ? Math.ceil((search.adults + search.children) / search.rooms) : search.adults, id ?? null, id ?? null);

  return (rows as DirectInventory[]).map((item): Allocation => ({
    item, start: service === "flights" ? item.starts_at : dateTime(start),
    end: service === "flights" ? item.ends_at : dateTime(search.end),
    units: service === "flights" ? search.adults : service === "hotels" ? search.rooms : 1,
  })).filter((item) => capacityAvailable(db, item));
}

function makeOffer(service: BookingService, first: Allocation, second?: Allocation): DirectOffer | null {
  const item = first.item;
  const sample = Boolean(item.starter_key);
  if (second && sample !== Boolean(second.item.starter_key)) return null;
  const days = Math.ceil((Date.parse(first.end + ":00+05:45") - Date.parse(first.start + ":00+05:45")) / 86_400_000);
  const units = service === "flights" ? first.units : first.units * days;
  const total = units * item.unit_minor + (second ? second.units * second.item.unit_minor : 0);
  if (!Number.isSafeInteger(total) || total < 1000 || total > 99_999_999_999 || (second && second.start < first.end)) return null;
  const area = item.origin ? `${item.origin} → ${item.destination}` : item.destination;
  const title = second ? `${item.name} / ${second.item.name}` : item.name;
  const describe = ({ item, start }: Allocation) => [item.provider, start.replace("T", " ")].filter(Boolean).join(" · ");
  const summary = second ? `${area} · Outbound: ${describe(first)} · Return: ${describe(second)}` : [area, item.provider, item.variant].filter(Boolean).join(" · ");
  return { title, summary, start: first.start, end: second?.end ?? first.end, sample,
    terms: second ? `Outbound: ${item.terms}\nReturn: ${second.item.terms}` : item.terms, total, allocations: second ? [first, second] : [first] };
}

export function readDirectOffers(service: BookingService, search: DirectQuery, selection?: number[]) {
  const db = getDatabase();
  const outbound = matchingInventory(db, service, search, false, selection?.[0]);
  if (service === "flights" && search.journey === "round") {
    if (selection && selection.length !== 2) return [];
    const returning = matchingInventory(db, service, search, true, selection?.[1]);
    return outbound.flatMap((first) => returning.map((second) => makeOffer(service, first, second)))
      .filter((offer): offer is DirectOffer => Boolean(offer)).sort((a, b) => a.total - b.total).slice(0, 60);
  }
  if (selection && selection.length !== 1) return [];
  return outbound.map((first) => makeOffer(service, first)).filter((offer): offer is DirectOffer => Boolean(offer)).slice(0, 60);
}

export function readSelections(value: unknown) {
  if (typeof value !== "string" || !/^\d{1,12}(?:,\d{1,12})?$/.test(value)) return null;
  return value.split(",").map(Number);
}

export async function reserveDirectOffer(service: BookingService, search: DirectQuery, selection: number[], name: string, expected: number, submission: string) {
  const customer = await getCustomer();
  if (!customer) return null;
  return writeTransaction((db) => {
    const duplicate = db.prepare("SELECT reference FROM direct_bookings WHERE submission_id = ? AND email = ?").get(submission, customer.email);
    if (duplicate) return String(duplicate.reference);
    const offer = readDirectOffers(service, search, selection)[0];
    if (!offer || offer.total !== expected) return null;
    const reference = `DIR-${randomBytes(8).toString("hex").toUpperCase()}`;
    db.prepare(`
      INSERT INTO direct_bookings (reference, email, contact_name, service, title, summary, starts_at, ends_at, travellers, total_minor, status, created_at, terms, submission_id, is_sample)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed', ?, ?, ?, ?)
    `).run(reference, customer.email, name, service, offer.title, offer.summary, offer.start, offer.end, search.adults + search.children,
      offer.total, new Date().toISOString(), offer.terms, submission, Number(offer.sample));
    const allocate = db.prepare("INSERT INTO direct_allocations (booking_reference, inventory_id, starts_at, ends_at, units) VALUES (?, ?, ?, ?, ?)");
    for (const allocation of offer.allocations) allocate.run(reference, allocation.item.id, allocation.start, allocation.end, allocation.units);
    return reference;
  });
}
