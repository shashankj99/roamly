import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { nepalNow, rentalDateErrors } from "@/app/_components/rental-terms";
import { quoteAmount } from "@/app/_components/quote-terms";
import { readPublishedRentalOffers } from "@/app/_data/rental-offers";

export const metadata: Metadata = { title: "Vehicle rentals" };
type Props = PageProps<"/vehicle-rentals">;

const text = (value: unknown, limit: number) => typeof value === "string" ? value.trim().slice(0, limit) : "";

export default function VehicleRentals({ searchParams }: Props) {
  return (
    <main id="main-content" className="catalogue-page">
      <header className="catalogue-heading">
        <div className="shell">
          <h1>Vehicle rentals</h1>
          <p>Compare provider offers by route. The travel team checks availability and confirms the rate for your dates.</p>
        </div>
      </header>
      <Suspense fallback={<p className="shell catalogue-loading" role="status">Loading vehicles…</p>}><RentalSearch searchParams={searchParams} /></Suspense>
    </main>
  );
}

async function RentalSearch({ searchParams }: Pick<Props, "searchParams">) {
  const params = await searchParams;
  const pickup = text(params.pickup, 100);
  const dropoff = text(params.dropoff, 100);
  const start = text(params.start, 17);
  const end = text(params.end, 17);
  const offers = await readPublishedRentalOffers();
  const now = nepalNow();
  const dateErrors = start || end ? rentalDateErrors(start, end) : {};
  const pickupLocations = [...new Set(offers.map((offer) => offer.pickup))].sort();
  const returnLocations = [...new Set(offers.map((offer) => offer.dropoff))].sort();
  const results = offers.filter((offer) => (!pickup || offer.pickup === pickup) && (!dropoff || offer.dropoff === dropoff));
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries({ pickup, dropoff, start, end })) if (value) search.set(key, value);
  const query = search.size ? `?${search}` : "";

  return (
    <>
      {offers.length > 0 && (
        <div className="shell catalogue-search">
          <form key={query} className="trip-search rental-search" action="/vehicle-rentals" role="search" aria-label="Find rental offers">
            <label className="search-field search-region">Pickup location
              <select name="pickup" defaultValue={pickup}>
                <option value="">Any pickup location</option>{pickupLocations.map((place) => <option key={place}>{place}</option>)}
              </select>
            </label>
            <label className="search-field search-region">Return location
              <select name="dropoff" defaultValue={dropoff}>
                <option value="">Any return location</option>{returnLocations.map((place) => <option key={place}>{place}</option>)}
              </select>
            </label>
            <label className="search-field">Pickup date and time
              <input name="start" type="datetime-local" defaultValue={start} min={now} aria-describedby="rental-timezone" required />
            </label>
            <label className="search-field">Return date and time
              <input name="end" type="datetime-local" defaultValue={end} min={now} aria-describedby="rental-timezone" required />
            </label>
            <button className="button button-primary search-submit" type="submit">Find vehicles</button>
          </form>
          <p id="rental-timezone" className="search-hint">Times are shown in Nepal local time.</p>
        </div>
      )}
      <section className="shell search-results catalogue-results" aria-labelledby="rental-results">
        <div className="section-heading">
          <h2 id="rental-results">{Object.keys(dateErrors).length ? "Check your travel dates" : `${results.length} rental ${results.length === 1 ? "offer" : "offers"}`}</h2>
          {query && <Link href="/vehicle-rentals" className="text-link">Clear search</Link>}
        </div>
        {Object.keys(dateErrors).length > 0 ? (
          <p role="alert" className="enquiry-error">{Object.values(dateErrors).join(" ")}</p>
        ) : results.length ? (
          <ul className="rental-results">
            {results.map((offer) => (
              <li key={offer.slug} className="resource-card rental-result">
                <div>
                  <p className="trip-meta">{offer.provider} <span aria-hidden="true">·</span> {offer.seats} seats</p>
                  <h3>{offer.vehicle}</h3>
                  <p>{offer.pickup} to {offer.dropoff}</p>
                </div>
                <div className="rental-result-rate">
                  <strong>{quoteAmount(offer.daily_minor, offer.currency)}</strong> / day
                  <p>Availability on request</p>
                </div>
                <Link className="button button-outline" href={`/vehicle-rentals/${offer.slug}${query}`} aria-label={`View ${offer.vehicle} offer from ${offer.provider}`}>View offer</Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="empty-state">
            <h3>{offers.length ? "No vehicles match this route" : "No rental offers are listed yet"}</h3>
            <p>{offers.length ? "Try a different pickup or return location, or ask the team for help with your route." : "Share your route and dates with the travel team to ask about vehicle options."}</p>
            <Link className="button button-outline" href="/contact?topic=rentals">Ask about a vehicle</Link>
          </div>
        )}
      </section>
    </>
  );
}
