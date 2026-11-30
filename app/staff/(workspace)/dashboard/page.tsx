import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { quoteAmount, type QuoteCurrency } from "@/app/_components/quote-terms";
import { nepalNow, rentalTime } from "@/app/_components/rental-terms";
import { todayInNepal } from "@/app/_components/travel-dates";
import { getCatalogue } from "@/app/_data/package-catalogue";
import { getDatabase } from "@/app/_data/database";
import { requireStaff } from "@/app/_data/staff-session";
import { PreferredDate, QueueTime, StaffAccount, StatusLabel } from "../queue-ui";

type RecentEnquiry = { reference: string; package_slug: string; status: string; contact_name: string; created_at: string };
type Departure = { reference: string; bookingReference: string; package_title: string; departure: string; confirmed_at: string };
type Pickup = { reference: string; booking_reference: string; vehicle: string; starts_at: string; pickup: string };
type Balance = { currency: QuoteCurrency; outstanding: number; unpaid: number };
type Monthly = { month: string; currency: QuoteCurrency; received: number };
type StaffActivity = { id: number; name: string; open: number; confirmations: number };

export const metadata: Metadata = { title: "Operations dashboard" };
type Props = PageProps<"/staff/dashboard">;

export default function DashboardPage({ searchParams }: Props) {
  return <main id="main-content" className="staff-main">
    <Suspense fallback={<p role="status">Loading operations dashboard…</p>}><Dashboard searchParams={searchParams} /></Suspense>
  </main>;
}

