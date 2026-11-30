import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { quoteAmount } from "@/app/_components/quote-terms";
import { SubmissionForm } from "@/app/_components/submission-form";
import { getCustomer } from "@/app/_data/customer-account";
import { gatewayNames } from "@/app/_data/sandbox-gateways";
import { readCustomerCheckout } from "@/app/_data/khalti";
import { openCheckout, refreshCheckout } from "./actions";

export const metadata: Metadata = { title: "Booking checkout", robots: { index: false, follow: false }, referrer: "no-referrer" };
type Props = Pick<PageProps<"/account/[reference]/checkout">, "params">;

export default function CheckoutPage({ params }: Props) {
  return <main id="main-content" className="shell content-page checkout-page">
    <Suspense fallback={<p role="status">Loading checkout…</p>}><Checkout params={params} /></Suspense>
  </main>;
}

async function Checkout({ params }: Props) {
  if (!await getCustomer()) redirect("/account");
  const { reference } = await params;
  const record = await readCustomerCheckout(reference);
  if (!record) notFound();
  const { booking, attempt, available, payable } = record;
  const completed = attempt?.state === "completed";
  const active = attempt && attempt.state !== "closed";
  const methods = active ? available.filter((gateway) => gateway === attempt.gateway) : available;
  const reviewing = attempt?.state === "review" || (attempt?.state === "open" && attempt.provider_status?.toLowerCase() === "pending");
  const tripsHref = `/account#${reference}`;
  return <>
    <nav className="breadcrumb" aria-label="Breadcrumb"><Link href={tripsHref}>Your trips</Link><span aria-hidden="true">/</span><span aria-current="page">Checkout</span></nav>
    <header className="page-intro"><h1>{completed ? "Payment verified" : "Booking checkout"}</h1><p>{reference} · {booking.title}</p></header>
    <section className="resource-card" aria-labelledby="payment-details">
      <h2 id="payment-details">{completed && attempt ? `${gatewayNames[attempt.gateway]} sandbox receipt` : "Payment method"}</h2>
      {Boolean(booking.is_sample) && <p><strong>Sample reservation</strong></p>}
      <p>Sandbox checkout uses test funds. The agency records actual payments separately.</p>
      {completed && attempt ? <dl className="rental-facts">
        <div><dt>Verified booking amount</dt><dd>{quoteAmount(attempt.amount_minor, "NPR")}</dd></div>
        <div><dt>Provider transaction</dt><dd>{attempt.transaction_id?.replace(/^(esewa|fonepay):/, "")}</dd></div>
      </dl> : <>
        {payable && <p>Amount due <strong>{quoteAmount(attempt?.state === "open" ? attempt.amount_minor : booking.balance, booking.currency)}</strong></p>}
        {reviewing ? <p role="status">The payment provider is still reviewing this checkout. Check the status again before starting another payment.</p> :
          attempt?.state === "closed" && <p role="status">The previous checkout closed without a completed payment.</p>}
        {!payable ? <p>This booking has no balance eligible for online checkout.</p> : !methods.length &&
          <p role="status">Online checkout is currently unavailable. <Link className="text-link" href="/contact">Contact the travel team</Link> for payment options.</p>}
        {payable && !reviewing && <div className="checkout-methods">{methods.map((gateway) =>
          <SubmissionForm key={gateway} id={`${gateway}-checkout`} action={openCheckout.bind(null, reference, gateway)} fields={[]}
            label={active ? `Continue to ${gatewayNames[gateway]}` : `Pay with ${gatewayNames[gateway]}`} />
        )}</div>}
        {methods.length > 0 && attempt?.state === "open" && <form action={refreshCheckout.bind(null, reference)}>
          <button className="button button-outline" type="submit">Check payment status</button>
        </form>}
      </>}
    </section>
  </>;
}
