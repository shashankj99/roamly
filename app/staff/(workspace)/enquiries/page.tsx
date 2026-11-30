import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getCatalogue } from "@/app/_data/package-catalogue";
import { readEnquiryQueue } from "@/app/_data/staff-enquiries";
import { enquiryStatuses, queueSearch, readQueueFilters } from "@/app/staff/enquiry-status";
import { QueueTime, StaffAccount, StatusLabel } from "../queue-ui";

export const metadata: Metadata = { title: "Staff enquiries" };
type Props = PageProps<"/staff/enquiries">;

export default function EnquiriesPage({ searchParams }: Props) {
  return (
    <main id="main-content" className="staff-main">
      <Suspense fallback={<p role="status">Loading enquiries…</p>}>
        <EnquiryQueue searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function EnquiryQueue({ searchParams }: Pick<Props, "searchParams">) {
  const filters = readQueueFilters(await searchParams);
  const { query, status } = filters;
  const { staff, entries, count, currentPage, lastPage } = await readEnquiryQueue(filters);
  const titles = new Map(getCatalogue({ includeHidden: true }).map(({ slug, title }) => [slug, title]));
  const returnSearch = queueSearch({ ...filters, page: currentPage });

  return (
    <>
      <header className="staff-page-heading">
        <h1>Package enquiries</h1>
        <StaffAccount name={staff.name} />
      </header>
      <section className="staff-panel" aria-label="Enquiry queue">
        <form className="staff-filters" role="search" aria-label="Filter enquiries" action="/staff/enquiries" key={`${query}:${status}`}>
          <label className="search-field">Search enquiries
            <input type="search" name="q" defaultValue={query} maxLength={100} placeholder="Name, reference or email" />
          </label>
          <label className="search-field search-region">Status
            <select name="status" defaultValue={status ?? ""}>
              <option value="">All statuses</option>
              {Object.entries(enquiryStatuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <button type="submit" className="button button-primary">Filter</button>
          {(query || status) && <Link className="text-link staff-clear" href="/staff/enquiries" prefetch={false}>Clear filters</Link>}
        </form>
        <div className="staff-table-heading">
          <h2>{count} {count === 1 ? "enquiry" : "enquiries"}</h2>
          <p>Newest first · Nepal time</p>
        </div>
        {entries.length ? (
          <div className="staff-table-wrap">
            <table className="staff-table" aria-label="Package enquiry results">
              <thead>
                <tr><th scope="col">Traveller</th><th scope="col">Package</th><th scope="col">Received</th><th scope="col">Status</th></tr>
              </thead>
              <tbody>
                {entries.map((entry) => (
                  <tr key={entry.reference}>
                    <td>
                      <Link className="staff-record-link" href={`/staff/enquiries/${entry.reference}${returnSearch}`} prefetch={false}>{entry.contact_name}</Link>
                      <span className="staff-table-secondary">{entry.booking_reference ?? entry.reference}</span>
                      <span className="staff-table-secondary staff-compact-time"><QueueTime value={entry.created_at} /></span>
                    </td>
                    <td>
                      {titles.get(entry.package_slug) ?? entry.package_slug}
                      <span className="staff-table-secondary">{entry.traveller_count} {entry.traveller_count === 1 ? "traveller" : "travellers"}</span>
                    </td>
                    <td><QueueTime value={entry.created_at} /></td>
                    <td><StatusLabel status={entry.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="staff-empty">{query || status ? "No enquiries match these filters." : "New package enquiries will appear here."}</p>
        )}
        {lastPage > 1 && (
          <nav className="staff-pagination" aria-label="Enquiry pages">
            {currentPage > 1 && <Link className="button button-outline" href={`/staff/enquiries${queueSearch({ ...filters, page: currentPage - 1 })}`} prefetch={false}>Previous</Link>}
            <span>Page {currentPage} of {lastPage}</span>
            {currentPage < lastPage && <Link className="button button-outline" href={`/staff/enquiries${queueSearch({ ...filters, page: currentPage + 1 })}`} prefetch={false}>Next</Link>}
          </nav>
        )}
      </section>
    </>
  );
}
