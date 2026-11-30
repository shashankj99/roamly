import "server-only";

import type { DatabaseSync } from "node:sqlite";
import type { QuoteCurrency } from "@/app/_components/quote-terms";
import { todayInNepal } from "@/app/_components/travel-dates";
import { getDatabase, writeTransaction } from "./database";
import { requireStaff } from "./staff-session";

function canManage(db: DatabaseSync, staffId: number) {
  return Boolean(db.prepare("SELECT 1 FROM staff_users WHERE id = ? AND disabled_at IS NULL AND can_manage_bookings = 1").get(staffId));
}

export async function readBookingAssignees() {
  const staff = await requireStaff();
  if (!staff.canManageBookings) return [];
  return getDatabase().prepare("SELECT id, name, is_agent FROM staff_users WHERE disabled_at IS NULL ORDER BY name, id")
    .all() as { id: number; name: string; is_agent: number }[];
}

export async function assignPackageEnquiry(reference: string, assignedId: number | null) {
  const staff = await requireStaff();
  return writeTransaction((db) => {
    if (!canManage(db, staff.id)) return "forbidden";
    const enquiry = db.prepare("SELECT id, assigned_staff_id FROM package_enquiries WHERE reference = ?").get(reference);
    if (!enquiry) return "unavailable";
    if (enquiry.assigned_staff_id === assignedId) return "saved";
    const assignee = assignedId === null ? null : db.prepare("SELECT name FROM staff_users WHERE id = ? AND disabled_at IS NULL").get(assignedId);
    if (assignedId !== null && !assignee) return "unavailable";
    db.prepare("UPDATE package_enquiries SET assigned_staff_id = ? WHERE id = ?").run(assignedId, enquiry.id);
    db.prepare("INSERT INTO package_enquiry_events (enquiry_id, staff_id, status, note) VALUES (?, ?, 'assignment', ?)")
      .run(enquiry.id, staff.id, assignee ? `Assigned to ${assignee.name}.` : "Cleared the staff assignment.");
    return "saved";
  });
}

export async function recordOfflineAcceptance(reference: string, note: string) {
  const staff = await requireStaff();
  return writeTransaction((db) => {
    if (!canManage(db, staff.id)) return "forbidden";
    const quote = db.prepare(`
      UPDATE package_quotes SET accepted_at = ?
      WHERE shared_at IS NOT NULL AND accepted_at IS NULL AND valid_until >= ?
        AND enquiry_id = (SELECT id FROM package_enquiries WHERE reference = ? AND status = 'quotation_sent')
      RETURNING enquiry_id
    `).get(new Date().toISOString(), todayInNepal(), reference);
    if (!quote) return "unavailable";
    db.prepare("UPDATE package_enquiries SET status = 'pending_confirmation' WHERE id = ?").run(quote.enquiry_id);
    db.prepare("INSERT INTO package_enquiry_events (enquiry_id, staff_id, status, note) VALUES (?, ?, 'pending_confirmation', ?)")
      .run(quote.enquiry_id, staff.id, `Recorded traveller acceptance outside Roamly. ${note}`);
    return "saved";
  });
}

export async function closePackageEnquiry(reference: string, outcome: "rejected" | "cancelled", reason: string) {
  const staff = await requireStaff();
  return writeTransaction((db) => {
    if (!canManage(db, staff.id)) return "forbidden";
    const current = outcome === "cancelled" ? "confirmed" : "pending_confirmation";
    const changed = db.prepare("UPDATE package_enquiries SET status = ? WHERE reference = ? AND status = ? RETURNING id")
      .get(outcome, reference, current);
    if (!changed) return "unavailable";
    db.prepare("INSERT INTO package_enquiry_events (enquiry_id, staff_id, status, note) VALUES (?, ?, ?, ?)")
      .run(changed.id, staff.id, outcome, reason);
    return "saved";
  });
}

type Payment = {
  id: number;
  amount_minor: number;
  kind: "payment" | "refund";
  method: string;
  occurred_on: string;
  staff_name: string;
};

