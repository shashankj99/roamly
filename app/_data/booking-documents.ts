import "server-only";

import type { DatabaseSync } from "node:sqlite";
import { getDatabase, writeTransaction } from "./database";
import { getCustomer } from "./customer-account";
import { getStaff } from "./staff-session";

export type DocumentKind = "invoice" | "traveller-document";
type Booking = { email: string; status: string };
type Access = { staffId: number; customerId?: never } | { staffId?: never; customerId: number; email: string };

export function documentsEnabled() {
  return process.env.ROAMLY_BOOKING_DOCUMENTS === "enabled";
}

export function isBookingReference(reference: string) {
  return /^(?:BKG|RNB|DIR)-[A-F0-9]{16}$/.test(reference);
}

export function isDocumentKind(kind: string): kind is DocumentKind {
  return kind === "invoice" || kind === "traveller-document";
}

async function authenticate(scope: "staff" | "customer"): Promise<Access | null> {
  if (!documentsEnabled()) return null;
  if (scope === "staff") {
    const staff = await getStaff();
    return staff?.canManageBookings && !staff.isAgent ? { staffId: staff.id } : null;
  }
  const customer = await getCustomer();
  return customer ? { customerId: customer.id, email: customer.email } : null;
}

function accessibleBooking(db: DatabaseSync, reference: string, access: Access) {
  if (!isBookingReference(reference)) return null;
  if (access.staffId !== undefined && !db.prepare(
    "SELECT 1 FROM staff_users WHERE id = ? AND disabled_at IS NULL AND is_agent = 0 AND can_manage_bookings = 1",
  ).get(access.staffId)) return null;
  const booking = (reference.startsWith("BKG-") ? db.prepare(`
    SELECT lower(e.contact_email) AS email, e.status FROM package_bookings b JOIN package_enquiries e ON e.id = b.enquiry_id
    WHERE b.reference = ?
  `).get(reference) : reference.startsWith("DIR-") ? db.prepare("SELECT email, status FROM direct_bookings WHERE reference = ? AND is_sample = 0").get(reference) : db.prepare(`
    SELECT lower(email) AS email, status FROM rental_requests WHERE booking_reference = ?
  `).get(reference)) as Booking | undefined;
  if (!booking || (access.customerId !== undefined && booking.email !== access.email)) return null;
  return booking;
}

export async function readBookingDocuments(reference: string, scope: "staff" | "customer") {
  const access = await authenticate(scope);
  if (!access) return null;
  const db = getDatabase();
  const booking = accessibleBooking(db, reference, access);
  if (!booking) return null;
  const files = db.prepare("SELECT kind, updated_at FROM booking_documents WHERE booking_reference = ? ORDER BY kind")
    .all(reference) as { kind: DocumentKind; updated_at: string }[];
  const requested = Boolean(db.prepare("SELECT 1 FROM booking_document_requests WHERE booking_reference = ?").get(reference));
  return { files, requested, confirmed: booking.status === "confirmed" };
}

export async function downloadBookingDocument(reference: string, kind: DocumentKind, scope: "staff" | "customer") {
  const access = await authenticate(scope);
  const db = access && getDatabase();
  const file = db && accessibleBooking(db, reference, access) && db.prepare(
    "SELECT contents FROM booking_documents WHERE booking_reference = ? AND kind = ?",
  ).get(reference, kind);
  const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
  if (!file || !(file.contents instanceof Uint8Array)) return new Response(null, { status: 404, headers });
  return new Response(Uint8Array.from(file.contents), {
    headers: {
      ...headers,
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${reference}-${kind}.pdf"`,
    },
  });
}

export async function updateBookingDocument(
  reference: string, scope: "staff" | "customer",
  update: { action: "request" | "close-request" } | { action: "remove"; kind: DocumentKind } | { action: "upload"; kind: DocumentKind; file: File },
) {
  const access = await authenticate(scope);
  if (!access) return "This booking is unavailable.";
  let contents: Uint8Array | null = null;
  if (update.action === "upload") {
    if (!(update.file instanceof File) || update.file.size < 5 || update.file.size > 768 * 1024) return "Choose a PDF of up to 768 KB.";
    contents = new Uint8Array(await update.file.arrayBuffer());
    if (new TextDecoder().decode(contents.subarray(0, 5)) !== "%PDF-") return "Choose a PDF file.";
  }
  return writeTransaction((db) => {
    const booking = accessibleBooking(db, reference, access);
    if (!booking) return "This booking is unavailable.";
    if (update.action === "request" || update.action === "close-request") {
      if (access.staffId === undefined) return "This document request is unavailable.";
      if (update.action === "close-request") {
        db.prepare("DELETE FROM booking_document_requests WHERE booking_reference = ?").run(reference);
      } else {
        if (booking.status !== "confirmed") return "Documents can be requested for confirmed bookings.";
        db.prepare(`
          INSERT INTO booking_document_requests (booking_reference, staff_id, requested_at)
          VALUES (?, ?, ?) ON CONFLICT (booking_reference) DO NOTHING
        `).run(reference, access.staffId, new Date().toISOString());
      }
    } else if (update.action === "remove") {
      if (access.customerId !== undefined && update.kind === "invoice") return "This invoice is managed by the agency.";
      db.prepare("DELETE FROM booking_documents WHERE booking_reference = ? AND kind = ?").run(reference, update.kind);
    } else if (update.action === "upload" && contents) {
      if (update.kind === "invoice" && access.staffId === undefined) return "This invoice is managed by the agency.";
      if (update.kind === "traveller-document" && (access.customerId === undefined || booking.status !== "confirmed" ||
        !db.prepare("SELECT 1 FROM booking_document_requests WHERE booking_reference = ?").get(reference))) {
        return "This booking does not have an open request for a document.";
      }
      db.prepare(`
        INSERT INTO booking_documents (booking_reference, kind, contents, updated_at, staff_id, customer_id)
        VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (booking_reference, kind) DO UPDATE SET
          contents = excluded.contents, updated_at = excluded.updated_at, staff_id = excluded.staff_id, customer_id = excluded.customer_id
      `).run(reference, update.kind, contents, new Date().toISOString(), access.staffId ?? null, access.customerId ?? null);
    }
    return null;
  });
}
