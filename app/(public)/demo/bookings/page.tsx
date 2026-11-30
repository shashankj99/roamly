import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { Suspense } from "react";
import { demoServices } from "@/app/_components/demo-search";
import { quoteAmount } from "@/app/_components/quote-terms";
import { demoBrowserCookie, readDemoBookings } from "@/app/_data/demo-bookings";

export const metadata: Metadata = { title: "Your demo trips", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default function DemoBookings() {
  return (
    <main id="main-content" className="shell content-page">
      <header className="page-intro"><h1>Your demo trips</h1><p>Bookings saved in this browser.</p></header>
      <Suspense fallback={<p role="status">Loading bookings…</p>}><DemoBookingList /></Suspense>
    </main>
  );
}

async function DemoBookingList() {
  const records = readDemoBookings((await cookies()).get(demoBrowserCookie)?.value);
  return records.length ? (
    <ul className="demo-results">
      {records.map((booking) => (
        <li className="demo-result" key={booking.reference}>
          <div>
            <p className="demo-provider">{demoServices[booking.service].label} · {booking.reference}</p>
            <h2>{booking.title}</h2>
            <p>{booking.route}</p>
          </div>
          <div className="demo-result-details"><p>{booking.schedule}</p><p>{booking.details}</p></div>
          <div className="demo-result-price"><strong>{quoteAmount(booking.total_minor, booking.currency)}</strong>
            <Link href={`/demo/bookings/${booking.receipt}`} className="button button-outline" aria-label={`View confirmation for ${booking.title}`}>View confirmation</Link>
          </div>
        </li>
      ))}
    </ul>
  ) : (
    <div className="empty-state">
      <h2>No demo bookings yet</h2>
      <p>Try a flight, stay, rental or another travel service to make your first booking.</p>
      <Link href="/services" className="button button-primary">Explore services</Link>
    </div>
  );
}