export async function readBookingPayments(enquiryId: number) {
  const staff = await requireStaff();
  if (!staff.canManageBookings) return null;
  const db = getDatabase();
  const quote = db.prepare(`
    SELECT q.total_minor, q.currency FROM package_quotes AS q JOIN package_bookings AS b ON b.enquiry_id = q.enquiry_id
    WHERE q.enquiry_id = ?
  `).get(enquiryId) as { total_minor: number; currency: QuoteCurrency } | undefined;
  if (!quote) return null;
  const entries = db.prepare(`
    SELECT p.id, p.amount_minor, p.kind, p.method, p.occurred_on, s.name AS staff_name
    FROM booking_payments AS p JOIN staff_users AS s ON s.id = p.staff_id WHERE p.enquiry_id = ?
    ORDER BY p.occurred_on DESC, p.id DESC
  `).all(enquiryId) as Payment[];
  const received = entries.reduce((total, payment) => total + (payment.kind === "payment" ? payment.amount_minor : -payment.amount_minor), 0);
  return { entries, received, due: quote.total_minor - received, currency: quote.currency };
}

export async function recordBookingPayment(reference: string, entry: {
  id: string; kind: Payment["kind"]; amount: number; method: string; date: string;
}) {
  const staff = await requireStaff();
  return writeTransaction((db) => {
    if (!canManage(db, staff.id)) return "forbidden";
    const booking = db.prepare(`
      SELECT e.id, e.status, q.total_minor FROM package_enquiries AS e
      JOIN package_bookings AS b ON b.enquiry_id = e.id JOIN package_quotes AS q ON q.enquiry_id = e.id
      WHERE e.reference = ?
    `).get(reference);
    if (!booking) return "unavailable";
    const existing = db.prepare("SELECT * FROM booking_payments WHERE entry_id = ?").get(entry.id);
    if (existing) {
      return existing.enquiry_id === booking.id && existing.kind === entry.kind && existing.amount_minor === entry.amount
        && existing.method === entry.method && existing.occurred_on === entry.date && existing.staff_id === staff.id ? "saved" : "duplicate";
    }
    if (entry.kind === "payment" && booking.status !== "confirmed") return "unavailable";
    const received = Number(db.prepare(`
      SELECT COALESCE(SUM(CASE WHEN kind = 'payment' THEN amount_minor ELSE -amount_minor END), 0) AS net
      FROM booking_payments WHERE enquiry_id = ?
    `).get(booking.id)?.net ?? 0);
    const limit = entry.kind === "refund" ? received : Number(booking.total_minor) - received;
    if (entry.amount > limit) return "over_limit";
    db.prepare(`
      INSERT INTO booking_payments (enquiry_id, entry_id, kind, amount_minor, method, occurred_on, staff_id, recorded_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(booking.id, entry.id, entry.kind, entry.amount, entry.method, entry.date, staff.id, new Date().toISOString());
    return "saved";
  });
}

type Commission = {
  agent_name: string; amount_minor: number; status: "pending" | "paid" | "void"; note: string; settlement_note: string | null;
};

export async function readBookingCommission(enquiryId: number) {
  const staff = await requireStaff();
  if (!staff.canManageBookings) return null;
  return getDatabase().prepare(`
    SELECT c.amount_minor, c.status, c.note, c.settlement_note, a.name AS agent_name
    FROM booking_commissions c JOIN staff_users a ON a.id = c.agent_id WHERE c.enquiry_id = ?
  `).get(enquiryId) as Commission | undefined;
}

export async function updateBookingCommission(reference: string, change:
  { action: "record"; amount: number; agentId: number; note: string } | { action: "paid" | "void"; note: string },
) {
  const staff = await requireStaff();
  return writeTransaction((db) => {
    if (!canManage(db, staff.id)) return "forbidden";
    const booking = db.prepare(`
      SELECT e.id, e.status, e.assigned_staff_id
      FROM package_bookings b JOIN package_enquiries e ON e.id = b.enquiry_id WHERE e.reference = ?
    `).get(reference);
    if (!booking) return "unavailable";
    const now = new Date().toISOString();
    if (change.action === "record") {
      if (booking.status !== "confirmed" || booking.assigned_staff_id !== change.agentId || !db.prepare(
        "SELECT 1 FROM staff_users WHERE id = ? AND disabled_at IS NULL AND is_agent = 1",
      ).get(change.agentId)) return "unavailable";
      const saved = db.prepare(`
        INSERT INTO booking_commissions (enquiry_id, agent_id, amount_minor, recorded_by, recorded_at, note)
        VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (enquiry_id) DO NOTHING
      `).run(booking.id, change.agentId, change.amount, staff.id, now, change.note);
      return saved.changes ? "saved" : "unavailable";
    }
    const saved = db.prepare(`
      UPDATE booking_commissions SET status = ?, settlement_note = ?, settled_by = ?, settled_at = ?
      WHERE enquiry_id = ? AND status = 'pending'
    `).run(change.action, change.note, staff.id, now, booking.id);
    return saved.changes ? "saved" : "unavailable";
  });
}
