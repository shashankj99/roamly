import "server-only";

import { randomBytes } from "node:crypto";
import { connection } from "next/server";
import { todayInNepal } from "@/app/_components/travel-dates";
import type { QuoteTerms } from "@/app/_components/quote-terms";
import { getCatalogueTrip } from "@/app/_data/package-catalogue";
import { getDatabase, writeTransaction } from "./database";
import { requireStaff } from "./staff-session";

type PublicQuote = QuoteTerms & { reference: string; packageTitle: string; acceptedAt: string | null };
type PublishedQuote = PublicQuote & { awaitingResponse: number; bookingReference: string | null; enquiryStatus: string };
type StaffQuote = PublicQuote & {
  revision: number;
  token: string | null;
  issuedAt: string | null;
  sharedAt: string | null;
  bookingReference: string | null;
  bookedAt: string | null;
};

const quoteColumns = `
  reference, package_title AS packageTitle, departure, return_date AS returnDate,
  valid_until AS validUntil, traveller_count AS travellers, currency,
  total_minor AS totalMinor, inclusions, terms, accepted_at AS acceptedAt
`;
const bookingReference = `(SELECT reference FROM package_bookings WHERE enquiry_id = package_quotes.enquiry_id) AS bookingReference`;

function isQuoteToken(token: string) {
  return typeof token === "string" && /^[A-Za-z\d_-]{43}$/.test(token);
}

export async function readStaffPackageQuote(enquiryId: number) {
  await requireStaff();
  const quote = getDatabase().prepare(`
    SELECT ${quoteColumns}, revision, token, issued_at AS issuedAt, shared_at AS sharedAt, ${bookingReference},
      (SELECT confirmed_at FROM package_bookings WHERE enquiry_id = package_quotes.enquiry_id) AS bookedAt
    FROM package_quotes WHERE enquiry_id = ?
  `).get(enquiryId) as StaffQuote | undefined;

  return quote ?? null;
}

export async function readPublishedPackageQuote(token: string) {
  if (!isQuoteToken(token)) return null;
  await connection();

  const quote = getDatabase().prepare(`
    SELECT ${quoteColumns}, ${bookingReference},
      (SELECT status FROM package_enquiries WHERE id = package_quotes.enquiry_id) AS enquiryStatus,
      shared_at IS NOT NULL AND EXISTS (
      SELECT 1 FROM package_enquiries WHERE id = package_quotes.enquiry_id AND status = 'quotation_sent'
    ) AS awaitingResponse
    FROM package_quotes WHERE token = ?
  `).get(token) as PublishedQuote | undefined;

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

  const packageTitle = getCatalogueTrip(String(enquiry.package_slug), true)?.title ?? String(enquiry.package_slug);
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

export async function markPackageQuoteShared(enquiryReference: string, delivery: "manual" | "email" = "manual") {
  const staff = await requireStaff();

  return writeTransaction((database) => {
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
      `).run(quote.enquiry_id, staff.id, `Quote ${quote.reference} ${delivery === "email" ? "emailed to the traveller" : "shared with the traveller"}.`);
    }

    return Boolean(quote);
  });
}

export function recordTravellerQuoteResponse(token: string, email: string) {
  if (!isQuoteToken(token)) return false;

  return writeTransaction((database) => {
    const quote = database.prepare(`
      SELECT q.enquiry_id, q.accepted_at, e.contact_email
      FROM package_quotes AS q JOIN package_enquiries AS e ON e.id = q.enquiry_id
      WHERE q.token = ? AND q.shared_at IS NOT NULL
        AND (q.accepted_at IS NOT NULL OR (q.valid_until >= ? AND e.status = 'quotation_sent'))
    `).get(token, todayInNepal());
    if (!quote || String(quote.contact_email).trim().toLowerCase() !== email) return false;
    if (quote.accepted_at !== null) return true;

    database.prepare("UPDATE package_quotes SET accepted_at = ? WHERE enquiry_id = ?")
      .run(new Date().toISOString(), quote.enquiry_id);
    database.prepare("UPDATE package_enquiries SET status = 'pending_confirmation' WHERE id = ?")
      .run(quote.enquiry_id);
    return true;
  });
}


export async function readQuoteEmailDetails(reference: string, purpose: "quote" | "confirmation") {
  await requireStaff();
  return getDatabase().prepare(`
    SELECT e.contact_email AS email, q.token, q.package_title AS title, q.reference AS quoteReference, b.reference AS bookingReference
    FROM package_enquiries e JOIN package_quotes q ON q.enquiry_id = e.id
    LEFT JOIN package_bookings b ON b.enquiry_id = e.id
    WHERE e.reference = ? AND q.token IS NOT NULL AND (
      (? = 'quote' AND e.status = 'contacted' AND q.shared_at IS NULL AND q.valid_until >= ?)
      OR (? = 'confirmation' AND e.status = 'confirmed' AND b.reference IS NOT NULL)
    )
  `).get(reference, purpose, todayInNepal(), purpose) as {
    email: string; token: string; title: string; quoteReference: string; bookingReference: string | null;
  } | undefined;
}
