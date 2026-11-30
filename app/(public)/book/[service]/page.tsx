import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { bookingServices, readDirectSearch, searchParamsForBooking } from "@/app/_components/direct-search";
import { quoteAmount } from "@/app/_components/quote-terms";
import { rentalTime } from "@/app/_components/rental-terms";
import { SubmissionForm } from "@/app/_components/submission-form";
import { getCustomer } from "@/app/_data/customer-account";
import { bookingService, readDirectOffers, readSelections } from "@/app/_data/direct-booking";
import { availableGateways } from "@/app/_data/sandbox-gateways";
import { confirmDirectBooking } from "./actions";

export const metadata: Metadata = { title: "Review your booking", robots: { index: false, follow: false } };
type Props = PageProps<"/book/[service]">;

export default function BookingPage(props: Props) {
  return <main className="shell content-page checkout-page" id="main-content">
    <Suspense fallback={<p role="status">Loading booking…</p>}><Review {...props} /></Suspense>
  </main>;
}

async function Review({ params, searchParams }: Props) {
  await connection();
  const service = bookingService((await params).service);
  if (!service) notFound();
  const query = await searchParams;
  const selection = readSelections(query.selection);
  const { search, errors } = readDirectSearch(service, query);
  const offer = selection && !errors.length ? readDirectOffers(service, search, selection)[0] : undefined;
  const searchQuery = searchParamsForBooking(search);
  const back = `${bookingServices[service].href}?${searchQuery}`;
  if (!offer || !selection) return <section className="resource-card"><h1>This option is unavailable</h1><Link className="text-link" href={back}>Back to search</Link></section>;
  const customer = await getCustomer();
  const next = `/book/${service}?${searchQuery}&selection=${selection.join(",")}`;
  return <>
    <nav className="breadcrumb" aria-label="Breadcrumb"><Link href={back}>Back to results</Link></nav>
    <header className="page-intro"><h1>Review your booking</h1></header>
    <section className="resource-card"><h2>{offer.title}</h2>
      {offer.sample && <p><strong>Sample reservation</strong> · For testing the booking flow.</p>}
      <p>{offer.summary}</p>
      <p>{rentalTime(offer.start)} to {rentalTime(offer.end)} · Nepal time</p>
      <p>{search.adults + search.children} {search.adults + search.children === 1 ? "traveller" : "travellers"}{service === "hotels" && ` · ${search.rooms} ${search.rooms === 1 ? "room" : "rooms"}`}</p>
      <p><strong>Total {quoteAmount(offer.total, "NPR")}</strong></p>
      <h3>Booking terms</h3><p className="preserve-lines">{offer.terms}</p>
      {customer && !availableGateways().length && <p>Online payment is currently unavailable. You can reserve now and return to checkout from Your trips.</p>}
      {customer ? <SubmissionForm id="direct-booking" action={confirmDirectBooking.bind(null, service, Object.fromEntries(searchQuery), selection.join(","), offer.total, randomUUID())}
        label="Reserve and continue to checkout" fields={[
          { name: "name", label: "Lead traveller’s full name", initial: customer.name ?? "", required: true, limit: 120 },
          { name: "accept", label: "I accept the booking terms", kind: "checkbox", required: true },
        ]} /> : <Link className="button button-primary" href={`/account?${new URLSearchParams({ next })}`}>Sign in to book</Link>}
    </section>
  </>;
}
