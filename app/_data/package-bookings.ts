import "server-only";

import { randomBytes } from "node:crypto";
import type { QuoteTerms } from "@/app/_components/quote-terms";
import { todayInNepal } from "@/app/_components/travel-dates";
import { getDatabase, writeTransaction } from "./database";
import { requireStaff } from "./staff-session";

type BookingListEntry = Pick<QuoteTerms, "departure" | "travellers" | "currency" | "totalMinor"> & {
  reference: string;
  enquiryReference: string;
  contactName: string;
  packageTitle: string;
  confirmedAt: string;
  status: string;
};

const pageSize = 25;

export async function readStaffPackageBookings({ query, page, status }: { query: string; page: number; status: "confirmed" | "cancelled" | null }) {
  const staff = await requireStaff();
  const database = getDatabase();
  const matchingBookings = `
    FROM package_bookings AS b
    JOIN package_quotes AS q ON q.enquiry_id = b.enquiry_id
    JOIN package_enquiries AS e ON e.id = b.enquiry_id
    WHERE ($status IS NULL OR e.status = $status) AND (
      $term = '' OR instr(lower(b.reference), $term) > 0 OR instr(lower(e.contact_name), $term) > 0
      OR instr(lower(e.contact_email), $term) > 0 OR instr(lower(q.package_title), $term) > 0
    )
  `;
  const filters = { $term: query.toLowerCase(), $status: status };
  const count = Number(database.prepare(`SELECT count(*) AS count ${matchingBookings}`).get(filters)?.count ?? 0);
  const lastPage = Math.max(1, Math.ceil(count / pageSize));
  const currentPage = Math.min(page, lastPage);
  const entries = database.prepare(`
    SELECT b.reference, e.reference AS enquiryReference, e.contact_name AS contactName,
      q.package_title AS packageTitle, q.departure, q.traveller_count AS travellers,
      q.currency, q.total_minor AS totalMinor, b.confirmed_at AS confirmedAt, e.status
    ${matchingBookings}
    ORDER BY b.confirmed_at DESC, b.enquiry_id DESC LIMIT ? OFFSET ?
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
