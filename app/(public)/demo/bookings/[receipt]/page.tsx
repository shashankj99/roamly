import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { Suspense } from "react";
import { demoServices } from "@/app/_components/demo-search";
import { quoteAmount } from "@/app/_components/quote-terms";
import { demoBrowserCookie, readDemoBooking } from "@/app/_data/demo-bookings";

export const metadata: Metadata = { title: "Demo booking confirmation", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default function DemoReceipt({ params }: PageProps<"/demo/bookings/[receipt]">) {
  return (
    <main id="main-content" className="shell content-page">
      <Suspense fallback={<p role="status">Loading confirmation…</p>}><Receipt params={params} /></Suspense>
    </main>
  );
}

async function Receipt({ params }: Pick<PageProps<"/demo/bookings/[receipt]">, "params">) {
  const { receipt } = await params;
  const booking = readDemoBooking(receipt, (await cookies()).get(demoBrowserCookie)?.value);
  if (!booking) return (
    <>
      <header className="page-intro"><h1>Confirmation unavailable</h1><p>Demo confirmations are available in the browser that made the booking.</p></header>
      <Link href="/demo/bookings" className="button button-outline">View your demo trips</Link>
    </>
  );

  return (
    <div className="demo-confirmation">
      <header className="page-intro">
        <span className="demo-confirmation-icon" aria-hidden="true">✓</span>
        <h1>Demo booking confirmed</h1>
        <p>Payment was simulated. Your confirmation is saved in this browser.</p>
      </header>
      <section className="demo-summary" aria-labelledby="confirmation-summary">
        <p className="demo-provider">Booking reference <strong>{booking.reference}</strong></p>
        <h2 id="confirmation-summary">{booking.title}</h2>
        <dl>
          <div><dt>Provider</dt><dd>{booking.provider}</dd></div>
          <div><dt>Destination or route</dt><dd>{booking.route}</dd></div>
          <div><dt>Travel dates</dt><dd>{booking.schedule}</dd></div>
          <div><dt>Details</dt><dd>{booking.details}</dd></div>
        </dl>
        <p className="demo-total"><span>Simulated total</span><strong>{quoteAmount(booking.total_minor, booking.currency)}</strong></p>
      </section>
      <div className="resource-actions">
        <Link href="/demo/bookings" className="button button-primary">View your demo trips</Link>
        <Link href={demoServices[booking.service].path} className="button button-outline">Book another</Link>
      </div>
    </div>
  );
}
