import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { quoteAmount } from "@/app/_components/quote-terms";
import { rentalTime } from "@/app/_components/rental-terms";
import { documentsEnabled } from "@/app/_data/booking-documents";
import { readStaffBookings } from "@/app/_data/package-bookings";
import { queueSearch, readQueueFilters } from "@/app/staff/enquiry-status";
import { PreferredDate, QueueTime, StaffAccount, StatusLabel } from "../queue-ui";

export const metadata: Metadata = { title: "Staff bookings" };
type Props = PageProps<"/staff/bookings">;

export default function BookingsPage({ searchParams }: Props) {
  return (
    <main id="main-content" className="staff-main">
      <Suspense fallback={<p role="status">Loading bookings…</p>}>
        <BookingList searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function BookingList({ searchParams }: Pick<Props, "searchParams">) {
  const { q, page: requestedPage, status: requestedStatus } = await searchParams;
  const { query, page } = readQueueFilters({ q, page: requestedPage });
  const status = requestedStatus === "confirmed" || requestedStatus === "cancelled" ? requestedStatus : null;
  const { staff, entries, count, currentPage, lastPage } = await readStaffBookings({ query, page, status });

  return (
    <>
      <header className="staff-page-heading">
        <h1>Bookings</h1>
        <StaffAccount name={staff.name} />
      </header>
      <section className="staff-panel" aria-label="Bookings list">
        <form className="staff-filters" role="search" aria-label="Search bookings" action="/staff/bookings" key={`${query}:${status}`}>
          <label className="search-field">Search bookings
            <input type="search" name="q" defaultValue={query} maxLength={100} placeholder="Reference, traveller or booking name" />
          </label>
          <label className="search-field search-region">Status
            <select name="status" defaultValue={status ?? ""}><option value="">All statuses</option><option value="confirmed">Confirmed</option><option value="cancelled">Cancelled</option></select>
          </label>
          <button type="submit" className="button button-primary">Search</button>
          {(query || status) && <Link className="text-link staff-clear" href="/staff/bookings" prefetch={false}>Clear filters</Link>}
        </form>
        <div className="staff-table-heading">
          <h2>{count} {count === 1 ? "booking" : "bookings"}</h2>
          <p>Latest confirmations first · Nepal time</p>
        </div>
        {entries.length ? (
          <table className="staff-table staff-bookings-table" aria-label="Bookings">
            <thead>
              <tr><th scope="col">Booking</th><th scope="col">Booked service</th><th scope="col">Confirmed</th><th scope="col">Group total</th></tr>
            </thead>
            <tbody>
              {entries.map((entry) => (
                <tr key={entry.reference}>
                  <td>
                    <Link className="staff-record-link" href={entry.kind === "direct" ? `/staff/bookings/${entry.reference}` : entry.kind === "rental" ? `/staff/requests/${entry.requestReference}` : `/staff/enquiries/${entry.requestReference}#quotation`} prefetch={false}>{entry.reference}</Link>
                    <span className="staff-table-secondary">{entry.contactName}{Boolean(entry.is_sample) && " · Sample reservation"}</span>
                    {!entry.is_sample && staff.canManageBookings && documentsEnabled() && <Link className="staff-table-secondary text-link" href={`/staff/documents/${entry.reference}`}>Documents</Link>}
                    <span className="staff-table-secondary"><StatusLabel status={entry.status} /></span>
                  </td>
                  <td>
                    {entry.title}
                    <span className="staff-table-secondary">{entry.kind !== "package" ? rentalTime(entry.departure) : <><PreferredDate value={entry.departure} /> · {entry.travellers} {entry.travellers === 1 ? "traveller" : "travellers"}</>}</span>
                  </td>
                  <td><QueueTime value={entry.confirmedAt} /></td>
                  <td>{quoteAmount(entry.totalMinor, entry.currency)}
                    {entry.sandboxPayment && <span className="staff-table-secondary">{entry.sandboxPayment}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="staff-empty">{query || status ? "No bookings match these filters." : "Confirmed bookings will appear here."}</p>
        )}
        {lastPage > 1 && (
          <nav className="staff-pagination" aria-label="Booking pages">
            {currentPage > 1 && <Link className="button button-outline" href={`/staff/bookings${queueSearch({ query, status, page: currentPage - 1 })}`} prefetch={false}>Previous</Link>}
            <span>Page {currentPage} of {lastPage}</span>
            {currentPage < lastPage && <Link className="button button-outline" href={`/staff/bookings${queueSearch({ query, status, page: currentPage + 1 })}`} prefetch={false}>Next</Link>}
          </nav>
        )}
      </section>
    </>
  );
}
