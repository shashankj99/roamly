import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { bookingReturnPath, bookingServices } from "@/app/_components/direct-search";
import { quoteAmount, quoteDate } from "@/app/_components/quote-terms";
import { rentalStatuses, rentalTime } from "@/app/_components/rental-terms";
import { SubmissionForm } from "@/app/_components/submission-form";
import { todayInNepal } from "@/app/_components/travel-dates";
import { documentsEnabled } from "@/app/_data/booking-documents";
import { availableGateways } from "@/app/_data/sandbox-gateways";
import { getCatalogue } from "@/app/_data/package-catalogue";
import { customerLoginAvailable } from "@/app/_data/customer-account";
import { readCustomerTrips } from "@/app/_data/customer-trips";
import { recentSabreRuns } from "@/app/_data/sabre-sandbox";
import { SabreTotal } from "../_sabre/search";
import { enquiryStatus, enquiryStatuses } from "@/app/staff/enquiry-status";
import { signOutCustomer, updateProfile } from "./actions";
import { CustomerSignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Your trips", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default function AccountPage({ searchParams }: PageProps<"/account">) {
  return <main id="main-content" className="shell content-page"><Suspense fallback={<p role="status">Loading account…</p>}><Account searchParams={searchParams} /></Suspense></main>;
}

