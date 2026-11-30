import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { quoteAmount, quoteDate } from "@/app/_components/quote-terms";
import { rentalStatuses, rentalTime } from "@/app/_components/rental-terms";
import { SubmissionForm } from "@/app/_components/submission-form";
import { todayInNepal } from "@/app/_components/travel-dates";
import { getCatalogue } from "@/app/_data/package-catalogue";
import { customerLoginAvailable } from "@/app/_data/customer-account";
import { readCustomerTrips } from "@/app/_data/customer-trips";
import { enquiryStatus, enquiryStatuses } from "@/app/staff/enquiry-status";
import { requestCode, signInCustomer, signOutCustomer, updateProfile } from "./actions";

export const metadata: Metadata = { title: "Your trips", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default function AccountPage() {
  return <main id="main-content" className="shell content-page"><Suspense fallback={<p role="status">Loading account…</p>}><Account /></Suspense></main>;
}

async function Account() {
  const result = await readCustomerTrips();
  if (!result) return <SignIn />;

  const { customer, packages, rentals, payments } = result;
  const titles = new Map(getCatalogue({ includeHidden: true }).map(({ slug, title }) => [slug, title]));
  const today = todayInNepal();
  const packageItems = packages.map((trip) => {
    const status = enquiryStatus(trip.status);
    const title = trip.packageTitle ?? titles.get(trip.packageSlug) ?? trip.packageSlug;
    const upcoming = !["rejected", "cancelled"].includes(trip.status) && (!trip.departure || (trip.returnDate ?? trip.departure) >= today);
    return { reference: trip.reference, upcoming, card: (
      <>
        <h3>{title}</h3><p>{status ? enquiryStatuses[status] : trip.status} · {trip.bookingReference ?? trip.reference}</p>
        <p>{trip.departure ? quoteDate(trip.departure) : "Dates to be confirmed"}{trip.returnDate && ` to ${quoteDate(trip.returnDate)}`} · {trip.travellers} {trip.travellers === 1 ? "traveller" : "travellers"}</p>
        {trip.quoteToken && <Link className="text-link" href={`/quotes/${trip.quoteToken}`} prefetch={false}>View quotation</Link>}
        {trip.status === "confirmed" && trip.bookingReference && <a className="text-link" href={`/account/${trip.bookingReference}/voucher`}>Download voucher</a>}
      </>
    ) };
  });
  const rentalItems = rentals.map((record) => ({
    reference: record.reference,
    upcoming: record.status !== "closed" && record.ends_at.slice(0, 10) >= today,
    card: (
      <>
        <h3>{record.vehicle} · {record.provider}</h3><p>{rentalStatuses[record.status]} · {record.booking_reference ?? record.reference}</p>
        <p>{record.pickup} · {rentalTime(record.starts_at)} to {record.dropoff} · {rentalTime(record.ends_at)} (Nepal time)</p>
        {record.quote_minor !== null && <p>Quoted total {quoteAmount(record.quote_minor, record.currency)}</p>}
        {record.booking_reference && <a className="text-link" href={`/account/${record.booking_reference}/voucher`}>Download voucher</a>}
      </>
    ),
  }));
  const records = [...packageItems, ...rentalItems];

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
    {records.length ? <ul>{records.map(({ reference, card }) => <li className="resource-card" key={reference}>{card}</li>)}</ul> : <p>{empty}</p>}
  </section>;
}

function SignIn() {
  return (
    <>
      <header className="page-intro"><h1>Your trips</h1><p>Use the email address from your enquiry or booking to create an account or sign in.</p></header>
      {customerLoginAvailable() ? (
        <div className="account-sign-in">
          <section className="resource-card">
            <h2>Get a sign-in code</h2>
            <SubmissionForm id="request-code" action={requestCode} label="Email me a code"
              fields={[{ name: "email", label: "Email address", kind: "email", required: true, limit: 254 }]} />
          </section>
          <section className="resource-card">
            <h2>Enter your code</h2>
            <SubmissionForm id="verify-code" action={signInCustomer} label="Sign in" fields={[
              { name: "email", label: "Email address", kind: "email", required: true, limit: 254 },
              { name: "code", label: "Eight-digit code", required: true, limit: 8, autoComplete: "one-time-code", inputMode: "numeric" },
            ]} />
          </section>
        </div>
      ) : <p>Online sign-in is unavailable at the moment. <Link className="text-link" href="/contact">Contact the travel team</Link> for help with your booking.</p>}
    </>
  );
}
