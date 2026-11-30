import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { contactTopics, readContactTopic } from "@/app/_components/site-content";
import { rentalStatuses, rentalTime } from "@/app/_components/rental-terms";
import { quoteAmount } from "@/app/_components/quote-terms";
import { SubmissionForm } from "@/app/_components/submission-form";
import { readStaffRequest } from "@/app/_data/staff-requests";
import { QueueTime, StaffAccount } from "../../queue-ui";
import { markRequestHandled, updateRentalRequest } from "../actions";

export const metadata: Metadata = { title: "Staff request details" };
type Props = PageProps<"/staff/requests/[reference]">;

export default function RequestPage({ params }: Props) {
  return (
    <main id="main-content" className="staff-main">
      <Suspense fallback={<p role="status">Loading request…</p>}><RequestDetail params={params} /></Suspense>
    </main>
  );
}

async function RequestDetail({ params }: Pick<Props, "params">) {
  const { reference } = await params;
  const result = await readStaffRequest(reference);
  if (!result) notFound();
  const { request, staff } = result;

  return (
    <>
      <nav className="breadcrumb" aria-label="Breadcrumb"><Link href="/staff/requests" prefetch={false}>Service and rental requests</Link><span aria-hidden="true">/</span><span aria-current="page">{reference}</span></nav>
      <header className="staff-page-heading"><h1>{request.name}</h1><StaffAccount name={staff.name} /></header>
      <div className="staff-detail-grid">
        <section className="staff-panel staff-detail-panel" aria-labelledby="request-details">
          <h2 id="request-details">{result.kind === "contact" ? contactTopics[readContactTopic(result.request.topic)] : result.request.vehicle}</h2>
          <dl className="staff-record-facts">
            <div><dt>Email</dt><dd><a className="text-link" href={`mailto:${encodeURIComponent(request.email).replace("%40", "@")}`}>{request.email}</a></dd></div>
            <div><dt>Received</dt><dd><QueueTime value={request.created_at} /></dd></div>
            {result.kind === "rental" && <>
              <div><dt>Provider</dt><dd>{result.request.provider}</dd></div>
              <div><dt>Pickup</dt><dd>{result.request.pickup} · {rentalTime(result.request.starts_at)}</dd></div>
              <div><dt>Return</dt><dd>{result.request.dropoff} · {rentalTime(result.request.ends_at)}</dd></div>
              <div><dt>Listed daily rate</dt><dd>{result.request.rate_on_request ? "Rate on request" : quoteAmount(result.request.daily_minor, result.request.currency)}</dd></div>
              {result.request.quote_minor !== null && <div><dt>Quoted total</dt><dd>{quoteAmount(result.request.quote_minor, result.request.currency)}</dd></div>}
              {result.request.booking_reference && <div><dt>Booking reference</dt><dd>{result.request.booking_reference}</dd></div>}
            </>}
          </dl>
          <h3>Traveller message</h3><p className="staff-message">{request.message || "No message provided."}</p>
          {result.kind === "rental" && <>
            <h3>Provider terms at enquiry</h3><p className="staff-message">{result.request.terms}</p>
            {result.request.quote_terms && <><h3>Quoted terms</h3><p className="staff-message">{result.request.quote_terms}</p></>}
          </>}
        </section>
        <section className="staff-panel staff-detail-panel" aria-labelledby="request-activity">
          <h2 id="request-activity">Activity</h2>
          {result.kind === "contact" ? (
            result.request.handled_at ? (
              <p>Marked handled by {result.request.handled_by_name} · <QueueTime value={result.request.handled_at} /></p>
            ) : (
              <SubmissionForm id="handle" label="Mark handled" action={markRequestHandled.bind(null, reference)} fields={[]} />
            )
          ) : (
            <>
              <p className="staff-status">{result.request.status === "closed" && result.request.booking_reference ? "Cancelled" : rentalStatuses[result.request.status]}</p>
              {result.request.status === "requested" && <SubmissionForm
                id="quote-rental" label="Record shared quote" action={updateRentalRequest.bind(null, reference, "quoted")}
                fields={[
                  ...(result.request.rate_on_request ? [{ name: "provider", label: "Verified rental provider", required: true, limit: 120 }] : []),
                  { name: "amount", label: `Quoted total (${result.request.currency})`, required: true, limit: 12 },
                  { name: "terms", label: "Quoted terms, fees and inclusions", kind: "textarea", required: true, limit: 2000 },
                  { name: "verified", label: "I checked availability and price with the provider and shared the quote with the traveller.", kind: "checkbox", required: true },
                ]}
              />}
              {result.request.status === "quoted" && staff.canConfirmBookings && <SubmissionForm
                id="confirm-rental" label="Confirm rental" action={updateRentalRequest.bind(null, reference, "confirmed")}
                fields={[
                  { name: "note", label: "Acceptance details", kind: "textarea", required: true, limit: 1000 },
                  { name: "verified", label: "The traveller accepted the quoted terms and the provider confirmed availability.", kind: "checkbox", required: true },
                ]}
              />}
              {(result.request.status === "requested" || result.request.status === "quoted") && (
                <details className="staff-request-close">
                  <summary>Close request</summary>
                  <SubmissionForm id="close-rental" label="Close request" action={updateRentalRequest.bind(null, reference, "closed")}
                    fields={[{ name: "note", label: "Reason for closing", kind: "textarea", required: true, limit: 1000 }]} />
                </details>
              )}
              {result.request.status === "confirmed" && staff.canManageBookings && <details className="staff-request-close">
                <summary>Cancel booking</summary>
                <SubmissionForm id="cancel-rental" label="Cancel rental booking" action={updateRentalRequest.bind(null, reference, "cancelled")}
                  fields={[{ name: "note", label: "Reason for cancellation", kind: "textarea", required: true, limit: 1000 }]} />
              </details>}
              <ol className="staff-timeline">{result.events.map((event) => <li key={event.id}>
                <strong>{event.status === "cancelled" ? "Cancelled" : rentalStatuses[event.status]}</strong><p>{event.staff_name} · <QueueTime value={event.created_at} /></p>
                {event.note && <p className="staff-message">{event.note}</p>}
              </li>)}</ol>
            </>
          )}
        </section>
      </div>
    </>
  );
}
