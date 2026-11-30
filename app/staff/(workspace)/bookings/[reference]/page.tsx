import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { bookingServices } from "@/app/_components/direct-search";
import { quoteAmount } from "@/app/_components/quote-terms";
import { rentalTime } from "@/app/_components/rental-terms";
import { SubmissionForm } from "@/app/_components/submission-form";
import { getDatabase } from "@/app/_data/database";
import type { DirectBooking } from "@/app/_data/direct-booking";
import { requireStaff } from "@/app/_data/staff-session";
import { StaffAccount, StatusLabel } from "../../queue-ui";
import { cancelReservation } from "./actions";

export const metadata: Metadata = { title: "Reservation details" };
type Props = PageProps<"/staff/bookings/[reference]">;

export default function Page({ params }: Props) {
  return <main id="main-content" className="staff-main"><Suspense fallback={<p role="status">Loading reservation…</p>}><Reservation params={params} /></Suspense></main>;
}

async function Reservation({ params }: Pick<Props, "params">) {
  const staff = await requireStaff();
  const { reference } = await params;
  const record = getDatabase().prepare("SELECT * FROM direct_bookings WHERE reference = ?").get(reference) as DirectBooking | undefined;
  if (!record) notFound();
  return <>
    <header className="staff-page-heading"><div><Link className="text-link" href="/staff/bookings">All bookings</Link><h1>{record.title}</h1></div><StaffAccount name={staff.name} /></header>
    <section className="staff-panel staff-detail-panel">
      <h2>{bookingServices[record.service].label} · {reference}</h2>
      {Boolean(record.is_sample) && <p>Sample reservation</p>}
      <dl className="staff-record-facts">
        <div><dt>Status</dt><dd><StatusLabel status={record.status} /></dd></div>
        <div><dt>Lead traveller</dt><dd>{record.contact_name} · {record.email}</dd></div>
        <div><dt>Details</dt><dd>{record.summary}</dd></div>
        <div><dt>Dates (Nepal time)</dt><dd>{rentalTime(record.starts_at)} to {rentalTime(record.ends_at)}</dd></div>
        <div><dt>Travellers</dt><dd>{record.travellers}</dd></div>
        <div><dt>Booking total</dt><dd>{quoteAmount(record.total_minor, "NPR")}</dd></div>
      </dl>
      <h3>Booking terms</h3><p className="staff-message">{record.terms}</p>
      {record.status === "cancelled" && <p className="form-receipt" role="status">Reservation cancelled. Availability has been released.</p>}
      {staff.canManageBookings && record.status === "confirmed" && <details className="staff-request-close"><summary>Cancel reservation</summary>
        <SubmissionForm id="cancel-reservation" action={cancelReservation.bind(null, reference)} danger label="Cancel reservation"
          fields={[{ name: "confirm", label: "Cancel this reservation and release the inventory", kind: "checkbox", required: true }]} />
      </details>}
    </section>
  </>;
}
