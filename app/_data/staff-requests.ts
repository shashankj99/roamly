import "server-only";

import { randomBytes } from "node:crypto";
import type { QuoteCurrency } from "@/app/_components/quote-terms";
import { nepalNow, rentalStatuses } from "@/app/_components/rental-terms";
import { getDatabase, writeTransaction } from "./database";
import { requireStaff } from "./staff-session";

type ContactRequest = {
  id: number;
  reference: string;
  topic: string;
  name: string;
  email: string;
  message: string;
  created_at: string;
  handled_at: string | null;
  handled_by_name: string | null;
};

type RentalRequest = {
  id: number;
  reference: string;
  provider: string;
  vehicle: string;
  pickup: string;
  dropoff: string;
  currency: QuoteCurrency;
  daily_minor: number;
  rate_on_request: number;
  terms: string;
  starts_at: string;
  ends_at: string;
  name: string;
  email: string;
  message: string;
  created_at: string;
  status: keyof typeof rentalStatuses;
  quote_minor: number | null;
  quote_terms: string | null;
  booking_reference: string | null;
};

type Entry = {
  reference: string;
  kind: "contact" | "rental";
  name: string;
  topic: string;
  created_at: string;
  status: string;
};
type Event = { id: number; staff_name: string; status: keyof typeof rentalStatuses | "cancelled"; note: string | null; created_at: string };

export async function readStaffRequests(kind: string, page: number, query: string) {
  const staff = await requireStaff();
  const db = getDatabase();
  const source = `
    SELECT reference, 'contact' as kind, name, email, topic, created_at,
      CASE WHEN handled_at IS NULL THEN 'open' ELSE 'handled' END AS status FROM contact_requests
    UNION ALL
    SELECT reference, 'rental', name, email, vehicle, created_at, status FROM rental_requests
  `;
  const predicate = kind === "rental" || kind === "contact" ? kind : "";
  const term = query.toLowerCase();
  const filter = `WHERE (? = '' OR kind = ?) AND (instr(lower(reference), ?) > 0 OR instr(lower(name), ?) > 0 OR instr(lower(email), ?) > 0 OR instr(lower(topic), ?) > 0)`;
  const count = Number(db.prepare(`
    SELECT count(*) AS count FROM (${source}) ${filter}
  `).get(predicate, predicate, term, term, term, term)?.count ?? 0);
  const size = 25;
  const pages = Math.max(1, Math.ceil(count / size));
  const current = Math.min(pages, page);
  const entries = db.prepare(`
    SELECT * FROM (${source}) ${filter}
    ORDER BY created_at DESC, reference DESC LIMIT ? OFFSET ?
  `).all(predicate, predicate, term, term, term, term, size, (current - 1) * size) as Entry[];
  return { staff, entries, count, pages, current };
}

export async function readStaffRequest(reference: string) {
  const staff = await requireStaff();
  const db = getDatabase();
  if (/^REQ-[A-F\d]{16}$/.test(reference)) {
    const request = db.prepare(`
      SELECT r.id, r.reference, r.topic, r.name, r.email, r.message, r.created_at, r.handled_at,
        s.name AS handled_by_name FROM contact_requests AS r LEFT JOIN staff_users AS s ON s.id = r.handled_by
      WHERE r.reference = ?
    `).get(reference) as ContactRequest | undefined;
    return request ? { kind: "contact" as const, request, staff } : null;
  }
  if (!/^RNT-[A-F\d]{16}$/.test(reference)) return null;
  const request = db.prepare("SELECT * FROM rental_requests WHERE reference = ?").get(reference) as RentalRequest | undefined;
  if (!request) return null;
  const events = db.prepare(`
    SELECT e.id, s.name AS staff_name, e.status, e.note, e.created_at
    FROM rental_request_events AS e JOIN staff_users AS s ON s.id = e.staff_id WHERE e.request_id = ?
    ORDER BY e.id DESC
  `).all(request.id) as Event[];
  return { kind: "rental" as const, request, staff, events };
}

export async function finishContactRequest(reference: string) {
  const staff = await requireStaff();
  return Boolean(getDatabase().prepare(`
    UPDATE contact_requests SET handled_by = ?, handled_at = ? WHERE reference = ? AND handled_at IS NULL
  `).run(staff.id, new Date().toISOString(), reference).changes);
}

type RentalChange = { kind: "quoted"; amount: number; terms: string; provider: string } | { kind: "confirmed" | "closed" | "cancelled"; note: string };

export async function changeRentalRequest(reference: string, change: RentalChange) {
  const staff = await requireStaff();
  return writeTransaction((db) => {
    const request = db.prepare("SELECT id, status, starts_at, quote_minor, rate_on_request FROM rental_requests WHERE reference = ?").get(reference);
    if (!request) return "unavailable";
    const now = new Date().toISOString();
    if (change.kind === "quoted") {
      if (request.status !== "requested") return "unavailable";
      if (request.rate_on_request && !change.provider) return "provider_required";
      if (String(request.starts_at) < nepalNow()) return "past";
      db.prepare(`
        UPDATE rental_requests SET status = 'quoted', quote_minor = ?, quote_terms = ?, provider = COALESCE(NULLIF(?, ''), provider) WHERE id = ?
      `).run(change.amount, change.terms, change.provider, request.id);
    } else if (change.kind === "confirmed") {
      const allowed = db.prepare("SELECT 1 FROM staff_users WHERE id = ? AND disabled_at IS NULL AND can_confirm_bookings = 1").get(staff.id);
      if (!allowed) return "forbidden";
      if (request.status !== "quoted" || !request.quote_minor) return "unavailable";
      if (String(request.starts_at) < nepalNow()) return "past";
      db.prepare("UPDATE rental_requests SET status = 'confirmed', booking_reference = ? WHERE id = ?")
        .run(`RNB-${randomBytes(8).toString("hex").toUpperCase()}`, request.id);
    } else if (change.kind === "cancelled") {
      const allowed = db.prepare("SELECT 1 FROM staff_users WHERE id = ? AND disabled_at IS NULL AND can_manage_bookings = 1").get(staff.id);
      if (!allowed) return "forbidden";
      if (request.status !== "confirmed") return "unavailable";
      db.prepare("UPDATE rental_requests SET status = 'closed' WHERE id = ?").run(request.id);
    } else {
      if (request.status !== "requested" && request.status !== "quoted") return "unavailable";
      db.prepare("UPDATE rental_requests SET status = 'closed' WHERE id = ?").run(request.id);
    }
    const note = change.kind === "quoted" ? "Provider and rate checked. Quote shared with traveller." : change.note;
    db.prepare(`
      INSERT INTO rental_request_events (request_id, staff_id, status, note, created_at) VALUES (?, ?, ?, ?, ?)
    `).run(request.id, staff.id, change.kind, note, now);
    return "saved";
  });
}
