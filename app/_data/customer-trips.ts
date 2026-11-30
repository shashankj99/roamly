import "server-only";

import type { QuoteCurrency } from "@/app/_components/quote-terms";
import { getCustomer } from "./customer-account";
import type { DirectBooking } from "./direct-booking";
import { getDatabase } from "./database";

type PackageTrip = {
  id: number; reference: string; status: string; departure: string | null; returnDate: string | null;
  bookingReference: string | null; packageTitle: string | null; packageSlug: string; quoteToken: string | null;
  travellers: number; currency: QuoteCurrency | null; total: number | null; quoteTerms: string | null;
};
type CustomerRental = {
  reference: string; status: "requested" | "quoted" | "confirmed" | "closed"; booking_reference: string | null;
  provider: string; vehicle: string; pickup: string; dropoff: string; starts_at: string; ends_at: string;
  quote_minor: number | null; quote_terms: string | null; currency: QuoteCurrency;
};
type Payment = { kind: "payment" | "refund"; amount_minor: number; occurred_on: string };

export async function readCustomerTrips() {
  const customer = await getCustomer();
  if (!customer) return null;
  const db = getDatabase();
  const packages = db.prepare(`
    SELECT e.id, e.reference, e.package_slug AS packageSlug, e.status,
      COALESCE(q.departure, e.preferred_date) AS departure, q.return_date AS returnDate,
      COALESCE(q.traveller_count, e.traveller_count) AS travellers, q.package_title AS packageTitle,
      CASE WHEN q.shared_at IS NOT NULL THEN q.token END AS quoteToken,
      CASE WHEN q.shared_at IS NOT NULL THEN q.currency END AS currency,
      CASE WHEN q.shared_at IS NOT NULL THEN q.total_minor END AS total,
      CASE WHEN q.shared_at IS NOT NULL THEN q.terms END AS quoteTerms,
      b.reference AS bookingReference
    FROM package_enquiries AS e LEFT JOIN package_quotes AS q ON q.enquiry_id = e.id AND q.shared_at IS NOT NULL
    LEFT JOIN package_bookings AS b ON b.enquiry_id = e.id
    WHERE lower(e.contact_email) = ? ORDER BY COALESCE(q.departure, e.preferred_date) ASC, e.id DESC
  `).all(customer.email) as PackageTrip[];
  const rentals = db.prepare(`
    SELECT reference, status, booking_reference, provider, vehicle, pickup, dropoff, starts_at, ends_at,
      quote_minor, quote_terms, currency FROM rental_requests WHERE email = ? ORDER BY starts_at ASC, id DESC
  `).all(customer.email) as CustomerRental[];
  const payments = db.prepare(`
    SELECT p.kind, p.amount_minor, p.occurred_on, b.reference AS bookingReference, q.currency
    FROM booking_payments AS p JOIN package_bookings AS b ON b.enquiry_id = p.enquiry_id
    JOIN package_enquiries AS e ON e.id = p.enquiry_id JOIN package_quotes AS q ON q.enquiry_id = p.enquiry_id
    WHERE lower(e.contact_email) = ? ORDER BY p.occurred_on DESC, p.id DESC
  `).all(customer.email) as (Payment & { bookingReference: string; currency: QuoteCurrency })[];
  const direct = db.prepare("SELECT * FROM direct_bookings WHERE email = ? ORDER BY starts_at, reference").all(customer.email) as DirectBooking[];
  return { customer, packages, rentals, direct, payments };
}

export async function readCustomerVoucher(reference: string) {
  const customer = await getCustomer();
  if (!customer) return null;
  const db = getDatabase();
  const trip = db.prepare(`
    SELECT q.package_title, q.departure, q.return_date, q.traveller_count, q.inclusions, q.terms
    FROM package_bookings AS b JOIN package_enquiries AS e ON e.id = b.enquiry_id
    JOIN package_quotes AS q ON q.enquiry_id = e.id
    WHERE b.reference = ? AND e.status = 'confirmed' AND lower(e.contact_email) = ?
  `).get(reference, customer.email);
  if (trip) {
    return `Roamly package voucher\nBooking reference: ${reference}\n${trip.package_title}\nDeparture: ${trip.departure}\nReturn: ${trip.return_date}\nTravellers: ${trip.traveller_count}\n\nInclusions\n${trip.inclusions}\n\nTerms\n${trip.terms}\n`;
  }
  if (reference.startsWith("DIR-")) {
    const record = db.prepare("SELECT * FROM direct_bookings WHERE reference = ? AND status = 'confirmed' AND email = ?").get(reference, customer.email) as DirectBooking | undefined;
    return record ? `${record.is_sample ? "Roamly sample reservation" : "Roamly reservation confirmation"}\nBooking reference: ${reference}\n${record.title}\n${record.summary}\nFrom: ${record.starts_at}\nTo: ${record.ends_at}\nLead traveller: ${record.contact_name}\n\nTerms\n${record.terms}\n` : null;
  }
  const rental = db.prepare(`
    SELECT provider, vehicle, pickup, dropoff, starts_at, ends_at, quote_terms
    FROM rental_requests WHERE booking_reference = ? AND status = 'confirmed' AND email = ?
  `).get(reference, customer.email);
  if (!rental) return null;
  return `Roamly rental voucher\nBooking reference: ${reference}\n${rental.vehicle} · ${rental.provider}\nPickup: ${rental.pickup} · ${rental.starts_at} Nepal time\nReturn: ${rental.dropoff} · ${rental.ends_at} Nepal time\n\nTerms\n${rental.quote_terms}\n`;
}
