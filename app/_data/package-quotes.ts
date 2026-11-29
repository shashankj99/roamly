import "server-only";

import { randomBytes } from "node:crypto";
import { connection } from "next/server";
import { todayInNepal } from "@/app/_components/travel-dates";
import type { QuoteTerms } from "@/app/_components/quote-terms";
import { trips } from "@/app/_components/trips";
import { getDatabase } from "./database";
import { requireStaff } from "./staff-session";

type PublicQuote = QuoteTerms & { reference: string; packageTitle: string };
type StaffQuote = PublicQuote & {
  revision: number;
  token: string | null;
  issuedAt: string | null;
  sharedAt: string | null;
};

const quoteColumns = `
  reference, package_title AS packageTitle, departure, return_date AS returnDate,
  valid_until AS validUntil, traveller_count AS travellers, currency,
  total_minor AS totalMinor, inclusions, terms
`;

export async function readStaffPackageQuote(enquiryId: number) {
  await requireStaff();
  const quote = getDatabase().prepare(`
    SELECT ${quoteColumns}, revision, token, issued_at AS issuedAt, shared_at AS sharedAt
    FROM package_quotes WHERE enquiry_id = ?
  `).get(enquiryId) as StaffQuote | undefined;

  return quote ?? null;
}

export async function readPublishedPackageQuote(token: string) {
  if (!/^[A-Za-z\d_-]{43}$/.test(token)) return null;
  await connection();

  const quote = getDatabase().prepare(`
    SELECT ${quoteColumns} FROM package_quotes WHERE token = ?
  `).get(token) as PublicQuote | undefined;

  return quote ?? null;
}

export async function saveStaffPackageQuote({
  enquiryReference, expectedRevision, terms, finalize,
}: {
  enquiryReference: string;
  expectedRevision: number;
  terms: QuoteTerms;
  finalize: boolean;
}) {
  const staff = await requireStaff();
  const database = getDatabase();
  const enquiry = database.prepare("SELECT package_slug FROM package_enquiries WHERE reference = ? AND status = 'contacted'")
    .get(enquiryReference);
  if (!enquiry) return false;

  const packageTitle = trips.find((trip) => trip.slug === enquiry.package_slug)?.title ?? String(enquiry.package_slug);
  const reference = `QTE-${randomBytes(8).toString("hex").toUpperCase()}`;
  const token = finalize ? randomBytes(32).toString("base64url") : null;
  const now = new Date().toISOString();

  const result = database.prepare(`
    INSERT INTO package_quotes (
      enquiry_id, reference, package_title, departure, return_date, valid_until, traveller_count,
      currency, total_minor, inclusions, terms, token, issued_at, updated_by, updated_at
    )
    SELECT id, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
    FROM package_enquiries
    WHERE reference = ? AND status = 'contacted'
      AND (? = 0 OR EXISTS (SELECT 1 FROM package_quotes WHERE enquiry_id = package_enquiries.id))
    ON CONFLICT (enquiry_id) DO UPDATE SET
      package_title = excluded.package_title, departure = excluded.departure, return_date = excluded.return_date,
      valid_until = excluded.valid_until, traveller_count = excluded.traveller_count,
      currency = excluded.currency, total_minor = excluded.total_minor,
      inclusions = excluded.inclusions, terms = excluded.terms, token = excluded.token,
      issued_at = excluded.issued_at, updated_by = excluded.updated_by, updated_at = excluded.updated_at,
      revision = package_quotes.revision + 1
    WHERE package_quotes.revision = ? AND package_quotes.token IS NULL
  `).run(
    reference, packageTitle, terms.departure, terms.returnDate, terms.validUntil, terms.travellers,
    terms.currency, terms.totalMinor, terms.inclusions, terms.terms, token, finalize ? now : null,
    staff.id, now, enquiryReference, expectedRevision, expectedRevision,
  );

  return Boolean(result.changes);
}

export async function markPackageQuoteShared(enquiryReference: string) {
  const staff = await requireStaff();
  const database = getDatabase();

  database.exec("BEGIN IMMEDIATE");
  try {
    const quote = database.prepare(`
      UPDATE package_quotes SET shared_at = ?
      WHERE token IS NOT NULL AND shared_at IS NULL AND valid_until >= ?
        AND enquiry_id = (SELECT id FROM package_enquiries WHERE reference = ? AND status = 'contacted')
      RETURNING enquiry_id, reference
    `).get(new Date().toISOString(), todayInNepal(), enquiryReference);

    if (quote) {
      database.prepare("UPDATE package_enquiries SET status = 'quotation_sent' WHERE id = ?").run(quote.enquiry_id);
      database.prepare(`
        INSERT INTO package_enquiry_events (enquiry_id, staff_id, status, note)
        VALUES (?, ?, 'quotation_sent', ?)
      `).run(quote.enquiry_id, staff.id, `Quote ${quote.reference} shared with the traveller.`);
    }

    database.exec("COMMIT");
    return Boolean(quote);
  } catch (error) {
    if (database.isTransaction) database.exec("ROLLBACK");
    throw error;
  }
}
