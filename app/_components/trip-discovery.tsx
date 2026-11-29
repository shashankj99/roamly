import Image from "next/image";
import Link from "next/link";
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
        <span>Where to?</span>
        <select name="region" defaultValue={region}>
          <option value="">All destinations</option>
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

export function TripCards({ trips, returnQuery = "" }: { trips: Trip[]; returnQuery?: string }) {
  return (
    <ul className="trip-grid">
      {trips.map((trip) => (
        <li key={trip.slug}>
          <article className="trip-card">
            <Link href={`/packages/${trip.slug}${returnQuery ? `?${returnQuery}` : ""}`} className="trip-card-link">
              <div className="trip-image">
                <Image src={trip.image} alt={trip.imageAlt} fill sizes="(max-width: 620px) calc(100vw - 36px), (max-width: 850px) 45vw, 380px" />
                <span className="trip-style">{trip.style}</span>
              </div>
              <div className="trip-content">
                <p className="trip-meta">{trip.place}<span aria-hidden="true">·</span>{trip.days} days</p>
                <h3>{trip.title}</h3>
                <p className="trip-summary">{trip.summary}</p>
                <p className="trip-card-price">Example price <strong>{tripPrice(trip.price)}</strong><span> / person</span></p>
              </div>
            </Link>
          </article>
        </li>
      ))}
    </ul>
  );
}