async function Dashboard({ searchParams }: Pick<Props, "searchParams">) {
  const staff = await requireStaff();
  const { period } = await searchParams;
  const days = period === "90" ? 90 : period === "all" ? null : 30;
  const today = todayInNepal();
  const startDate = new Date(`${today}T00:00:00Z`);
  startDate.setUTCDate(startDate.getUTCDate() - ((days ?? 1) - 1));
  const start = days ? startDate.toISOString().slice(0, 10) : "";
  const utcStart = start ? new Date(`${start}T00:00:00+05:45`).toISOString() : "";
  const db = getDatabase();
  const metrics = db.prepare(`
    SELECT
      (SELECT count(*) FROM package_enquiries WHERE status NOT IN ('confirmed', 'cancelled', 'rejected')) AS open_enquiries,
      (SELECT count(*) FROM contact_requests WHERE handled_at IS NULL)
        + (SELECT count(*) FROM rental_requests WHERE status IN ('requested', 'quoted')) AS open_requests,
      (SELECT count(*) FROM package_bookings WHERE confirmed_at >= ?)
        + (SELECT count(*) FROM rental_request_events WHERE status = 'confirmed' AND created_at >= ?) AS bookings,
      (SELECT count(*) FROM package_bookings b JOIN package_enquiries e ON e.id = b.enquiry_id WHERE e.status = 'confirmed' AND b.confirmed_at >= ?)
        + (SELECT count(*) FROM rental_request_events WHERE status = 'confirmed' AND created_at >= ?) AS confirmed,
      (SELECT count(*) FROM customer_users WHERE created_at >= ?) AS customers
  `).get(utcStart, utcStart, utcStart, utcStart, utcStart);
  const titles = new Map(getCatalogue({ includeHidden: true }).map(({ slug, title }) => [slug, title]));
  const recent = db.prepare(`
    SELECT reference, package_slug, status, contact_name, created_at FROM package_enquiries
    WHERE created_at >= ? ORDER BY created_at DESC, id DESC LIMIT 5
  `).all(utcStart) as RecentEnquiry[];
  const booked = db.prepare(`
    SELECT e.reference, b.reference AS bookingReference, q.package_title, q.departure, b.confirmed_at
    FROM package_bookings AS b JOIN package_enquiries AS e ON e.id = b.enquiry_id
    JOIN package_quotes AS q ON q.enquiry_id = e.id
    WHERE b.confirmed_at >= ? ORDER BY b.confirmed_at DESC LIMIT 5
  `).all(utcStart) as Departure[];
  const departures = db.prepare(`
    SELECT e.reference, b.reference AS bookingReference, q.package_title, q.departure, b.confirmed_at
    FROM package_bookings AS b JOIN package_enquiries AS e ON e.id = b.enquiry_id
    JOIN package_quotes AS q ON q.enquiry_id = e.id WHERE e.status = 'confirmed' AND q.departure >= ?
    ORDER BY q.departure, b.enquiry_id LIMIT 5
  `).all(today) as Departure[];
  const pickups = db.prepare(`
    SELECT reference, booking_reference, vehicle, starts_at, pickup FROM rental_requests
    WHERE status = 'confirmed' AND starts_at >= ? ORDER BY starts_at, id LIMIT 5
  `).all(nepalNow()) as Pickup[];
  const balances = staff.canManageBookings ? db.prepare(`
    WITH net AS (
      SELECT enquiry_id, SUM(CASE WHEN kind = 'payment' THEN amount_minor ELSE -amount_minor END) AS received
      FROM booking_payments GROUP BY enquiry_id
    )
    SELECT q.currency, SUM(q.total_minor - COALESCE(net.received, 0)) AS outstanding,
      COUNT(*) AS unpaid FROM package_bookings AS b
    JOIN package_enquiries AS e ON e.id = b.enquiry_id JOIN package_quotes AS q ON q.enquiry_id = e.id
    LEFT JOIN net ON net.enquiry_id = b.enquiry_id
    WHERE e.status = 'confirmed' AND q.total_minor > COALESCE(net.received, 0) GROUP BY q.currency
  `).all() as Balance[] : [];
  const monthly = staff.canManageBookings ? db.prepare(`
    SELECT substr(p.occurred_on, 1, 7) AS month, q.currency,
      SUM(CASE WHEN p.kind = 'payment' THEN p.amount_minor ELSE -p.amount_minor END) AS received
    FROM booking_payments AS p JOIN package_quotes AS q ON q.enquiry_id = p.enquiry_id
    WHERE p.occurred_on >= ? GROUP BY month, q.currency ORDER BY month DESC, q.currency LIMIT 24
  `).all(start) as Monthly[] : [];
  const activity = staff.canManageBookings ? db.prepare(`
    SELECT staff.id, staff.name,
      (SELECT count(*) FROM package_enquiries WHERE assigned_staff_id = staff.id
        AND status NOT IN ('confirmed', 'cancelled', 'rejected')) AS open,
      (SELECT count(*) FROM package_bookings WHERE confirmed_by = staff.id AND confirmed_at >= ?)
        + (SELECT count(*) FROM rental_request_events WHERE staff_id = staff.id AND status = 'confirmed' AND created_at >= ?) AS confirmations
    FROM staff_users AS staff WHERE staff.disabled_at IS NULL ORDER BY staff.name, staff.id
  `).all(utcStart, utcStart) as StaffActivity[] : [];
  return (
    <>
      <header className="staff-page-heading"><h1>Operations dashboard</h1><StaffAccount name={staff.name} /></header>
      <div className="staff-dashboard-toolbar">
        <form className="staff-dashboard-period" action="/staff/dashboard">
          <label className="search-field search-region">Reporting period
            <select name="period" defaultValue={days === null ? "all" : String(days)}>
              <option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="all">All time</option>
            </select>
          </label>
          <button type="submit" className="button button-outline">Apply</button>
        </form>
        <Link className="button button-primary" href="/staff/enquiries/new" prefetch={false}>Create enquiry</Link>
      </div>
      <dl className="staff-dashboard-metrics">
        <div><dt><Link href="/staff/enquiries" prefetch={false}>Open package enquiries</Link></dt><dd>{String(metrics?.open_enquiries ?? 0)}</dd></div>
        <div><dt><Link href="/staff/requests" prefetch={false}>Open service and rental requests</Link></dt><dd>{String(metrics?.open_requests ?? 0)}</dd></div>
        <div><dt><Link href="/staff/bookings" prefetch={false}>Bookings created in period</Link></dt><dd>{String(metrics?.bookings ?? 0)}</dd></div>
        <div><dt><Link href="/staff/bookings?status=confirmed" prefetch={false}>Still confirmed from period</Link></dt><dd>{String(metrics?.confirmed ?? 0)}</dd></div>
        <div><dt>Customer accounts opened in period</dt><dd>{String(metrics?.customers ?? 0)}</dd></div>
      </dl>
      <div className="staff-detail-grid">
        <section className="staff-panel staff-detail-panel">
          <h2>Upcoming package departures</h2>
          {departures.length ? <ul className="staff-timeline">{departures.map((item) => <li key={item.reference}>
            <Link className="staff-record-link" href={`/staff/enquiries/${item.reference}#quotation`}>{item.package_title}</Link>
            <p>{item.bookingReference} · <PreferredDate value={item.departure} /></p>
          </li>)}</ul> : <p>No confirmed departures are scheduled.</p>}
        </section>
        <section className="staff-panel staff-detail-panel">
          <h2>Upcoming rental pickups</h2>
          {pickups.length ? <ul className="staff-timeline">{pickups.map((item) => <li key={item.reference}>
            <Link className="staff-record-link" href={`/staff/requests/${item.reference}`}>{item.vehicle}</Link>
            <p>{item.pickup} · {rentalTime(item.starts_at)} · {item.booking_reference}</p>
          </li>)}</ul> : <p>No confirmed pickups are scheduled.</p>}
        </section>
        <section className="staff-panel staff-detail-panel">
          <h2>Recent package enquiries</h2>
          {recent.length ? <ul className="staff-timeline">{recent.map((item) => <li key={item.reference}>
            <Link className="staff-record-link" href={`/staff/enquiries/${item.reference}`}>{item.contact_name}</Link>
            <p>{titles.get(item.package_slug) ?? item.package_slug} · <QueueTime value={item.created_at} /></p>
            <StatusLabel status={item.status} />
          </li>)}</ul> : <p>No package enquiries in this period.</p>}
        </section>
        <section className="staff-panel staff-detail-panel">
          <h2>Recent package bookings</h2>
          {booked.length ? <ul className="staff-timeline">{booked.map((item) => <li key={item.reference}>
            <Link className="staff-record-link" href={`/staff/enquiries/${item.reference}#quotation`}>{item.package_title}</Link>
            <p>{item.bookingReference} · <QueueTime value={item.confirmed_at} /></p>
          </li>)}</ul> : <p>No package bookings in this period.</p>}
        </section>
        {staff.canManageBookings && <>
          <section className="staff-panel staff-detail-panel">
            <h2>Outstanding package balances</h2>
            {balances.length ? <ul className="staff-timeline">{balances.map((balance) => <li key={balance.currency}>
              <strong>{quoteAmount(balance.outstanding, balance.currency)}</strong><p>{balance.unpaid} {balance.unpaid === 1 ? "booking" : "bookings"} with a balance</p>
            </li>)}</ul> : <p>No outstanding confirmed package balances.</p>}
          </section>
          <section className="staff-panel staff-detail-panel">
            <h2>Staff activity</h2>
            <ul className="staff-timeline">{activity.map((item) => <li key={item.id}>
              <strong>{item.name}</strong><p>{item.open} open assignments · {item.confirmations} confirmations in period</p>
            </li>)}</ul>
          </section>
          <section className="staff-panel staff-detail-panel">
            <h2>Monthly net package payments</h2>
            <p>Payments received less refunds, grouped by transaction month and currency.</p>
            {monthly.length ? <ul className="staff-timeline">{monthly.map((item) => <li key={`${item.month}-${item.currency}`}>
              <strong>{item.month}</strong><p>{quoteAmount(item.received, item.currency)}</p>
            </li>)}</ul> : <p>No payment entries in this period.</p>}
          </section>
        </>}
      </div>
    </>
  );
}
