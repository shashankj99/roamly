import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { bookingServices, readDirectSearch, searchParamsForBooking, type BookingService } from "./direct-search";
import { DirectSearchForm } from "./direct-search-form";
import { quoteAmount } from "./quote-terms";
import { nepalNow, rentalTime } from "./rental-terms";
import { todayInNepal } from "./travel-dates";
import { readDirectOffers, type DirectInventory } from "@/app/_data/direct-booking";
import { getDatabase } from "@/app/_data/database";
import { CustomerSabreSearch } from "@/app/(public)/_sabre/search";

type Props = { service: BookingService; searchParams: Promise<Record<string, string | string[] | undefined>> };

export function DirectServicePage({ service, searchParams }: Props) {
  const entry = bookingServices[service];
  return <main id="main-content" className="catalogue-page">
    <header className={`catalogue-heading booking-search-hero booking-search-${service}`}>
      <div className="shell"><h1>{entry.title}</h1><p>{entry.intro}</p></div>
    </header>
    <Suspense fallback={<p className="shell catalogue-loading" role="status">Loading search…</p>}>
      <SearchResults service={service} searchParams={searchParams} />
    </Suspense>
  </main>;
}

async function SearchResults({ service, searchParams }: Props) {
  await connection();
  const raw = await searchParams;
  if (service !== "rentals" && raw.inventory === "sabre") {
    return <>
      <div className="shell catalogue-search"><InventoryNavigation service={service} sabre /></div>
      <CustomerSabreSearch service={service} runId={typeof raw.run === "string" ? raw.run : undefined} />
    </>;
  }
  const submitted = Object.hasOwn(raw, "start");
  const today = todayInNepal();
  const dateAfter = (days: number) => new Date(Date.parse(today) + days * 86_400_000).toISOString().slice(0, 10);
  const db = getDatabase();
  const starter = submitted ? undefined : db.prepare(`
    SELECT origin, destination, starts_at, variant FROM direct_inventory
    WHERE service = ? AND published = 1 AND starter_key IS NOT NULL AND ends_at >= ?
    ORDER BY CASE WHEN origin = 'KTM' AND destination = 'PKR' OR destination = 'Pokhara' AND origin = '' OR origin = 'Kathmandu' AND destination = 'Kathmandu'
      THEN 0 ELSE 1 END, starts_at, id LIMIT 1
  `).get(service, service === "flights" ? nepalNow() : `${dateAfter(3)}T10:00`) as Pick<DirectInventory, "origin" | "destination" | "starts_at" | "variant"> | undefined;
  const defaultSearch = starter && {
    from: starter.origin, to: starter.destination,
    start: service === "flights" ? starter.starts_at.slice(0, 10) : service === "rentals" ? `${dateAfter(1)}T10:00` : dateAfter(1),
    end: service === "rentals" ? `${dateAfter(3)}T10:00` : dateAfter(3),
    cabin: starter.variant,
  };
  const { search, errors } = readDirectSearch(service, defaultSearch ?? raw);
  const offers = (submitted || starter) && !errors.length ? readDirectOffers(service, search) : [];
  const rows = db.prepare("SELECT DISTINCT origin, destination FROM direct_inventory WHERE service = ? AND published = 1").all(service);
  const locations = [...new Set(rows.flatMap((item) => [String(item.origin), String(item.destination)]).filter(Boolean))].sort();
  return <>
    <div className="shell catalogue-search">
      {service !== "rentals" && <InventoryNavigation service={service} />}
      <DirectSearchForm key={JSON.stringify(search)} service={service} search={search} locations={locations} minimum={service === "rentals" ? nepalNow() : todayInNepal()} />
      {service === "rentals" && <p className="search-hint">Pickup and return times are in Nepal local time.</p>}
    </div>
    {(submitted || offers.length > 0) && <section className="shell search-results catalogue-results" aria-labelledby="booking-results">
      <div className="section-heading"><h2 id="booking-results">{errors.length ? "Check your search" : !submitted ? "Starter options" : offers.length ? `${offers.length} available ${offers.length === 1 ? "option" : "options"}` : "No availability for these dates"}</h2>
        {submitted && <Link className="text-link" href={bookingServices[service].href}>Reset search</Link>}</div>
      {errors.length > 0 ? <ul className="enquiry-error" role="alert">{errors.map((error) => <li key={error}>{error}</li>)}</ul>
        : offers.length ? <ul className="booking-results-list">{offers.map((offer) => {
          const params = searchParamsForBooking(search);
          const selection = offer.allocations.map(({ item }) => item.id).join(",");
          params.set("selection", selection);
          return <li className="booking-result" key={selection}>
            <div><h3>{offer.title}</h3>{offer.sample && <p><strong>Sample inventory</strong></p>}<p>{offer.summary}</p><p>{rentalTime(offer.start)} to {rentalTime(offer.end)} · Nepal time</p></div>
            <div className="booking-result-price"><span>Booking total</span><strong>{quoteAmount(offer.total, "NPR")}</strong>
              <Link className="button button-primary" href={`/book/${service}?${params}`} aria-label={`Book ${offer.title}`}>Select</Link></div>
          </li>;
        })}</ul> : <p>Try a different date or location.</p>}
    </section>}
  </>;
}

function InventoryNavigation({ service, sabre = false }: { service: "flights" | "hotels"; sabre?: boolean }) {
  const path = bookingServices[service].href;
  return <nav className="booking-inventory" aria-label="Booking inventory">
    <Link href={path} aria-current={!sabre ? "page" : undefined}>Agency inventory</Link>
    <Link href={`${path}?inventory=sabre`} aria-current={sabre ? "page" : undefined}>Sabre test search</Link>
  </nav>;
}
