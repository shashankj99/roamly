import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getDatabase } from "@/app/_data/database";
import { requireStaff } from "@/app/_data/staff-session";
import { queueSearch, readQueueFilters } from "@/app/staff/enquiry-status";
import { StaffAccount } from "../queue-ui";

export const metadata: Metadata = { title: "Customers" };
type Props = Pick<PageProps<"/staff/customers">, "searchParams">;
type Customer = { email: string; name: string | null; registered: number; packages: number; rentals: number };

export default function CustomersPage({ searchParams }: Props) {
  return <main id="main-content" className="staff-main">
    <Suspense fallback={<p role="status">Loading customers…</p>}><Customers searchParams={searchParams} /></Suspense>
  </main>;
}

async function Customers({ searchParams }: Props) {
  const staff = await requireStaff();
  if (!staff.canManageBookings) notFound();
  const { query, page } = readQueueFilters(await searchParams);
  const db = getDatabase();
  const directory = `
    WITH contacts AS (
      SELECT email, name, 1 AS registered, 0 AS packages, 0 AS rentals FROM customer_users
      UNION ALL SELECT lower(contact_email), NULL, 0, 1, 0 FROM package_enquiries
      UNION ALL SELECT lower(email), NULL, 0, 0, 1 FROM rental_requests
    ), customers AS (
      SELECT email, max(name) AS name, max(registered) AS registered, sum(packages) AS packages, sum(rentals) AS rentals
      FROM contacts GROUP BY email
    )
  `;
  const filter = "WHERE instr(lower(email), ?) > 0 OR instr(lower(coalesce(name, '')), ?) > 0";
  const term = query.toLowerCase();
  const count = Number(db.prepare(`${directory} SELECT count(*) AS count FROM customers ${filter}`).get(term, term)?.count ?? 0);
  const size = 25;
  const last = Math.max(1, Math.ceil(count / size));
  const current = Math.min(page, last);
  const customers = db.prepare(`${directory} SELECT * FROM customers ${filter} ORDER BY email LIMIT ? OFFSET ?`)
    .all(term, term, size, (current - 1) * size) as Customer[];
  const pageLink = (page: number) => `/staff/customers${queueSearch({ query, page, status: null })}`;
  return <>
    <header className="staff-page-heading"><h1>Customers</h1><StaffAccount name={staff.name} /></header>
    <section className="staff-panel" aria-label="Customer directory">
      <form action="/staff/customers" className="staff-filters" role="search" key={query}>
        <label className="search-field">Search customers<input type="search" name="q" maxLength={100} defaultValue={query} placeholder="Email or account name" /></label>
        <button type="submit" className="button button-primary">Search</button>
      </form>
      <div className="staff-table-heading"><h2>{count} {count === 1 ? "customer" : "customers"}</h2></div>
      {customers.length ? <table className="staff-table" aria-label="Customers">
        <thead><tr><th scope="col">Customer</th><th scope="col">Account</th><th scope="col">Package records</th><th scope="col">Rental records</th></tr></thead>
        <tbody>{customers.map((customer) => <tr key={customer.email}>
          <td>{customer.name && <strong>{customer.name}</strong>}<a className="staff-table-secondary text-link" href={`mailto:${encodeURIComponent(customer.email)}`}>{customer.email}</a></td>
          <td>{customer.registered ? "Registered" : "Enquiry contact"}</td>
          <td>{customer.packages > 0 ? <Link className="text-link" href={`/staff/enquiries?${new URLSearchParams({ q: customer.email })}`}>{customer.packages} enquiries</Link> : "0"}</td>
          <td>{customer.rentals > 0 ? <Link className="text-link" href={`/staff/requests?${new URLSearchParams({ kind: "rental", q: customer.email })}`}>{customer.rentals} requests</Link> : "0"}</td>
        </tr>)}</tbody>
      </table> : <p className="staff-empty">No customers match this search.</p>}
      {last > 1 && <nav className="staff-pagination" aria-label="Customer pages">
        {current > 1 && <Link className="button button-outline" href={pageLink(current - 1)}>Previous</Link>}
        <span>Page {current} of {last}</span>
        {current < last && <Link className="button button-outline" href={pageLink(current + 1)}>Next</Link>}
      </nav>}
    </section>
  </>;
}
