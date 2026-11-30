import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { readEsewaForm } from "@/app/_data/khalti";
import { esewaFormUrl } from "@/app/_data/sandbox-gateways";

export const metadata: Metadata = { title: "Continue to eSewa", robots: { index: false, follow: false }, referrer: "no-referrer" };
type Props = Pick<PageProps<"/account/[reference]/checkout/esewa">, "params">;

export default function EsewaPage({ params }: Props) {
  return <main id="main-content" className="shell content-page checkout-page">
    <Suspense fallback={<p role="status">Loading eSewa checkout…</p>}><Handoff params={params} /></Suspense>
  </main>;
}

async function Handoff({ params }: Props) {
  const { reference } = await params;
  const fields = await readEsewaForm(reference);
  if (!fields) redirect("/account");
  return <section className="resource-card">
    <h1>Continue to eSewa</h1>
    <p>Pay NPR {fields.total_amount} for {reference} using the eSewa sandbox.</p>
    <form action={esewaFormUrl} method="post" className="checkout-methods">
      {Object.entries(fields).map(([name, value]) => <input type="hidden" key={name} name={name} value={value} />)}
      <button type="submit" className="button button-primary">Continue to eSewa</button>
      <Link className="button button-outline" href={`/account/${reference}/checkout`}>Back</Link>
    </form>
  </section>;
}
