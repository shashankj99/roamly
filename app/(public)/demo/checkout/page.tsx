import { randomBytes, randomUUID } from "node:crypto";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { demoSearchParams, demoService, demoServices, searchDemo, type DemoQuery } from "@/app/_components/demo-search";
import { quoteAmount } from "@/app/_components/quote-terms";
import { SubmissionForm } from "@/app/_components/submission-form";
import { availableDemoOffers } from "@/app/_data/demo-bookings";
import { confirmDemoBooking } from "./actions";

export const metadata: Metadata = { title: "Demo checkout", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default function DemoCheckout({ searchParams }: PageProps<"/demo/checkout">) {
  return (
    <main id="main-content" className="shell content-page demo-checkout">
      <Suspense fallback={<p role="status">Loading checkout…</p>}><CheckoutContent searchParams={searchParams} /></Suspense>
    </main>
  );
}

async function CheckoutContent({ searchParams }: { searchParams: Promise<DemoQuery> }) {
  await connection();
  const params = await searchParams;
  const service = demoService(params.service);
  const config = service && demoServices[service];
  const search = service && searchDemo(service, params);
  const available = service && search && !search.errors.length && availableDemoOffers(service, search.values);
  const offer = available ? available.find(({ id }) => id === params.selection) : undefined;
  if (!service || !config || !search || !offer) {
    return <>
      <header className="page-intro"><h1>Choose another option</h1><p>This selection is unavailable. Return to search for current demo options.</p></header>
      <Link className="button button-primary" href={config ? config.path : "/services"}>Back to {config ? config.label.toLowerCase() : "services"}</Link>
    </>;
  }

  const query = demoSearchParams(service, search.values).toString();
  const action = confirmDemoBooking.bind(null, {
    service, offerId: offer.id, query, total: offer.totalMinor, currency: offer.currency,
    submissionId: randomUUID(), browserToken: randomBytes(24).toString("hex"),
  });

  return (
    <>
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link href={`${config.path}?${query}`}>{config.label} results</Link>
        <span aria-hidden="true">/</span><span aria-current="page">Checkout</span>
      </nav>
      <header className="page-intro"><h1>Review your booking</h1><p>Check your selection and confirm with simulated payment.</p></header>
      <div className="demo-checkout-grid">
        <aside className="demo-summary" aria-labelledby="demo-summary-heading">
          <p className="demo-provider">{offer.provider}</p>
          <h2 id="demo-summary-heading">{offer.title}</h2>
          <dl>
            <div><dt>Destination or route</dt><dd>{offer.route}</dd></div>
            <div><dt>Travel dates</dt><dd>{offer.schedule}</dd></div>
            <div><dt>Booking details</dt><dd>{offer.details}</dd></div>
          </dl>
          <p className="demo-total"><span>Total</span><strong>{quoteAmount(offer.totalMinor, offer.currency)}</strong></p>
        </aside>
        <section className="demo-checkout-form resource-card" aria-labelledby="demo-contact-heading">
          <h2 id="demo-contact-heading">Booking contact</h2>
          <p>Use the sample details provided. A confirmation will appear here after booking.</p>
          <SubmissionForm id="demo-checkout" action={action} label="Confirm demo booking" fields={[
            { name: "name", label: "Full name", initial: "Demo Traveller", required: true, limit: 120 },
            { name: "email", label: "Email address", initial: "traveller@example.com", kind: "email", required: true, limit: 254 },
          ]} />
          <p className="demo-payment-note"><strong>Simulated payment.</strong> No money is charged and no supplier reservation is made.</p>
        </section>
      </div>
    </>
  );
}
