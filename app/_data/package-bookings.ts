import "server-only";

import { randomBytes } from "node:crypto";
import type { QuoteTerms } from "@/app/_components/quote-terms";
import { todayInNepal } from "@/app/_components/travel-dates";
import { getDatabase, writeTransaction } from "./database";
import { requireStaff } from "./staff-session";

type BookingListEntry = Pick<QuoteTerms, "departure" | "currency" | "totalMinor"> & {
  reference: string;
  requestReference: string;
  contactName: string;
  title: string;
  confirmedAt: string;
  status: string;
  kind: "package" | "rental" | "direct";
  travellers: number | null;
  sandboxPayment: string | null;
  is_sample: number;
};

const pageSize = 25;

export async function readStaffBookings({ query, page, status }: { query: string; page: number; status: "confirmed" | "cancelled" | null }) {
  const staff = await requireStaff();
  const database = getDatabase();
  const bookings = `
    WITH bookings AS (
      SELECT b.reference, e.reference AS requestReference, e.contact_name AS contactName, e.contact_email AS email,
        q.package_title AS title, q.departure, q.traveller_count AS travellers,
        q.currency, q.total_minor AS totalMinor, b.confirmed_at AS confirmedAt, e.status, 'package' AS kind, 0 AS is_sample
      FROM package_bookings AS b JOIN package_quotes AS q ON q.enquiry_id = b.enquiry_id
      JOIN package_enquiries AS e ON e.id = b.enquiry_id
      UNION ALL
      SELECT r.booking_reference, r.reference, r.name, r.email, r.vehicle, r.starts_at, NULL,
        r.currency, r.quote_minor,
        (SELECT max(ev.created_at) FROM rental_request_events AS ev WHERE ev.request_id = r.id AND ev.status = 'confirmed'),
        CASE WHEN r.status = 'closed' THEN 'cancelled' ELSE r.status END, 'rental', 0
      FROM rental_requests AS r WHERE r.booking_reference IS NOT NULL
      UNION ALL
      SELECT reference, reference, contact_name, email, title, starts_at, travellers,
        'NPR', total_minor, created_at, status, 'direct', is_sample FROM direct_bookings
    )
  `;
  const matching = `FROM bookings WHERE ($status IS NULL OR status = $status) AND (
    $term = '' OR instr(lower(reference), $term) > 0 OR instr(lower(contactName), $term) > 0
    OR instr(lower(email), $term) > 0 OR instr(lower(title), $term) > 0
  )`;
  const filters = { $term: query.toLowerCase(), $status: status };
  const count = Number(database.prepare(`${bookings} SELECT count(*) AS count ${matching}`).get(filters)?.count ?? 0);
  const lastPage = Math.max(1, Math.ceil(count / pageSize));
  const currentPage = Math.min(page, lastPage);
  const entries = database.prepare(`
    ${bookings} SELECT bookings.*, (SELECT (CASE gateway WHEN 'esewa' THEN 'eSewa' WHEN 'fonepay' THEN 'Fonepay' ELSE 'Khalti' END) || ' sandbox · ' || provider_status FROM khalti_checkouts WHERE booking_reference = bookings.reference AND state IN ('open', 'completed', 'review')) AS sandboxPayment ${matching} ORDER BY confirmedAt DESC, reference DESC LIMIT ? OFFSET ?
  `).all(filters, pageSize, (currentPage - 1) * pageSize) as BookingListEntry[];

  return { staff, entries, count, currentPage, lastPage };
}

export async function confirmPackageBooking(enquiryReference: string) {
  const staff = await requireStaff();
  if (!staff.canConfirmBookings) return "forbidden";

  return writeTransaction((database) => {
    const allowed = database.prepare(`
      SELECT 1 FROM staff_users WHERE id = ? AND can_confirm_bookings = 1 AND disabled_at IS NULL
    `).get(staff.id);
    if (!allowed) return "forbidden";

    const enquiry = database.prepare(`
      SELECT e.id, e.status, q.departure, b.reference AS booking_reference
      FROM package_enquiries AS e JOIN package_quotes AS q ON q.enquiry_id = e.id
      LEFT JOIN package_bookings AS b ON b.enquiry_id = e.id
      WHERE e.reference = ? AND q.accepted_at IS NOT NULL
    `).get(enquiryReference);
    if (enquiry?.status === "confirmed" && enquiry.booking_reference) return "confirmed";
    if (!enquiry || enquiry.status !== "pending_confirmation") return "unavailable";
    if (String(enquiry.departure) < todayInNepal()) return "past_departure";

    const reference = `BKG-${randomBytes(8).toString("hex").toUpperCase()}`;
    database.prepare(`
      INSERT INTO package_bookings (enquiry_id, reference, confirmed_by, confirmed_at) VALUES (?, ?, ?, ?)
    `).run(enquiry.id, reference, staff.id, new Date().toISOString());
    database.prepare("UPDATE package_enquiries SET status = 'confirmed' WHERE id = ?").run(enquiry.id);
    database.prepare(`
      INSERT INTO package_enquiry_events (enquiry_id, staff_id, status, note)
      VALUES (?, ?, 'confirmed', ?)
    `).run(enquiry.id, staff.id, `Availability checked and booking ${reference} confirmed.`);

    return "confirmed";
  });
}
