import Link from "next/link";
import type { ComponentProps } from "react";
import { bookingServices } from "@/app/_components/direct-search";
import { SubmissionForm } from "@/app/_components/submission-form";
import { todayInNepal } from "@/app/_components/travel-dates";
import { getCustomer } from "@/app/_data/customer-account";
import { sabreMode } from "@/app/_data/sabre-client";
import { canBook, type Offer, type SabreService } from "@/app/_data/sabre-offers";
import { readSabreRun, sabreRunExpired } from "@/app/_data/sabre-sandbox";
import { runCustomerSabreAction } from "./actions";

export function SabreTotal({ total }: { total: Offer["total"] }) {
  const { amount, currency } = total;
  return <strong>{new Intl.NumberFormat("en", { style: "currency", currency, currencyDisplay: "code", maximumFractionDigits: 3 }).format(Number(amount))}</strong>;
}

type Field = ComponentProps<typeof SubmissionForm>["fields"][number];

export async function CustomerSabreSearch({ service, runId }: { service: SabreService; runId?: string }) {
  const customer = await getCustomer();
  const path = `${bookingServices[service].href}?inventory=sabre`;
  const next = runId && /^[a-f0-9-]{36}$/.test(runId) ? `${path}&run=${runId}` : path;
  const flight = service === "flights";
  const mode = sabreMode();
  const candidate = runId && customer?.sitewide ? readSabreRun({ customerId: customer.id }, runId) : undefined;
  const run = candidate?.service === service ? candidate : undefined;
  const expired = run && sabreRunExpired(run);
  const today = todayInNepal();
  const dateAfter = (days: number) => new Date(Date.parse(today) + days * 86_400_000).toISOString().slice(0, 10);
  const fields: Field[] = [
    ...(flight ? [{ name: "origin", label: "Departure airport code", required: true, initial: "DFW", limit: 3 }] : []),
    { name: "destination", label: flight ? "Arrival airport code" : "Nearby airport code", required: true, initial: flight ? "LAX" : "DFW", limit: 3 },
    { name: "start", label: flight ? "Departure date" : "Check-in date", kind: "date", required: true, initial: dateAfter(14), min: today },
    ...(!flight ? [{ name: "end", label: "Check-out date", kind: "date" as const, required: true, initial: dateAfter(16), min: dateAfter(1) }] : []),
  ];
  const runFields: Record<string, string> = run ? { id: run.id, version: String(run.version) } : {};
  const action = (name: Parameters<typeof runCustomerSabreAction>[1]) => runCustomerSabreAction.bind(null, service, name);

  return <>
    <section className="shell booking-sabre-search">
      <div className="booking-search-form">
        <h2>{flight ? "Search Sabre flights" : "Search Sabre hotels"}</h2>
        <p>{mode === "cert" ? "Sabre certification environment. For testing only." : "Sabre demo with simulated availability. For testing only."}
          {" "}{flight ? "One adult and one nonstop, one-way flight." : "One adult and one room."}</p>
        {customer?.sitewide
          ? <SubmissionForm id={`sabre-${service}`} action={action("search")} fields={fields} label={flight ? "Search flights" : "Search hotels"} />
          : <Link className="button button-primary" href={`/account?${new URLSearchParams({ next })}`}>Sign in to search Sabre</Link>}
      </div>
    </section>
    {customer?.sitewide && runId && !run && <p className="shell search-hint" role="status">This Sabre session is unavailable. Start a new search.</p>}
    {expired && <p className="shell search-hint" role="status">This search or checked price has expired. Start a new search.</p>}
    {run?.state === "searched" && !expired && <section className="shell catalogue-results" aria-labelledby="sabre-results">
      <div className="section-heading"><h2 id="sabre-results">{run.offers.length ? "Sabre search results" : "No Sabre offers found"}</h2></div>
      {run.offers.length ? <ul className="booking-results-list">{run.offers.map((offer, index) => <li className="booking-result" key={index}>
        <div><h3>{offer.title}</h3><p>{offer.details}</p></div>
        <div className="booking-result-price"><span>Estimated total</span><SabreTotal total={offer.total} />
          <SubmissionForm id={`sabre-offer-${index}`} action={action("price")} fields={[]} hidden={{ ...runFields, selection: String(index) }} label="Check price" />
        </div>
      </li>)}</ul> : <p>Try a different airport or travel date.</p>}
    </section>}
    {run?.state === "priced" && run.quote && !expired && <section className="shell catalogue-results" aria-labelledby="sabre-price">
      <div className="section-heading"><h2 id="sabre-price">Review checked price</h2></div>
      <div className="resource-card booking-sabre-detail">
        <h3>{run.quote.offer.title}</h3><p>{run.quote.offer.details}</p>
        <p>Checked total <SabreTotal total={run.quote.offer.total} /></p>
        {run.quote.policyText && <p>{run.quote.policyText}</p>}
        {canBook(run.quote, mode) ? <>
          <p>This is a test reservation. You will not be charged. {flight && "No ticket will be issued."}</p>
          <SubmissionForm id="sabre-book" action={action("book")} fields={[]} hidden={runFields} label="Create test reservation" />
        </> : <p role="status">This rate is unavailable for test reservations. Try another rate.</p>}
      </div>
    </section>}
    {run && ["booking", "booked", "cancelling", "cancelled"].includes(run.state) && <section className="shell catalogue-results" aria-labelledby="sabre-reservation">
      <div className="section-heading"><h2 id="sabre-reservation">{run.state === "cancelled" ? "Test reservation cancelled"
        : run.state === "booked" && run.receipt?.confirmed ? "Test reservation created" : "Test reservation needs review"}</h2></div>
      <div className="resource-card booking-sabre-detail">
        <p>{run.mode === "cert" ? "Sabre CERT test reservation" : "Sabre demo reservation"}</p>
        {run.summary && <><h3>{run.summary.title}</h3><p>{run.summary.details}</p><p>Checked total <SabreTotal total={run.summary.total} /></p></>}
        {run.receipt && <p>Reference <strong>{run.receipt.locator}</strong></p>}
        {run.state !== "cancelled" && !run.receipt?.confirmed && <p>Contact the travel team for help before creating another reservation.</p>}
        {run.state === "cancelling" && run.receipt?.confirmed && <p>Contact the travel team to verify the cancellation.</p>}
        {run.state === "booked" && run.mode === mode && <SubmissionForm id="sabre-cancel"
          action={action("cancel")} fields={[]} hidden={runFields} label="Cancel test reservation" danger />}
        {run.state === "booked" && run.mode !== mode && <p>Contact the travel team for help cancelling this test reservation.</p>}
        <Link className="text-link" href="/account#sabre-reservations">View your test reservations</Link>
      </div>
    </section>}
  </>;
}
