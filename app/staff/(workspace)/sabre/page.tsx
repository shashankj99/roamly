import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { todayInNepal } from "@/app/_components/travel-dates";
import { sabreMode } from "@/app/_data/sabre-client";
import { canBook, type Offer } from "@/app/_data/sabre-offers";
import { readSabreRun, recentSabreRuns, sabreRunExpired } from "@/app/_data/sabre-sandbox";
import { requireStaff } from "@/app/_data/staff-session";
import { StaffAccount } from "../queue-ui";
import { SabreForm } from "./form";

export const metadata: Metadata = { title: "Sabre sandbox" };
type Props = Pick<PageProps<"/staff/sabre">, "searchParams">;

export default function Page({ searchParams }: Props) {
  return <main id="main-content" className="staff-main">
    <Suspense fallback={<p role="status">Loading Sabre sandbox…</p>}><Sandbox searchParams={searchParams} /></Suspense>
  </main>;
}

function Total({ offer }: { offer: Offer }) {
  const { amount, currency } = offer.total;
  return <strong>{new Intl.NumberFormat("en", { style: "currency", currency, currencyDisplay: "code", maximumFractionDigits: 3 }).format(Number(amount))}</strong>;
}

async function Sandbox({ searchParams }: Props) {
  const staff = await requireStaff();
  if (!staff.isAdmin) notFound();
  const query = await searchParams;
  const selectedRun = typeof query.run === "string" ? readSabreRun({ staffId: staff.id }, query.run) : undefined;
  const mode = sabreMode();
  const run = selectedRun?.mode === mode ? selectedRun : undefined;
  const service = run?.service ?? (query.service === "hotels" ? "hotels" : "flights");
  const flights = service === "flights";
  const today = todayInNepal();
  const dateAfter = (days: number) => new Date(Date.parse(today) + days * 86_400_000).toISOString().slice(0, 10);
  const recent = recentSabreRuns({ staffId: staff.id }, mode).slice(0, 8);
  const issue = query.issue === "1";
  const expired = run && sabreRunExpired(run);
  return <>
    <header className="staff-page-heading"><h1>Sabre sandbox</h1><StaffAccount name={staff.name} /></header>
    <p className="sabre-mode">{mode === "demo"
      ? "Local demo · Simulated inventory and reservations. No Sabre account required."
      : "Sabre CERT · Requests use test credentials and a synthetic traveller."}</p>
    <nav className="staff-tabs cms-tabs" aria-label="Sabre services">
      <Link href="/staff/sabre?service=flights" aria-current={flights ? "page" : undefined}>Flights</Link>
      <Link href="/staff/sabre?service=hotels" aria-current={!flights ? "page" : undefined}>Hotels</Link>
    </nav>
    <section className="staff-panel staff-detail-panel sabre-panel">
      <h2>{flights ? "Search one-way, nonstop flights" : "Search hotels near an airport"}</h2>
      <p>{flights ? "One adult passenger · ATPCO fares" : "One room · One adult guest"}</p>
      <SabreForm key={service} action="search" label={flights ? "Search flights" : "Search hotels"}>
        <input type="hidden" name="service" value={service} />
        <div className="sabre-fields">
          {flights && <label className="search-field">Departure airport<input name="origin" required pattern="[A-Za-z]{3}" maxLength={3} defaultValue="DFW" /></label>}
          <label className="search-field">{flights ? "Arrival airport" : "Nearby airport"}<input name="destination" required pattern="[A-Za-z]{3}" maxLength={3} defaultValue={flights ? "LAX" : "DFW"} /></label>
          <label className="search-field">{flights ? "Departure date" : "Check-in"}<input name="start" required type="date" min={today} defaultValue={dateAfter(14)} /></label>
          {!flights && <label className="search-field">Check-out<input name="end" required type="date" min={dateAfter(1)} defaultValue={dateAfter(16)} /></label>}
        </div>
      </SabreForm>
    </section>
    {query.run && !run && <p role="status">This sandbox session has expired or is unavailable. Start a new search.</p>}
    {expired && <p role="status">This search or price check has expired. Start a new search.</p>}
    {run?.state === "searched" && !expired && <section className="staff-panel staff-detail-panel sabre-panel">
      <h2>{run.offers.length ? "Available offers" : "No bookable offers found"}</h2>
      {run.offers.length ? <ul className="sabre-results">{run.offers.map((offer, index) => <li key={index}>
        <div><h3>{offer.title}</h3><p>{offer.details}</p><p>{flights ? "Search total " : "Estimated stay total "}<Total offer={offer} /></p></div>
        <SabreForm action="price" label="Check price" id={run.id} version={run.version} selection={index} />
      </li>)}</ul> : <p>Try another airport or travel date.</p>}
    </section>}
    {run?.state === "priced" && run.quote && !expired && <section className="staff-panel staff-detail-panel sabre-panel">
      <h2>Review checked price</h2>
      <h3>{run.quote.offer.title}</h3>
      <p>{run.quote.offer.details}</p>
      <p>{flights ? "Checked fare " : "Checked stay total "}<Total offer={run.quote.offer} /></p>
      {run.quote.policyText && <p>{run.quote.policyText}</p>}
      {canBook(run.quote, mode)
        ? <SabreForm action="book" label={mode === "demo" ? "Create sample reservation" : "Create CERT reservation"} id={run.id} version={run.version} />
        : <p role="status">This room needs a configured CERT agency address and a supported test payment policy. Try a different rate or check the CERT settings.</p>}
    </section>}
    {run && (run.receipt || run.state === "booking") && <section className="staff-panel staff-detail-panel sabre-panel">
      <h2>{run.state === "cancelled" ? "Reservation cancelled" : run.state === "cancelling" ? "Cancellation needs review"
        : run.state === "booking" ? "Booking needs review" : run.receipt?.confirmed ? "Reservation created" : "Reservation status needs review"}</h2>
      {run.receipt && <p>Reference <strong>{run.receipt.locator}</strong>{run.receipt.supplierReference && <> · Supplier reference <strong>{run.receipt.supplierReference}</strong></>}</p>}
      {run.state === "booked" && flights && run.receipt?.confirmed && <p>This flight reservation is unticketed.</p>}
      {(run.state === "booking" || run.state === "cancelling") && <p role="status">
        {issue ? "The request ended without a verified result. " : "There is no verified result yet. "}
        Check the reservation in Sabre CERT before attempting another booking or cancellation. Run ID <code>{run.id}</code>
      </p>}
      {run.state === "booked" && <SabreForm action="cancel" label={mode === "demo" ? "Cancel sample reservation" : "Cancel CERT reservation"} id={run.id} version={run.version} />}
    </section>}
    {issue && run && !["booking", "cancelling"].includes(run.state) && <p role="alert">This action could not be completed. Review the current result or start a new search.</p>}
    {recent.length > 0 && <section className="staff-panel staff-detail-panel sabre-panel">
      <h2>Recent sandbox reservations</h2>
      <ul>{recent.map(row => {
        const receipt = row.receipt;
        return <li key={row.id}><Link className="staff-record-link" href={`/staff/sabre?run=${row.id}`}>
          {receipt?.locator ?? "Booking needs review"} · {row.service === "flights" ? "Flight" : "Hotel"}
          {row.state === "cancelled" ? " · Cancelled" : row.state === "cancelling" ? " · Cancellation needs review" : ""}
        </Link></li>;
      })}</ul>
    </section>}
  </>;
}
