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
type RecentBooking = { reference: string; bookingReference: string; title: string; confirmed_at: string; kind: "package" | "rental" | "direct" };
type Pickup = { reference: string; booking_reference: string; vehicle: string; starts_at: string; pickup: string };
type Balance = { currency: QuoteCurrency; outstanding: number; unpaid: number };
type Monthly = { month: string; currency: QuoteCurrency; received: number };
type StaffActivity = { id: number; name: string; is_agent: number; open: number; confirmed_assignments: number; confirmations: number };

export const metadata: Metadata = { title: "Operations dashboard" };
type Props = PageProps<"/staff/dashboard">;

export default function DashboardPage({ searchParams, reportingPath = "/staff/dashboard" }: Pick<Props, "searchParams"> & { reportingPath?: string }) {
  return <main id="main-content" className="staff-main">
    <Suspense fallback={<p role="status">Loading operations dashboard…</p>}><Dashboard searchParams={searchParams} reportingPath={reportingPath} /></Suspense>
  </main>;
}

async function Dashboard({ searchParams, reportingPath }: Pick<Props, "searchParams"> & { reportingPath: string }) {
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
        + (SELECT count(*) FROM rental_request_events WHERE status = 'confirmed' AND created_at >= ?)
        + (SELECT count(*) FROM direct_bookings WHERE is_sample = 0 AND created_at >= ?) AS bookings,
      (SELECT count(*) FROM package_bookings b JOIN package_enquiries e ON e.id = b.enquiry_id WHERE e.status = 'confirmed' AND b.confirmed_at >= ?)
        + (SELECT count(*) FROM rental_request_events ev JOIN rental_requests r ON r.id = ev.request_id WHERE ev.status = 'confirmed' AND r.status = 'confirmed' AND ev.created_at >= ?)
        + (SELECT count(*) FROM direct_bookings WHERE is_sample = 0 AND status = 'confirmed' AND created_at >= ?) AS confirmed,
      (SELECT count(*) FROM customer_users WHERE created_at >= ?) AS customers
  `).get(utcStart, utcStart, utcStart, utcStart, utcStart, utcStart, utcStart);
  const titles = new Map(getCatalogue({ includeHidden: true }).map(({ slug, title }) => [slug, title]));
  const recent = db.prepare(`
    SELECT reference, package_slug, status, contact_name, created_at FROM package_enquiries
    WHERE created_at >= ? ORDER BY created_at DESC, id DESC LIMIT 5
  `).all(utcStart) as RecentEnquiry[];
  const booked = db.prepare(`
    SELECT * FROM (
      SELECT e.reference, b.reference AS bookingReference, q.package_title AS title, b.confirmed_at, 'package' AS kind
      FROM package_bookings b JOIN package_enquiries e ON e.id = b.enquiry_id JOIN package_quotes q ON q.enquiry_id = e.id
      WHERE b.confirmed_at >= ?
      UNION ALL
      SELECT r.reference, r.booking_reference, r.vehicle, MAX(e.created_at), 'rental'
      FROM rental_requests r JOIN rental_request_events e ON e.request_id = r.id
      WHERE r.booking_reference IS NOT NULL AND e.status = 'confirmed' AND e.created_at >= ? GROUP BY r.id
      UNION ALL
      SELECT reference, reference, title, created_at, 'direct' FROM direct_bookings WHERE is_sample = 0 AND created_at >= ?
    ) ORDER BY confirmed_at DESC, bookingReference DESC LIMIT 5
  `).all(utcStart, utcStart, utcStart) as RecentBooking[];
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
  const directUpcoming = db.prepare("SELECT reference, title, service, starts_at FROM direct_bookings WHERE is_sample = 0 AND status = 'confirmed' AND starts_at >= ? ORDER BY starts_at LIMIT 6")
    .all(nepalNow()) as { reference: string; title: string; service: string; starts_at: string }[];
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
  const totals = staff.canManageBookings ? db.prepare(`
    SELECT q.currency, SUM(CASE WHEN p.kind = 'payment' THEN p.amount_minor ELSE -p.amount_minor END) AS received
    FROM booking_payments AS p JOIN package_quotes AS q ON q.enquiry_id = p.enquiry_id
    WHERE p.occurred_on >= ? GROUP BY q.currency ORDER BY q.currency
  `).all(start) as Pick<Monthly, "currency" | "received">[] : [];
  const activity = staff.canManageBookings ? db.prepare(`
    SELECT staff.id, staff.name, staff.is_agent,
      (SELECT count(*) FROM package_enquiries WHERE assigned_staff_id = staff.id
        AND status NOT IN ('confirmed', 'cancelled', 'rejected')) AS open,
      (SELECT count(*) FROM package_enquiries e JOIN package_bookings b ON b.enquiry_id = e.id
        WHERE e.assigned_staff_id = staff.id AND e.status = 'confirmed' AND b.confirmed_at >= ?) AS confirmed_assignments,
      (SELECT count(*) FROM package_bookings WHERE confirmed_by = staff.id AND confirmed_at >= ?)
        + (SELECT count(*) FROM rental_request_events WHERE staff_id = staff.id AND status = 'confirmed' AND created_at >= ?) AS confirmations
    FROM staff_users AS staff WHERE staff.disabled_at IS NULL ORDER BY staff.name, staff.id
  `).all(utcStart, utcStart, utcStart) as StaffActivity[] : [];
  const upcoming = [
    ...directUpcoming.map((item) => ({
      href: `/staff/bookings/${item.reference}`, title: item.title,
      detail: `${item.reference}`, date: rentalTime(item.starts_at), order: item.starts_at,
    })),
    ...departures.map((item) => ({
      href: `/staff/enquiries/${item.reference}#quotation`, title: item.package_title,
      detail: `Package · ${item.bookingReference}`, date: <PreferredDate value={item.departure} />, order: item.departure,
    })),
    ...pickups.map((item) => ({
      href: `/staff/requests/${item.reference}`, title: item.vehicle,
      detail: `Rental · ${item.pickup} · ${item.booking_reference}`, date: rentalTime(item.starts_at), order: item.starts_at,
    })),
  ].sort((a, b) => a.order.localeCompare(b.order)).slice(0, 6);
  const periodLabel = days === null ? "All time" : `Last ${days} days`;
  return <>
    <header className="staff-page-heading dashboard-heading"><h1>Overview</h1><StaffAccount name={staff.name} /></header>
    <section aria-labelledby="dashboard-work">
      <div className="staff-dashboard-toolbar">
        <h2 id="dashboard-work">Agency operations</h2>
        <Link className="button button-primary" href="/staff/enquiries/new" prefetch={false}>Create enquiry</Link>
      </div>
      <dl className="staff-dashboard-metrics">
        <Metric title="Open package enquiries" value={metrics?.open_enquiries} href="/staff/enquiries" />
        <Metric title="Open service and rental requests" value={metrics?.open_requests} href="/staff/requests" />
        {staff.canManageBookings && <div><dt>Outstanding package balances</dt><dd className="dashboard-amount">
          {balances.length ? balances.map((item) => <span key={item.currency}>{quoteAmount(item.outstanding, item.currency)}</span>) : "None"}
        </dd>{balances.length > 0 && <small>{balances.reduce((total, item) => total + item.unpaid, 0)} bookings with a balance</small>}</div>}
      </dl>
      <div className="dashboard-queues dashboard-work-queues">
        <section className="staff-panel">
          <div className="staff-table-heading"><h3>Recent enquiries</h3><Link className="text-link" href="/staff/enquiries">View enquiries</Link></div>
          {recent.length ? <ul className="dashboard-rows">{recent.map((item) => <li key={item.reference}>
            <div><Link className="staff-record-link" href={`/staff/enquiries/${item.reference}`}>{item.contact_name}</Link>
              <span className="staff-table-secondary">{titles.get(item.package_slug) ?? item.package_slug} · <QueueTime value={item.created_at} /></span>
            </div><StatusLabel status={item.status} />
          </li>)}</ul> : <p className="staff-empty">No enquiries in this period.</p>}
        </section>
        <section className="staff-panel">
          <div className="staff-table-heading"><h3>Upcoming travel and stays</h3><Link className="text-link" href="/staff/bookings">View bookings</Link></div>
          {upcoming.length ? <ul className="dashboard-rows">{upcoming.map((item) => <li key={item.href}>
            <div><Link className="staff-record-link" href={item.href}>{item.title}</Link><span className="staff-table-secondary">{item.detail}</span></div>
            <span className="dashboard-date">{item.date}</span>
          </li>)}</ul> : <p className="staff-empty">No departures or pickups scheduled.</p>}
        </section>
        <section className="staff-panel">
          <div className="staff-table-heading"><h3>Recent bookings</h3><Link className="text-link" href="/staff/bookings">View bookings</Link></div>
          {booked.length ? <ul className="dashboard-rows">{booked.map((item) => <li key={item.reference}>
            <div><Link className="staff-record-link" href={item.kind === "direct" ? `/staff/bookings/${item.reference}` : item.kind === "rental" ? `/staff/requests/${item.reference}` : `/staff/enquiries/${item.reference}#quotation`}>{item.title}</Link>
              <span className="staff-table-secondary">{item.bookingReference}</span></div>
            <QueueTime value={item.confirmed_at} />
          </li>)}</ul> : <p className="staff-empty">No bookings in this period.</p>}
        </section>
      </div>
    </section>
    <section aria-labelledby="dashboard-reporting" className="dashboard-reporting">
      <div className="staff-dashboard-toolbar">
        <h2 id="dashboard-reporting">Reporting</h2>
        <nav className="staff-tabs dashboard-period" aria-label="Reporting period">
          {[["30", "30 days"], ["90", "90 days"], ["all", "All time"]].map(([value, label]) =>
            <Link key={value} href={`${reportingPath}?period=${value}`} aria-current={String(days ?? "all") === value ? "page" : undefined}>{label}</Link>)}
        </nav>
      </div>
      <dl className="staff-dashboard-metrics" aria-label={periodLabel}>
        <Metric title="Bookings created" value={metrics?.bookings} href="/staff/bookings" />
        <Metric title="Bookings still confirmed" value={metrics?.confirmed} href="/staff/bookings?status=confirmed" />
        <Metric title="New customer accounts" value={metrics?.customers} href={staff.canManageBookings ? "/staff/customers" : undefined} />
        {staff.canManageBookings && <div><dt>Net package payments</dt><dd className="dashboard-amount">
          {totals.length ? totals.map((item) => <span key={item.currency}>{quoteAmount(item.received, item.currency)}</span>) : "None"}
        </dd></div>}
      </dl>
      {staff.canManageBookings && <div className="dashboard-queues">
        <section className="staff-panel">
          <div className="staff-table-heading"><h3>Staff and agent activity</h3></div>
          <ul className="dashboard-rows">{activity.map((item) => <li key={item.id}>
            <div><strong>{item.name}</strong><span className="staff-table-secondary">{item.is_agent ? "Agent" : "Staff"} · {item.open} open assignments</span></div>
            <div className="dashboard-date">{item.confirmed_assignments} assigned bookings confirmed{!item.is_agent && <span className="staff-table-secondary">{item.confirmations} confirmations recorded</span>}</div>
          </li>)}</ul>
        </section>
        <section className="staff-panel">
          <div className="staff-table-heading"><h3>Monthly net package payments</h3></div>
          {monthly.length ? <ul className="dashboard-rows">{monthly.map((item) => <li key={`${item.month}-${item.currency}`}>
            <span>{item.month} · {item.currency}</span><strong>{quoteAmount(item.received, item.currency)}</strong>
          </li>)}</ul> : <p className="staff-empty">No payments or refunds in this period.</p>}
        </section>
      </div>}
    </section>
  </>;
}

function Metric({ title, value, href }: { title: string; value: unknown; href?: string }) {
  return <div><dt>{href ? <Link href={href} prefetch={false}>{title}</Link> : title}</dt><dd>{String(value ?? 0)}</dd></div>;
}
