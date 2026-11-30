import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { quoteAmount } from "@/app/_components/quote-terms";
import { nepalNow, rentalDateTime } from "@/app/_components/rental-terms";
import { SubmissionForm } from "@/app/_components/submission-form";
import { readPublishedRentalOffer } from "@/app/_data/rental-offers";
import { submitRentalRequest } from "../actions";

type Props = PageProps<"/vehicle-rentals/[offer]">;
export const metadata: Metadata = { title: "Rental offer" };

export default function RentalOffer(props: Props) {
  return (
    <main id="main-content" className="shell content-page">
      <Suspense fallback={<p role="status">Loading offer…</p>}><OfferDetail {...props} /></Suspense>
    </main>
  );
}

async function OfferDetail({ params, searchParams }: Props) {
  const { offer: slug } = await params;
  const offer = await readPublishedRentalOffer(slug);
  if (!offer) notFound();
  const query = await searchParams;
  const start = typeof query.start === "string" && rentalDateTime(query.start) ? query.start : "";
  const end = typeof query.end === "string" && rentalDateTime(query.end) ? query.end : "";
  const search = new URLSearchParams();
  for (const key of ["pickup", "dropoff"] as const) {
    if (typeof query[key] === "string" && query[key].length <= 100) search.set(key, query[key]);
  }
  if (start) search.set("start", start);
  if (end) search.set("end", end);

  return (
    <>
      <nav aria-label="Breadcrumb" className="breadcrumb">
        <Link href={search.size ? `/vehicle-rentals?${search}` : "/vehicle-rentals"}>Vehicle rentals</Link>
        <span aria-hidden="true">/</span><span aria-current="page">{offer.vehicle}</span>
      </nav>
      <header className="page-intro"><h1>{offer.vehicle}</h1><p>{offer.provider} · {offer.seats} seats</p></header>
      <div className="contact-layout">
        <section className="resource-card" aria-labelledby="rental-request">
          <h2 id="rental-request">Request this vehicle</h2>
          <p>The team will verify availability and price with the provider and reply by email.</p>
          <SubmissionForm
            id="rental" action={submitRentalRequest.bind(null, offer.slug)} label="Request this vehicle"
            hidden={{ submissionId: randomUUID() }}
            fields={[
              { name: "start", label: "Pickup date and time (Nepal)", kind: "datetime-local", initial: start, min: nepalNow(), required: true },
              { name: "end", label: "Return date and time (Nepal)", kind: "datetime-local", initial: end, min: nepalNow(), required: true },
              { name: "name", label: "Full name", limit: 120, required: true },
              { name: "email", label: "Email address", kind: "email", limit: 254, required: true },
              { name: "message", label: "Anything else we should know? (optional)", kind: "textarea", limit: 1000 },
            ]}
          />
        </section>
        <aside className="resource-card" aria-labelledby="rental-rate">
          <h2 id="rental-rate">{quoteAmount(offer.daily_minor, offer.currency)} / day</h2>
          <dl className="rental-facts"><div><dt>Pickup</dt><dd>{offer.pickup}</dd></div><div><dt>Return</dt><dd>{offer.dropoff}</dd></div><div><dt>Availability</dt><dd>On request</dd></div></dl>
          <h3>Provider terms</h3><p className="preserve-lines">{offer.terms}</p>
        </aside>
      </div>
    </>
  );
}