async function Account({ searchParams }: Pick<PageProps<"/account">, "searchParams">) {
  const params = await searchParams;
  const result = await readCustomerTrips();
  const next = bookingReturnPath(params.next);
  if (next && result?.customer.sitewide) redirect(next);
  if (!result || (next && !result.customer.sitewide)) return <SignIn next={next ?? ""} />;

  const { customer, packages, rentals, direct, payments } = result;
  const titles = new Map(getCatalogue({ includeHidden: true }).map(({ slug, title }) => [slug, title]));
  const today = todayInNepal();
  const checkoutAvailable = availableGateways().length > 0;
  const packageItems = packages.map((trip) => {
    const status = enquiryStatus(trip.status);
    const title = trip.packageTitle ?? titles.get(trip.packageSlug) ?? trip.packageSlug;
    const upcoming = !["rejected", "cancelled"].includes(trip.status) && (!trip.departure || (trip.returnDate ?? trip.departure) >= today);
    return { reference: trip.reference, upcoming, card: (
      <>
        <h3>{title}</h3><p>{status ? enquiryStatuses[status] : trip.status} · {trip.bookingReference ?? trip.reference}</p>
        <p>{trip.departure ? quoteDate(trip.departure) : "Dates to be confirmed"}{trip.returnDate && ` to ${quoteDate(trip.returnDate)}`} · {trip.travellers} {trip.travellers === 1 ? "traveller" : "travellers"}</p>
        {trip.quoteToken && <Link className="text-link" href={`/quotes/${trip.quoteToken}`} prefetch={false}>View quotation</Link>}
        {documentsEnabled() && trip.bookingReference && <Link className="text-link" href={`/account/${trip.bookingReference}/documents`}>Booking documents</Link>}
        {checkoutAvailable && trip.currency === "NPR" && trip.status === "confirmed" && trip.bookingReference && <Link className="text-link" href={`/account/${trip.bookingReference}/checkout`}>Booking checkout</Link>}
        {trip.status === "confirmed" && trip.bookingReference && <a className="text-link" href={`/account/${trip.bookingReference}/voucher`}>Download voucher</a>}
      </>
    ) };
  });
  const rentalItems = rentals.map((record) => ({
    reference: record.reference,
    upcoming: record.status !== "closed" && record.ends_at.slice(0, 10) >= today,
    card: (
      <>
        <h3>{record.vehicle} · {record.provider}</h3><p>{record.status === "closed" && record.booking_reference ? "Cancelled" : rentalStatuses[record.status]} · {record.booking_reference ?? record.reference}</p>
        <p>{record.pickup} · {rentalTime(record.starts_at)} to {record.dropoff} · {rentalTime(record.ends_at)} (Nepal time)</p>
        {record.quote_minor !== null && <p>Quoted total {quoteAmount(record.quote_minor, record.currency)}</p>}
        {documentsEnabled() && record.booking_reference && <Link className="text-link" href={`/account/${record.booking_reference}/documents`}>Booking documents</Link>}
        {checkoutAvailable && record.currency === "NPR" && record.status === "confirmed" && record.booking_reference && <Link className="text-link" href={`/account/${record.booking_reference}/checkout`}>Booking checkout</Link>}
        {record.status === "confirmed" && record.booking_reference && <a className="text-link" href={`/account/${record.booking_reference}/voucher`}>Download voucher</a>}
      </>
    ),
  }));
  const directItems = direct.map((record) => ({
    reference: record.reference, upcoming: record.status === "confirmed" && record.ends_at.slice(0, 10) >= today,
    card: <>
      <h3>{record.title}</h3><p>{bookingServices[record.service].label} · {record.status === "confirmed" ? (record.is_sample ? "Sample reservation" : "Reservation confirmed") : "Cancelled"} · {record.reference}</p>
      <p>{record.summary}</p><p>{rentalTime(record.starts_at)} to {rentalTime(record.ends_at)} (Nepal time)</p>
      <p>Total {quoteAmount(record.total_minor, "NPR")}</p>
      {record.status === "confirmed" && <Link className="text-link" href={`/account/${record.reference}/checkout`}>Booking checkout</Link>}
      {!record.is_sample && documentsEnabled() && <Link className="text-link" href={`/account/${record.reference}/documents`}>Booking documents</Link>}
      {record.status === "confirmed" && <a className="text-link" href={`/account/${record.reference}/voucher`}>{record.is_sample ? "Download sample reservation" : "Download reservation confirmation"}</a>}
    </>,
  }));
  const records = [...directItems, ...packageItems, ...rentalItems];
  const sabreReservations = customer.sitewide ? recentSabreRuns({ customerId: customer.id }) : [];

  return (
    <>
      <header className="page-intro account-heading">
        <div><h1>Your trips</h1><p>{customer.name ?? customer.email}</p></div>
        <form action={signOutCustomer}><button className="button button-outline" type="submit">Sign out</button></form>
      </header>
      <div className="account-layout">
        <div>
          <TripSection title="Upcoming trips and requests" records={records.filter(({ upcoming }) => upcoming)} empty="You have no upcoming trips or open requests." />
          <TripSection title="Trip history" records={records.filter(({ upcoming }) => !upcoming)} empty="Past and closed trips will appear here." />
          <section id="sabre-reservations" className="account-trips" aria-labelledby="sabre-reservations-title">
            <h2 id="sabre-reservations-title">Sabre test reservations</h2>
            {sabreReservations.length ? <ul>{sabreReservations.map((entry) => <li className="resource-card" key={entry.id}>
              <h3>{entry.summary?.title ?? bookingServices[entry.service].label}</h3>
              <p>{entry.mode === "cert" ? "Sabre CERT" : "Sabre demo"} · {
                entry.state === "cancelled" ? "Cancelled" : entry.state === "booked" && entry.receipt?.confirmed ? "Reserved" : "Needs review"
              }{entry.receipt && ` · ${entry.receipt.locator}`}</p>
              {entry.summary && <><p>{entry.summary.details}</p><p>Checked total <SabreTotal total={entry.summary.total} /></p></>}
              <Link className="text-link" href={`${bookingServices[entry.service].href}?inventory=sabre&run=${entry.id}`}>View test reservation</Link>
            </li>)}</ul> : <p>Your Sabre test reservations will appear here.</p>}
          </section>
          <section className="resource-card" aria-labelledby="account-payments">
            <h2 id="account-payments">Payment history</h2>
            {payments.length ? <ul className="account-payments">{payments.map((payment, index) => <li key={index}>
              <strong>{quoteAmount(payment.amount_minor, payment.currency)} {payment.kind === "payment" ? "payment" : "refund"}</strong>
              <span>{payment.bookingReference} · {quoteDate(payment.occurred_on)}</span>
            </li>)}</ul> : <p>No payments or refunds have been recorded.</p>}
          </section>
        </div>
        <section className="resource-card" aria-labelledby="account-profile">
          <h2 id="account-profile">Profile</h2><p>{customer.email}</p>
          <SubmissionForm id="profile" action={updateProfile} label="Save profile"
            fields={[{ name: "name", label: "Full name", initial: customer.name ?? "", required: true, limit: 120 }]} />
        </section>
      </div>
    </>
  );
}

function TripSection({ title, records, empty }: {
  title: string; records: { reference: string; card: React.ReactNode }[]; empty: string;
}) {
  return <section className="account-trips"><h2>{title}</h2>
    {records.length ? <ul>{records.map(({ reference, card }) => <li className="resource-card" key={reference} id={reference}>{card}</li>)}</ul> : <p>{empty}</p>}
  </section>;
}

function SignIn({ next }: { next: string }) {
  const available = customerLoginAvailable();
  return <section className="resource-card customer-sign-in" aria-labelledby="customer-sign-in">
    <h1 id="customer-sign-in">Sign in to your trips</h1>
    <p>Use the email address from your booking to open your account or create one.</p>
    {!available && <p role="status">Email sign-in is temporarily unavailable. <Link href="/contact" className="text-link">Contact the travel team</Link> for booking help.</p>}
    <CustomerSignInForm available={available} next={next} />
  </section>;
}
