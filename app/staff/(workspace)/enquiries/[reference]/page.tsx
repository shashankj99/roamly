import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { enquirySourceLabel } from "@/app/_components/enquiry-fields";
import { getCatalogueTrip } from "@/app/_data/package-catalogue";
import { readStaffEnquiry } from "@/app/_data/staff-enquiries";
import { queueSearch, readQueueFilters } from "@/app/staff/enquiry-status";
import { PreferredDate, QueueTime, StaffAccount, StatusLabel } from "../../queue-ui";
import { ContactForm } from "./contact-form";
import { BookingOperations } from "./booking-operations";
import { QuotationPanel } from "./quotation-panel";

type Props = PageProps<"/staff/enquiries/[reference]">;
export const metadata: Metadata = { title: "Enquiry details" };

export default function StaffEnquiryPage(props: Props) {
  return (
    <main id="main-content" className="staff-main">
      <Suspense fallback={<p role="status">Loading enquiry…</p>}>
        <EnquiryDetail {...props} />
      </Suspense>
    </main>
  );
}

async function EnquiryDetail({ params, searchParams }: Props) {
  const { reference } = await params;
  const result = await readStaffEnquiry(reference);
  if (!result) notFound();

  const { staff, enquiry, events } = result;
  const trip = getCatalogueTrip(enquiry.package_slug, true);
  const returnSearch = queueSearch(readQueueFilters(await searchParams));

  return (
    <>
      <nav aria-label="Breadcrumb" className="breadcrumb">
        <Link href={`/staff/enquiries${returnSearch}`} prefetch={false}>Package enquiries</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{enquiry.reference}</span>
      </nav>
      <header className="staff-page-heading staff-detail-heading">
        <div>
          <h1>{enquiry.contact_name}</h1>
          <StatusLabel status={enquiry.status} />
        </div>
        <StaffAccount name={staff.name} />
      </header>
      <div className="staff-detail-grid">
        <section className="staff-panel staff-detail-panel" aria-labelledby="request-heading">
          <h2 id="request-heading">Trip request</h2>
          <dl className="staff-record-facts">
            <div><dt>Package</dt><dd>{trip ? <Link href={`/packages/${trip.slug}`} className="text-link">{trip.title}</Link> : enquiry.package_slug}</dd></div>
            <div><dt>Preferred departure</dt><dd><PreferredDate value={enquiry.preferred_date} /></dd></div>
            <div><dt>Travellers</dt><dd>{enquiry.traveller_count}</dd></div>
            <div><dt>Email</dt><dd><a className="text-link" href={`mailto:${encodeURIComponent(enquiry.contact_email).replace("%40", "@")}`}>{enquiry.contact_email}</a></dd></div>
            <div><dt>Received</dt><dd><QueueTime value={enquiry.created_at} /></dd></div>
            <div><dt>Source</dt><dd>{enquirySourceLabel(enquiry.source)}</dd></div>
            <div><dt>Assigned team member</dt><dd>{enquiry.assigned_staff_name ?? "Unassigned"}</dd></div>
          </dl>
          <h3>{enquiry.created_by_name ? "Request details" : "Traveller message"}</h3>
          <p className="staff-message">{enquiry.message ?? "No message provided."}</p>
        </section>
        <section className="staff-panel staff-detail-panel" aria-labelledby="activity">
          <h2 id="activity" tabIndex={-1}>Activity</h2>
          {enquiry.status === "new_enquiry" && <ContactForm reference={reference} returnSearch={returnSearch} />}
          <ol className="staff-timeline">
            {events.map((event) => (
              <li key={event.id}>
                {event.status === "assignment" ? <strong>Assignment updated</strong> : <StatusLabel status={event.status} />}
                <p>{event.name} · <QueueTime value={event.created_at} /></p>
                {event.note && <p className="staff-message">{event.note}</p>}
              </li>
            ))}
            <li>
              <strong>{enquiry.created_by_name ? "Enquiry logged" : "Enquiry received"}</strong>
              <p>{enquiry.created_by_name && <>{enquiry.created_by_name} · </>}<QueueTime value={enquiry.created_at} /></p>
            </li>
          </ol>
        </section>
      </div>
      {enquiry.status !== "new_enquiry" && (
        <QuotationPanel
          enquiryId={enquiry.id} reference={reference} returnSearch={returnSearch}
          preferredDate={enquiry.preferred_date} travellers={enquiry.traveller_count}
          status={enquiry.status} inclusions={trip?.inclusions ?? []} canConfirmBookings={staff.canConfirmBookings}
        />
      )}
      {staff.canManageBookings && (
        <BookingOperations enquiryId={enquiry.id} reference={reference} status={enquiry.status}
          returnSearch={returnSearch} assignedId={enquiry.assigned_staff_id} />
      )}
    </>
  );
}
