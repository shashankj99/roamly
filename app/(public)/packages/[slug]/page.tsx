import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { regions, tripPrice } from "@/app/_components/trips";
import { quoteDate } from "@/app/_components/quote-terms";
import { todayInNepal } from "@/app/_components/travel-dates";
import { getCatalogueTrip, starterPackageSlugs } from "@/app/_data/package-catalogue";

export async function generateMetadata({ params }: PageProps<"/packages/[slug]">): Promise<Metadata> {
  await connection();
  const { slug } = await params;
  const trip = getCatalogueTrip(slug);
  return trip ? { title: trip.title, description: trip.summary } : {};
}

export function generateStaticParams() {
  return starterPackageSlugs.map((slug) => ({ slug }));
}

async function CatalogueLink({ searchParams }: Pick<PageProps<"/packages/[slug]">, "searchParams">) {
  const filters = await searchParams;
  const search = new URLSearchParams();
  if (typeof filters.q === "string" && filters.q.trim()) search.set("q", filters.q.trim().slice(0, 100));
  const region = regions.find((item) => item.value === filters.region);
  if (region) search.set("region", region.value);

  return <Link href={search.size ? `/packages?${search}` : "/packages"}>Travel packages</Link>;
}

export default function TripPage(props: PageProps<"/packages/[slug]">) {
  return (
    <main id="main-content" className="shell content-page trip-detail">
      <Suspense fallback={<p role="status">Loading trip details…</p>}>
        <TripDetail {...props} />
      </Suspense>
    </main>
  );
}

async function TripDetail({ params, searchParams }: PageProps<"/packages/[slug]">) {
  await connection();
  const { slug } = await params;
  const trip = getCatalogueTrip(slug);
  if (!trip) notFound();

  const nextDeparture = trip.nextDeparture && trip.nextDeparture >= todayInNepal() ? trip.nextDeparture : null;

  return (
    <>
      <nav aria-label="Breadcrumb" className="breadcrumb">
        <Suspense fallback={<Link href="/packages">Travel packages</Link>}>
          <CatalogueLink searchParams={searchParams} />
        </Suspense>
        <span aria-hidden="true">/</span><span aria-current="page">{trip.title}</span>
      </nav>
      <div className="page-intro">
        <p className="trip-meta">{trip.place}<span aria-hidden="true">·</span>{trip.days} days<span aria-hidden="true">·</span>{trip.style}</p>
        <h1>{trip.title}</h1>
        <p>{trip.summary}</p>
      </div>
      <div className="detail-grid">
        <div className="detail-image">
          <Image src={trip.image} alt={trip.imageAlt} width={typeof trip.image === "string" ? 1200 : undefined} height={typeof trip.image === "string" ? 800 : undefined} loading="eager" sizes="(max-width: 620px) calc(100vw - 36px), (max-width: 1344px) 65vw, 875px" />
        </div>
        <aside className="trip-facts" aria-labelledby="facts-heading">
          <h2 id="facts-heading">Trip at a glance</h2>
          <dl>
            <div><dt>Duration</dt><dd>{trip.days} days</dd></div>
            <div><dt>Indicative price</dt><dd>{tripPrice(trip.price)} / person</dd></div>
            <div><dt>Departures</dt><dd>{nextDeparture ? quoteDate(nextDeparture) : "Dates on request"}</dd></div>
            <div><dt>Availability</dt><dd>Confirmed by the travel team</dd></div>
          </dl>
          <p>Share your dates and group size for a quote.</p>
          <div className="trip-facts-actions">
            <Link className="button button-primary" href={`/packages/${trip.slug}/enquire`}>Request a quote</Link>
            <a className="text-link" href="#itinerary">View itinerary</a>
          </div>
        </aside>
        <div className="detail-copy">
          {trip.gallery?.length ? <section><h2>Gallery</h2><ul className="package-gallery">
            {trip.gallery.map(({ image, alt }) => <li key={image}><Image src={image} alt={alt} width={720} height={480} sizes="(max-width: 620px) 90vw, 40vw" /></li>)}
          </ul></section> : null}
          <section id="itinerary">
            <h2>Itinerary</h2>
            <ol className="itinerary">
              {trip.itinerary.map((stop) => (
                <li key={stop.days}>
                  <p className="itinerary-days">{stop.days}</p>
                  <h3>{stop.title}</h3>
                  <p>{stop.description}</p>
                </li>
              ))}
            </ol>
          </section>
          <section><h2>Accommodation</h2><p>{trip.accommodation}</p></section>
          <div className="detail-lists">
            <section><h2>Included</h2><ul>{trip.inclusions.map((item) => <li key={item}>{item}</li>)}</ul></section>
            <section><h2>Excluded</h2><ul>{trip.exclusions.map((item) => <li key={item}>{item}</li>)}</ul></section>
          </div>
          <section><h2>Booking terms</h2><p>{trip.terms ?? "Review the dates, price and terms in your quotation before accepting."}</p><Link className="text-link" href="/cancellation-and-refund-policy">Cancellation and refund information</Link></section>
        </div>
      </div>
    </>
  );
}
