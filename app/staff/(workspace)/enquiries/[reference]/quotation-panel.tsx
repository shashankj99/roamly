import { quoteAmount, quoteDate } from "@/app/_components/quote-terms";
import { todayInNepal } from "@/app/_components/travel-dates";
import { gmailConfigured } from "@/app/_data/mailer";
import { agencySiteOrigin } from "@/app/_data/site-settings";
import { SubmissionForm } from "@/app/_components/submission-form";
import { emailTravellerUpdate } from "./quote-actions";
import { readStaffPackageQuote } from "@/app/_data/package-quotes";
import { QueueTime } from "../../queue-ui";
import { QuoteForm, QuoteSharing } from "./quote-form";

export async function QuotationPanel({ enquiryId, reference, returnSearch, preferredDate, travellers, status, inclusions, canConfirmBookings }: {
  enquiryId: number;
  reference: string;
  returnSearch: string;
  preferredDate: string | null;
  travellers: number;
  status: string;
  inclusions: string[];
  canConfirmBookings: boolean;
}) {
  const quote = await readStaffPackageQuote(enquiryId);
  if (!quote && status !== "contacted") return null;

  const today = todayInNepal();
  const canShare = status === "contacted" && !quote?.sharedAt && Boolean(quote?.token) && Boolean(quote && quote.validUntil >= today);
  const canEmail = gmailConfigured() && agencySiteOrigin();
  const stage = quote?.acceptedAt ? "Response received" : quote?.sharedAt ? "Sent" : quote?.issuedAt ? "Finalized" : "Draft";
  return (
    <section className="staff-panel staff-detail-panel staff-quotation" aria-labelledby="quotation">
      <header className="staff-quote-heading">
        <h2 id="quotation" tabIndex={-1}>Quotation</h2>
        {quote && <p>{quote.reference} · {stage}</p>}
      </header>

      {quote?.token ? (
        <>
          <dl className="staff-record-facts">
            <div><dt>Travel dates</dt><dd>{quoteDate(quote.departure)} to {quoteDate(quote.returnDate)}</dd></div>
            <div><dt>Travellers</dt><dd>{quote.travellers}</dd></div>
            <div><dt>Total for the group</dt><dd>{quoteAmount(quote.totalMinor, quote.currency)}</dd></div>
            <div><dt>Valid through</dt><dd>{quoteDate(quote.validUntil)}{quote.validUntil < today ? " (expired)" : ""}</dd></div>
            {quote.sharedAt && <div><dt>Recorded as sent</dt><dd><QueueTime value={quote.sharedAt} /></dd></div>}
            {quote.acceptedAt && <div><dt>Traveller response</dt><dd><QueueTime value={quote.acceptedAt} /></dd></div>}
            {quote.bookingReference && <div><dt>Booking reference</dt><dd>{quote.bookingReference}</dd></div>}
            {quote.bookedAt && <div><dt>Booking confirmed</dt><dd><QueueTime value={quote.bookedAt} /></dd></div>}
          </dl>
          {status === "pending_confirmation" && quote.acceptedAt && canConfirmBookings && quote.departure < today && (
            <p className="staff-quote-help staff-quote-departure">The quoted departure has passed. Contact the traveller before proceeding.</p>
          )}
          <QuoteSharing
            reference={reference} returnSearch={returnSearch} token={quote.token}
            canMarkSent={canShare}
            canConfirm={status === "pending_confirmation" && Boolean(quote.acceptedAt) && canConfirmBookings && quote.departure >= today}
          />
          {canEmail && (canShare || status === "confirmed") && <SubmissionForm
            id="email-quote-update" fields={[]} label={canShare ? "Email quotation" : "Email booking confirmation"}
            action={emailTravellerUpdate.bind(null, reference, canShare ? "quote" : "confirmation")} />}
        </>
      ) : status === "contacted" && (
        <QuoteForm
          key={quote?.revision ?? 0}
          reference={reference}
          returnSearch={returnSearch}
          today={today}
          revision={quote?.revision ?? 0}
          initial={{
            departure: quote?.departure ?? (preferredDate && preferredDate >= today ? preferredDate : ""),
            returnDate: quote?.returnDate ?? "",
            validUntil: quote?.validUntil ?? "",
            travellers: String(quote?.travellers ?? travellers),
            currency: quote?.currency ?? "NPR",
            total: quote ? (quote.totalMinor / 100).toFixed(2) : "",
            inclusions: quote?.inclusions ?? inclusions.join("\n"),
            terms: quote?.terms ?? "",
          }}
        />
      )}
    </section>
  );
}
