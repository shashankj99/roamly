import "server-only";

import { getDatabase } from "./database";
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

type Enquiry = QueueEntry & {
  id: number;
  contact_email: string;
  preferred_date: string | null;
  message: string | null;
  source: string;
};

type Event = { id: number; name: string; status: string; note: string | null; created_at: string };

export async function readEnquiryQueue({ query, status, page }: { query: string; status: EnquiryStatus | null; page: number }) {
  const staff = await requireStaff();
  const database = getDatabase();
  const predicate = `
    WHERE (? IS NULL OR status = ?)
      AND (? = '' OR instr(lower(contact_name), ?) > 0 OR instr(lower(contact_email), ?) > 0 OR instr(lower(reference), ?) > 0)
  `;
  const term = query.toLowerCase();
  const bindings = [status, status, term, term, term, term];
  const count = Number(database.prepare(`SELECT count(*) AS count FROM package_enquiries ${predicate}`).get(...bindings)?.count ?? 0);
  const lastPage = Math.max(1, Math.ceil(count / pageSize));
  const currentPage = Math.min(page, lastPage);
  const entries = database.prepare(`
    SELECT reference, package_slug, contact_name, traveller_count, status, created_at
    FROM package_enquiries ${predicate}
    ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?
  `).all(...bindings, pageSize, (currentPage - 1) * pageSize) as QueueEntry[];

  return { staff, entries, count, currentPage, lastPage };
}

export async function readStaffEnquiry(reference: string) {
  const staff = await requireStaff();
  if (!/^ENQ-[A-F0-9]{16}$/.test(reference)) return null;

  const database = getDatabase();
  const enquiry = database.prepare(`
    SELECT id, reference, package_slug, contact_name, contact_email, preferred_date, traveller_count,
           message, source, status, created_at
    FROM package_enquiries WHERE reference = ?
  `).get(reference) as Enquiry | undefined;
  if (!enquiry) return null;

  const events = database.prepare(`
    SELECT events.id, users.name, events.status, events.note, events.created_at
    FROM package_enquiry_events AS events JOIN staff_users AS users ON users.id = events.staff_id
    WHERE events.enquiry_id = ? ORDER BY events.created_at DESC, events.id DESC
  `).all(enquiry.id) as Event[];

  return { staff, enquiry, events };
}

export async function markStaffEnquiryContacted(reference: string, note: string | null) {
  const staff = await requireStaff();
  const database = getDatabase();

  database.exec("BEGIN IMMEDIATE");
  try {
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

    database.exec("COMMIT");
    return Boolean(enquiry);
  } catch (error) {
    if (database.isTransaction) database.exec("ROLLBACK");
    throw error;
  }
}
