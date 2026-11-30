import Image from "next/image";
import Link from "next/link";
import { quoteDate } from "./quote-terms";
import { todayInNepal } from "./travel-dates";
import { regions, tripPrice, type Trip } from "./trips";

export function TripSearch({
  query = "",
  region = "",
}: {
  query?: string;
  region?: string;
}) {
  return (
    <form action="/packages" className="trip-search" role="search" aria-label="Find travel packages">
      <label className="search-field">
        <span>Destination or trip</span>
        <input id="destination-search" type="search" name="q" placeholder="Try Pokhara or Bali" defaultValue={query} maxLength={100} />
      </label>
      <label className="search-field search-region">
        <span>Region</span>
        <select name="region" defaultValue={region}>
          <option value="">All regions</option>
          {regions.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
        </select>
      </label>
      <button type="submit" className="button button-primary search-submit">
        <span className="search-icon" aria-hidden="true" />
        Search trips
      </button>
    </form>
  );
}

const catalogueImageSizes = "(max-width: 620px) calc(100vw - 36px), (max-width: 850px) 45vw, 410px";

export function TripCards({
  trips,
  returnQuery = "",
}: {
  trips: Trip[];
  returnQuery?: string;
}) {
  const today = todayInNepal();
  return (
    <ul className="trip-grid">
      {trips.map((trip, index) => (
        <li key={trip.slug}>
          <article className="trip-card">
            <Link href={`/packages/${trip.slug}${returnQuery ? `?${returnQuery}` : ""}`} className="trip-card-link">
              <div className="trip-image">
                <Image
                  src={trip.image}
                  alt={trip.imageAlt}
                  width={typeof trip.image === "string" ? 1200 : undefined}
                  height={typeof trip.image === "string" ? 800 : undefined}
                  loading={index === 0 ? "eager" : "lazy"}
                  sizes={catalogueImageSizes}
                />
              </div>
              <div className="trip-content">
                <p className="trip-meta">{trip.place}<span aria-hidden="true">·</span>{trip.days} days</p>
                <h3>{trip.title}</h3>
                <p className="trip-style">{trip.style}</p>
                <p className="trip-summary">{trip.summary}</p>
                {trip.nextDeparture && trip.nextDeparture >= today && <p className="trip-card-departure">Next departure {quoteDate(trip.nextDeparture)}</p>}
                <div className="trip-card-bottom">
                  <p className="trip-card-price"><span>Indicative price</span><strong>{tripPrice(trip.price)}</strong> / person</p>
                  <span className="trip-card-arrow" aria-hidden="true">→</span>
                </div>
              </div>
            </Link>
          </article>
        </li>
      ))}
    </ul>
  );
}
