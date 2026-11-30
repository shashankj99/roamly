import "server-only";

import { getDatabase, writeTransaction } from "./database";
import { requireStaff } from "./staff-session";
import type { EnquiryStatus } from "@/app/staff/enquiry-status";

const pageSize = 25;

type QueueEntry = {
  reference: string;
  package_slug: string;
  contact_name: string;
  traveller_count: number;
  status: string;
  created_at: string;
};

type QueueResult = QueueEntry & { booking_reference: string | null };

type Enquiry = QueueEntry & {
  id: number;
  contact_email: string;
  preferred_date: string | null;
  message: string | null;
  source: string;
  created_by_name: string | null;
  assigned_staff_id: number | null;
  assigned_staff_name: string | null;
};

type Event = { id: string; name: string; status: string; note: string | null; created_at: string };

export async function readEnquiryQueue({ query, status, page }: { query: string; status: EnquiryStatus | null; page: number }) {
  const staff = await requireStaff();
  const database = getDatabase();
  const predicate = `
    WHERE (? IS NULL OR status = ?)
      AND (? = '' OR instr(lower(contact_name), ?) > 0 OR instr(lower(contact_email), ?) > 0 OR instr(lower(reference), ?) > 0
        OR EXISTS (SELECT 1 FROM package_bookings WHERE enquiry_id = package_enquiries.id AND instr(lower(reference), ?) > 0))
  `;
  const term = query.toLowerCase();
  const bindings = [status, status, term, term, term, term, term];
  const count = Number(database.prepare(`SELECT count(*) AS count FROM package_enquiries ${predicate}`).get(...bindings)?.count ?? 0);
  const lastPage = Math.max(1, Math.ceil(count / pageSize));
  const currentPage = Math.min(page, lastPage);
  const entries = database.prepare(`
    SELECT reference, package_slug, contact_name, traveller_count, status, created_at,
      (SELECT reference FROM package_bookings WHERE enquiry_id = package_enquiries.id) AS booking_reference
    FROM package_enquiries ${predicate}
    ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?
  `).all(...bindings, pageSize, (currentPage - 1) * pageSize) as QueueResult[];

  return { staff, entries, count, currentPage, lastPage };
}

export async function readStaffEnquiry(reference: string) {
  const staff = await requireStaff();
  if (!/^ENQ-[A-F0-9]{16}$/.test(reference)) return null;

  const database = getDatabase();
  const enquiry = database.prepare(`
    SELECT e.id, e.reference, e.package_slug, e.contact_name, e.contact_email, e.preferred_date,
           e.traveller_count, e.message, e.source, e.status, e.created_at, staff.name AS created_by_name,
           e.assigned_staff_id, assignee.name AS assigned_staff_name
    FROM package_enquiries AS e LEFT JOIN staff_users AS staff ON staff.id = e.created_by_staff_id
    LEFT JOIN staff_users AS assignee ON assignee.id = e.assigned_staff_id
    WHERE e.reference = ?
  `).get(reference) as Enquiry | undefined;
  if (!enquiry) return null;

  const events = database.prepare(`
    SELECT 'staff-' || events.id AS id, users.name, events.status, events.note, events.created_at, events.id AS sort_id
    FROM package_enquiry_events AS events JOIN staff_users AS users ON users.id = events.staff_id
    WHERE events.enquiry_id = ?
    UNION ALL
    SELECT 'quote-response', 'Traveller', 'pending_confirmation', 'Asked to proceed with the quotation.', accepted_at, NULL
    FROM package_quotes WHERE enquiry_id = ? AND accepted_at IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM package_enquiry_events AS events
        WHERE events.enquiry_id = package_quotes.enquiry_id AND events.status = 'pending_confirmation')
    ORDER BY created_at DESC, sort_id DESC
  `).all(enquiry.id, enquiry.id) as Event[];

  return { staff, enquiry, events };
}

export async function markStaffEnquiryContacted(reference: string, note: string | null) {
  const staff = await requireStaff();
  return writeTransaction((database) => {
    const enquiry = database.prepare(`
      UPDATE package_enquiries SET status = 'contacted'
      WHERE reference = ? AND status = 'new_enquiry' RETURNING id
    `).get(reference);

    if (enquiry) {
      database.prepare(`
        INSERT INTO package_enquiry_events (enquiry_id, staff_id, status, note)
        VALUES (?, ?, 'contacted', ?)
      `).run(enquiry.id, staff.id, note);
    }

    return Boolean(enquiry);
  });
}
