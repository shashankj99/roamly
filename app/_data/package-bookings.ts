import "server-only";

import { randomBytes } from "node:crypto";
import { todayInNepal } from "@/app/_components/travel-dates";
import { writeTransaction } from "./database";
import { requireStaff } from "./staff-session";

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
