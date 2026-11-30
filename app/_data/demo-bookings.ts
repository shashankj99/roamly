import "server-only";

import { createHash, randomBytes } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import {
  addDays, airportOptions, cabinOptions, daysBetween, demoSearchParams, insuranceRegions, nepalCities,
  optionLabel, stayCities, visaDestinations, type DemoSearch, type DemoService,
} from "@/app/_components/demo-search";
import { quoteDate, type QuoteCurrency } from "@/app/_components/quote-terms";
import { rentalTime } from "@/app/_components/rental-terms";
import { getDatabase, writeTransaction } from "./database";
import { demoInventory, type DemoOffer } from "./demo-inventory";

type Allocation = { pool: string; first: string; last: string; units: number; limit: number };
type DemoPrice = {
  id: string;
  title: string;
  provider: string;
  description: string;
  image?: DemoOffer["image"];
  route: string;
  schedule: string;
  details: string;
  unitMinor: number;
  totalMinor: number;
  currency: QuoteCurrency;
  allocations: Allocation[];
};

function quantity(count: number, label: string) {
  return `${count} ${label}${count === 1 ? "" : "s"}`;
}

function duration(minutes: number) {
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

function priceDemoOffer(service: DemoService, offer: DemoOffer, search: DemoSearch): DemoPrice | null {
  const { from, to, start, end, guests, rooms, children, option } = search;
  const { id, capacity, currency, title, provider, description } = offer;
  const allocate = (key: string, first = start, last = first, units = guests): Allocation =>
    ({ pool: `${service}:${id}:${key}`, first, last, units, limit: capacity });
  const base = { id, title, provider, description, currency, image: offer.image, unitMinor: offer.price * 100 };
  const date = quoteDate(start.slice(0, 10));

  switch (service) {
    case "flights": {
      const outward = from === offer.from && to === offer.to;
      const inward = from === offer.to && to === offer.from;
      if (!outward && !inward) return null;
      const departureTime = outward ? offer.time! : offer.returnTime!;
      const returnTime = outward ? offer.returnTime! : offer.time!;
      if (end === start) {
        const offset = (airport: string) => airport === "BKK" ? 420 : airport === "DEL" ? 330 : 345;
        const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
        if (minutes(departureTime) - offset(from) + offer.minutes! >= minutes(returnTime) - offset(to)) return null;
      }
      const unitMinor = Math.round(base.unitMinor * (option === "business" ? 1.65 : 1));
      return {
        ...base, unitMinor, totalMinor: unitMinor * guests * (end ? 2 : 1),
        route: `${optionLabel(airportOptions, from)} → ${optionLabel(airportOptions, to)}`,
        schedule: `${date} · ${departureTime}${end ? ` · Return ${quoteDate(end)} at ${returnTime}` : ""}`,
        details: `${end ? "Round trip" : "One way"} · ${optionLabel(cabinOptions, option)} · ${duration(offer.minutes!)} · ${quantity(guests, "traveller")}`,
        allocations: [allocate(from), ...(end ? [allocate(to, end)] : [])],
      };
    }
    case "hotels": {
      if (offer.to !== to || guests + children > rooms * offer.partyLimit!) return null;
      const nights = daysBetween(start, end);
      return {
        ...base, totalMinor: base.unitMinor * rooms * nights, route: optionLabel(stayCities, to),
        schedule: `${date} – ${quoteDate(end)}`,
        details: `${quantity(nights, "night")} · ${quantity(rooms, "room")} · ${quantity(guests + children, "guest")}`,
        allocations: [allocate(to, start, addDays(end, -1), rooms)],
      };
    }
    case "rentals": {
      if (guests > offer.partyLimit!) return null;
      const days = Math.ceil((Date.parse(`${end}:00Z`) - Date.parse(`${start}:00Z`)) / 86400000);
      const fee = from === to ? 0 : 150000;
      const lastDay = end.endsWith("T00:00") ? addDays(end.slice(0, 10), -1) : end.slice(0, 10);
      return {
        ...base, totalMinor: base.unitMinor * days + fee,
        route: `${optionLabel(nepalCities, from)} → ${optionLabel(nepalCities, to)}`,
        schedule: `${rentalTime(start)} – ${rentalTime(end)} (Nepal time)`,
        details: `${quantity(days, "day")} · ${quantity(guests, "passenger")}${fee ? " · One-way drop-off fee included" : ""}`,
        allocations: [allocate(from, start.slice(0, 10), lastDay, 1)],
      };
    }
    case "visas":
      return {
        ...base, totalMinor: base.unitMinor * guests, route: optionLabel(visaDestinations, to),
        schedule: `${date} · 11:00 (Nepal time)`, details: quantity(guests, "applicant"),
        allocations: [allocate("appointment")],
      };
    case "insurance": {
      const days = daysBetween(start, end) + 1;
      const unitMinor = to === "domestic" ? Math.round(base.unitMinor * 0.7) : base.unitMinor;
      return {
        ...base, unitMinor, totalMinor: unitMinor * days * guests, route: optionLabel(insuranceRegions, to),
        schedule: `${date} – ${quoteDate(end)}`, details: `${quantity(days, "day")} · ${quantity(guests, "traveller")}`,
        allocations: [],
      };
    }
    case "custom":
      if (option !== "all" && option !== offer.style) return null;
      return {
        ...base, totalMinor: base.unitMinor * guests, route: optionLabel(stayCities, to),
        schedule: `${date} – ${quoteDate(addDays(start, offer.duration! - 1))}`,
        details: quantity(guests, "traveller"), allocations: [allocate(to)],
      };
    case "packages":
      if (search.offer && search.offer !== id) return null;
      return {
        ...base, totalMinor: base.unitMinor * guests, route: offer.to!,
        schedule: `${date} – ${quoteDate(addDays(start, offer.duration! - 1))}`,
        details: quantity(guests, "traveller"), allocations: [allocate("departure")],
      };
  }
}

function remainingUnits(db: DatabaseSync, allocations: Allocation[]) {
  if (!allocations.length) return Infinity;
  const reserved = db.prepare(`
    SELECT COALESCE(MAX(used), 0) AS used FROM (
      SELECT SUM(units) AS used FROM demo_allocations WHERE inventory = ? AND day BETWEEN ? AND ? GROUP BY day
    )
  `);
  return Math.min(...allocations.map(({ pool, first, last, limit, units }) =>
    Math.floor((limit - Number(reserved.get(pool, first, last)?.used)) / units)));
}

export function availableDemoOffers(service: DemoService, search: DemoSearch) {
  const db = getDatabase();
  return demoInventory(service)
    .flatMap((offer) => priceDemoOffer(service, offer, search) ?? [])
    .filter((offer) => remainingUnits(db, offer.allocations) > 0)
    .sort((a, b) => a.totalMinor - b.totalMinor || a.title.localeCompare(b.title));
}

function browserHash(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

type DemoReservation = {
  service: DemoService;
  search: DemoSearch;
  offerId: string;
  expectedMinor: number;
  expectedCurrency: QuoteCurrency;
  submissionId: string;
  browserToken: string;
  name: string;
  email: string;
};

export function reserveDemoBooking(input: DemoReservation) {
  const { service, search, offerId, submissionId, browserToken, name, email } = input;
  const selection = demoSearchParams(service, search).toString();
  const owner = browserHash(browserToken);

  return writeTransaction((db) => {
    const existing = db.prepare(`
      SELECT receipt FROM demo_bookings WHERE submission_id = ? AND browser_hash = ? AND service = ? AND offer_id = ? AND selection = ? AND contact_name = ? AND contact_email = ?
    `).get(submissionId, owner, service, offerId, selection, name, email);
    if (existing) return { receipt: String(existing.receipt) };
    const option = demoInventory(service).find((offer) => offer.id === offerId);
    const offer = option && priceDemoOffer(service, option, search);
    if (!offer || remainingUnits(db, offer.allocations) < 1) return { error: "This option is no longer available for your dates. Go back to see other options." };
    if (offer.totalMinor !== input.expectedMinor || offer.currency !== input.expectedCurrency) return { error: "The price has changed. Reload the booking to review the new total." };

    const reference = `DEMO-${randomBytes(6).toString("hex").toUpperCase()}`;
    const receipt = randomBytes(24).toString("hex");
    const saved = db.prepare(`
      INSERT INTO demo_bookings (submission_id, receipt, reference, browser_hash, service, offer_id, selection, title, provider, route, schedule, details, total_minor, currency, contact_name, contact_email, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (submission_id) DO NOTHING RETURNING id
    `).get(submissionId, receipt, reference, owner, service, offerId, selection, offer.title, offer.provider, offer.route, offer.schedule, offer.details, offer.totalMinor, offer.currency, name, email, new Date().toISOString());
    if (!saved) return { error: "This checkout has already been used. Go back to start another booking." };

    const insert = db.prepare("INSERT INTO demo_allocations (booking_id, inventory, day, units) VALUES (?, ?, ?, ?)");
    for (const { pool, first, last, units } of offer.allocations) {
      for (let date = first; date <= last; date = addDays(date, 1)) insert.run(saved.id, pool, date, units);
    }
    return { receipt };
  });
}

export type DemoBooking = {
  receipt: string;
  reference: string;
  service: DemoService;
  title: string;
  provider: string;
  route: string;
  schedule: string;
  details: string;
  total_minor: number;
  currency: QuoteCurrency;
};

const receiptFields = "receipt, reference, service, title, provider, route, schedule, details, total_minor, currency";

export const demoBrowserCookie = "roamly_demo_trips";

export function isDemoToken(value: string | undefined): value is string {
  return typeof value === "string" && /^[a-f0-9]{48}$/.test(value);
}

export function readDemoBooking(receipt: string, token: string | undefined) {
  if (!isDemoToken(receipt) || !isDemoToken(token)) return undefined;
  return getDatabase().prepare(`SELECT ${receiptFields} FROM demo_bookings WHERE receipt = ? AND browser_hash = ?`)
    .get(receipt, browserHash(token)) as DemoBooking | undefined;
}

export function readDemoBookings(token: string | undefined) {
  if (!isDemoToken(token)) return [];
  return getDatabase().prepare(`SELECT ${receiptFields} FROM demo_bookings WHERE browser_hash = ? ORDER BY id DESC`)
    .all(browserHash(token)) as DemoBooking[];
}
