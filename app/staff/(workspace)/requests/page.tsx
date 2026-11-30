import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { readStaffRequests } from "@/app/_data/staff-requests";
import { readContactTopic, contactTopics } from "@/app/_components/site-content";
import { rentalStatuses } from "@/app/_components/rental-terms";
import { readQueueFilters } from "@/app/staff/enquiry-status";
import { QueueTime, StaffAccount } from "../queue-ui";

export const metadata: Metadata = { title: "Staff requests" };
type Props = PageProps<"/staff/requests">;

export default function RequestsPage({ searchParams }: Props) {
  return (
    <main id="main-content" className="staff-main">
      <Suspense fallback={<p role="status">Loading requests…</p>}><Requests searchParams={searchParams} /></Suspense>
    </main>
  );
}

async function Requests({ searchParams }: Pick<Props, "searchParams">) {
  const filters = await searchParams;
  const kind = filters.kind === "rental" || filters.kind === "contact" ? filters.kind : "";
  const { page, query } = readQueueFilters(filters);
  const { staff, entries, count, pages, current } = await readStaffRequests(kind, page, query);
  const pageLink = (page: number) => `/staff/requests?${new URLSearchParams({ kind, q: query, page: String(page) })}`;
  return (
    <>
      <header className="staff-page-heading"><h1>Service and rental requests</h1><StaffAccount name={staff.name} /></header>
      <section className="staff-panel" aria-label="Requests queue">
        <nav className="staff-filters" aria-label="Request type">
          <Link className="button button-outline" href="/staff/requests" aria-current={!kind ? "page" : undefined}>All requests</Link>
          <Link className="button button-outline" href="/staff/requests?kind=contact" aria-current={kind === "contact" ? "page" : undefined}>Services</Link>
          <Link className="button button-outline" href="/staff/requests?kind=rental" aria-current={kind === "rental" ? "page" : undefined}>Rentals</Link>
        </nav>
        <form action="/staff/requests" className="staff-filters" role="search" key={`${kind}:${query}`}>
          {kind && <input type="hidden" name="kind" value={kind} />}
          <label className="search-field">Search requests<input name="q" type="search" maxLength={100} defaultValue={query} placeholder="Reference, traveller or email" /></label>
          <button type="submit" className="button button-primary">Search</button>
        </form>
        <div className="staff-table-heading"><h2>{count} {count === 1 ? "request" : "requests"}</h2><p>Newest first · Nepal time</p></div>
        {entries.length ? (
          <table className="staff-table">
            <thead><tr><th scope="col">Traveller</th><th scope="col">Request</th><th scope="col">Received</th><th scope="col">Status</th></tr></thead>
            <tbody>{entries.map((entry) => (
              <tr key={entry.reference}>
                <td><Link className="staff-record-link" href={`/staff/requests/${entry.reference}`} prefetch={false}>{entry.name}</Link>
                  <span className="staff-table-secondary">{entry.reference}</span></td>
                <td>{entry.kind === "rental" ? entry.topic : contactTopics[readContactTopic(entry.topic)]}</td>
                <td><QueueTime value={entry.created_at} /></td>
                <td>{entry.kind === "contact" ? (entry.status === "open" ? "Open" : "Handled") : rentalStatuses[entry.status as keyof typeof rentalStatuses]}</td>
              </tr>
            ))}</tbody>
          </table>
        ) : <p className="staff-empty">{query ? "No requests match this search." : "Requests from the website will appear here."}</p>}
        {pages > 1 && <nav className="staff-pagination" aria-label="Request pages">
          {current > 1 && <Link href={pageLink(current - 1)}>Previous</Link>}
          <span>Page {current} of {pages}</span>
          {current < pages && <Link href={pageLink(current + 1)}>Next</Link>}
        </nav>}
      </section>
    </>
  );
}
