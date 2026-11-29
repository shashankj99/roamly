import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { quoteAmount, quoteDate } from "@/app/_components/quote-terms";
import { todayInNepal } from "@/app/_components/travel-dates";
import { readPublishedPackageQuote } from "@/app/_data/package-quotes";
import "./quote.css";

export const metadata: Metadata = {
  title: "Trip quotation",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

type Props = PageProps<"/quotes/[token]">;

export default function PublicQuotePage({ params }: Props) {
  return (
    <main id="main-content" className="shell content-page public-quote">
      <Suspense fallback={<p role="status">Loading quotation…</p>}>
        <PublishedQuote params={params} />
      </Suspense>
    </main>
  );
}

async function PublishedQuote({ params }: Pick<Props, "params">) {
  const { token } = await params;
  const quote = await readPublishedPackageQuote(token);
  if (!quote) notFound();

  const expired = quote.validUntil < todayInNepal();

  return (
    <>
      <header className="page-intro quote-masthead">
        <p className="trip-meta">Trip quotation <span aria-hidden="true">·</span> {quote.reference}</p>
        <h1>{quote.packageTitle}</h1>
      </header>
      {expired ? (
        <section className="quote-expired" aria-labelledby="expired-title">
          <h2 id="expired-title">This quote has expired</h2>
          <p>It was valid through {quoteDate(quote.validUntil)}. Contact the travel team for current pricing and availability.</p>
        </section>
      ) : (
        <div className="quote-document">
          <dl className="quote-facts">
            <div><dt>Departure</dt><dd>{quoteDate(quote.departure)}</dd></div>
            <div><dt>Return</dt><dd>{quoteDate(quote.returnDate)}</dd></div>
            <div><dt>Travellers</dt><dd>{quote.travellers}</dd></div>
            <div><dt>Quote valid through</dt><dd>{quoteDate(quote.validUntil)}</dd></div>
          </dl>
          <section className="quote-price" aria-labelledby="quote-price-heading">
            <h2 id="quote-price-heading">Total for the group</h2>
            <p>{quoteAmount(quote.totalMinor, quote.currency)}</p>
            <small>Reply to the travel team to discuss this quote or proceed with your trip.</small>
          </section>
          <section className="quote-inclusions" aria-labelledby="quote-inclusions-heading">
            <h2 id="quote-inclusions-heading">What’s included</h2>
            <p>{quote.inclusions}</p>
          </section>
          <section className="quote-terms" aria-labelledby="quote-terms-heading">
            <h2 id="quote-terms-heading">Quote terms and exclusions</h2>
            <p>{quote.terms}</p>
          </section>
        </div>
      )}
    </>
  );
}
