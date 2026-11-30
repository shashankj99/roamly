import { randomUUID } from "node:crypto";
import { quoteAmount, quoteDate } from "@/app/_components/quote-terms";
import { SubmissionForm } from "@/app/_components/submission-form";
import { readBookingAssignees, readBookingPayments } from "@/app/_data/booking-operations";
import { todayInNepal } from "@/app/_components/travel-dates";
import { changeAssignment, closeBooking, logOfflineAcceptance, logPayment } from "./operations-actions";

export async function BookingOperations({ enquiryId, reference, status, returnSearch, assignedId }: {
  enquiryId: number; reference: string; status: string; returnSearch: string; assignedId: number | null;
}) {
  const [ledger, staff] = await Promise.all([readBookingPayments(enquiryId), readBookingAssignees()]);
  const action = status === "confirmed"
    ? { outcome: "cancelled" as const, label: "Cancel booking" }
    : status === "pending_confirmation" ? { outcome: "rejected" as const, label: "Reject booking request" } : null;
  return (
    <section className="staff-panel staff-detail-panel staff-quotation" aria-labelledby="booking-operations">
      <h2 id="booking-operations" tabIndex={-1}>Booking management</h2>
      <details className="staff-request-close">
        <summary>Change staff assignment</summary>
        <SubmissionForm id="booking-assign" action={changeAssignment.bind(null, reference, returnSearch)} label="Save assignment"
          fields={[{ name: "assignee", label: "Assigned staff", initial: String(assignedId ?? ""), options: [
            { value: "", label: "Unassigned" }, ...staff.map((person) => ({ value: String(person.id), label: person.name })),
          ] }]} />
      </details>
      {status === "quotation_sent" && <details className="staff-request-close">
        <summary>Record offline quote acceptance</summary>
        <SubmissionForm id="offline-acceptance" action={logOfflineAcceptance.bind(null, reference, returnSearch)} label="Record acceptance"
          fields={[{ name: "note", label: "How and when the traveller accepted", kind: "textarea", required: true, limit: 1000 }]} />
      </details>}
      {ledger && (
        <>
          <dl className="staff-record-facts">
            <div><dt>Net received</dt><dd>{quoteAmount(ledger.received, ledger.currency)}</dd></div>
            {status === "confirmed" && <div><dt>Outstanding</dt><dd>{quoteAmount(ledger.due, ledger.currency)}</dd></div>}
          </dl>
          <h3>Payment history</h3>
          {ledger.entries.length ? (
            <ul className="staff-timeline">
              {ledger.entries.map((entry) => <li key={entry.id}>
                <strong>{entry.kind === "payment" ? "Payment" : "Refund"} · {quoteAmount(entry.amount_minor, ledger.currency)}</strong>
                <p>{quoteDate(entry.occurred_on)} · {entry.method} · Recorded by {entry.staff_name}</p>
              </li>)}
            </ul>
          ) : <p>No offline payments or refunds recorded.</p>}
          {((status === "confirmed" && ledger.due > 0) || ledger.received > 0) && (
            <details className="staff-request-close">
              <summary>Record a completed payment or refund</summary>
              <SubmissionForm action={logPayment.bind(null, reference, returnSearch)} id="booking-payment"
                label="Record entry" hidden={{ entryId: randomUUID() }} fields={[
                  { name: "kind", label: "Entry type", initial: status === "confirmed" && ledger.due > 0 ? "payment" : "refund", options: [
                    ...(status === "confirmed" && ledger.due > 0 ? [{ value: "payment", label: "Payment" }] : []),
                    ...(ledger.received > 0 ? [{ value: "refund", label: "Refund" }] : []),
                  ] },
                  { name: "amount", label: `Amount (${ledger.currency})`, required: true, limit: 12 },
                  { name: "date", label: "Date", kind: "date", max: todayInNepal(), initial: todayInNepal(), required: true },
                  { name: "method", label: "Payment method or external reference", required: true, limit: 100 },
                ]} />
            </details>
          )}
        </>
      )}
      {action && (
        <details className="staff-request-close">
          <summary>{action.label}</summary>
          <p>The traveller’s quotation page will show the updated status. Follow up with the traveller through your agreed contact channel.</p>
          <SubmissionForm action={closeBooking.bind(null, reference, returnSearch, action.outcome)} id="close-booking"
            label={action.label} danger fields={[{ name: "reason", label: "Internal reason", kind: "textarea", required: true, limit: 1000 }]} />
        </details>
      )}
    </section>
  );
}
