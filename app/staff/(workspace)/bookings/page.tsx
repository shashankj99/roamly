import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { quoteAmount } from "@/app/_components/quote-terms";
import { readStaffPackageBookings } from "@/app/_data/package-bookings";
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
  const { staff, entries, count, currentPage, lastPage } = await readStaffPackageBookings({ query, page, status });

  return (
    <>
      <header className="staff-page-heading">
        <h1>Package bookings</h1>
        <StaffAccount name={staff.name} />
      </header>
      <section className="staff-panel" aria-label="Bookings list">
        <form className="staff-filters" role="search" aria-label="Search bookings" action="/staff/bookings" key={`${query}:${status}`}>
          <label className="search-field">Search bookings
            <input type="search" name="q" defaultValue={query} maxLength={100} placeholder="Booking reference, traveller or package" />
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
          <table className="staff-table staff-bookings-table" aria-label="Package bookings">
            <thead>
              <tr><th scope="col">Booking</th><th scope="col">Package</th><th scope="col">Confirmed</th><th scope="col">Group total</th></tr>
            </thead>
            <tbody>
              {entries.map((entry) => (
                <tr key={entry.reference}>
                  <td>
                    <Link className="staff-record-link" href={`/staff/enquiries/${entry.enquiryReference}#quotation`} prefetch={false}>{entry.reference}</Link>
                    <span className="staff-table-secondary">{entry.contactName}</span>
                    <span className="staff-table-secondary"><StatusLabel status={entry.status} /></span>
                  </td>
                  <td>
                    {entry.packageTitle}
                    <span className="staff-table-secondary"><PreferredDate value={entry.departure} /> · {entry.travellers} {entry.travellers === 1 ? "traveller" : "travellers"}</span>
                  </td>
                  <td><QueueTime value={entry.confirmedAt} /></td>
                  <td>{quoteAmount(entry.totalMinor, entry.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="staff-empty">{query || status ? "No bookings match these filters." : "Confirmed package bookings will appear here."}</p>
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
