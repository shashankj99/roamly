import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { availableDemoOffers } from "@/app/_data/demo-bookings";
import { demoInventory } from "@/app/_data/demo-inventory";
import {
  airportOptions, cabinOptions, demoSearchParams, demoServices, insuranceRegions, nepalCities, searchDemo,
  stayCities, travelStyles, visaDestinations, type DemoQuery, type DemoService,
} from "./demo-search";
import { quoteAmount } from "./quote-terms";
import { nepalNow } from "./rental-terms";

type Props = { service: DemoService; searchParams: Promise<DemoQuery> };

export function DemoSearchPage({ service, searchParams }: Props) {
  const { title, intro } = demoServices[service];
  return (
    <main id="main-content" className={`catalogue-page demo-catalogue demo-${service}`}>
      <header className="catalogue-heading demo-heading">
        <div className="shell">
          <p className="demo-mode-label">Roamly demo</p>
          <h1>{title}</h1>
          <p>{intro}</p>
        </div>
      </header>
      <Suspense fallback={<p className="shell catalogue-loading" role="status">Loading sample inventory…</p>}>
        <DemoResults service={service} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

const rateBasis: Record<DemoService, string> = {
  flights: "per traveller, each way", hotels: "per room, per night", rentals: "per day",
  packages: "per traveller", visas: "per applicant", insurance: "per traveller, per day", custom: "per traveller",
};

async function DemoResults({ service, searchParams }: Props) {
  await connection();
  const params = await searchParams;
  const { values, errors, today } = searchDemo(service, params);
  const { path, action } = demoServices[service];
  const offers = errors.length ? [] : availableDemoOffers(service, values);
  const search = demoSearchParams(service, values).toString();
  const isFlight = service === "flights";
  const isRental = service === "rentals";
  const isHotel = service === "hotels";
  const roundTrip = Boolean(values.end) || params.journey === "round";
  const tripChoices = service === "packages" ? { "": "All packages", ...Object.fromEntries(demoInventory(service).map(({ id, title }) => [id, title])) } : {};
  return (
    <>
      <div className="shell catalogue-search">
        <form key={`${search}:${roundTrip}`} className="demo-search-panel" action={path} role="search" aria-label={action}>
          {isFlight && (
            <fieldset className="demo-trip-type">
              <legend>Trip type</legend>
              <label><input type="radio" name="journey" value="oneway" defaultChecked={!roundTrip} /> One way</label>
              <label><input type="radio" name="journey" value="round" defaultChecked={roundTrip} /> Round trip</label>
            </fieldset>
          )}
          <div className="demo-search-fields">
            {isFlight && <>
              <Choice label="From" name="from" value={values.from} options={airportOptions} />
              <Choice label="To" name="to" value={values.to} options={airportOptions} />
            </>}
            {isRental && <>
              <Choice label="Pickup location" name="from" value={values.from} options={nepalCities} />
              <Choice label="Return location" name="to" value={values.to} options={nepalCities} />
            </>}
            {(isHotel || service === "custom") && <Choice label="Destination" name="to" value={values.to} options={stayCities} />}
            {service === "visas" && <Choice label="Destination country" name="to" value={values.to} options={visaDestinations} />}
            {service === "insurance" && <Choice label="Coverage area" name="to" value={values.to} options={insuranceRegions} />}
            {service === "packages" && <Choice label="Package" name="offer" value={values.offer} options={tripChoices} />}
            <DateField label={isRental ? "Pickup date and time" : isHotel ? "Check-in" : service === "visas" ? "Appointment date" : service === "insurance" ? "Cover starts" : "Departure date"}
              name="start" value={values.start} min={isRental ? nepalNow() : today} time={isRental} />
            {(isFlight || isHotel || isRental || service === "insurance") && (
              <DateField label={isHotel ? "Check-out" : isRental ? "Return date and time" : service === "insurance" ? "Cover ends" : "Return date"}
                name="end" value={values.end} min={isRental ? nepalNow() : today} time={isRental} optional={isFlight} />
            )}
            <CountField name="guests" label={isHotel ? "Adults" : isRental ? "Passengers" : service === "visas" ? "Applicants" : "Travellers"} value={values.guests} min={1} max={12} />
            {isHotel && <>
              <CountField name="children" label="Children" value={values.children} min={0} max={8} />
              <CountField name="rooms" label="Rooms" value={values.rooms} min={1} max={6} />
            </>}
            {isFlight && <Choice label="Cabin class" name="option" value={values.option} options={cabinOptions} />}
            {service === "custom" && <Choice label="Travel style" name="option" value={values.option} options={travelStyles} />}
            <button type="submit" className="button button-primary search-submit"><span className="search-icon" aria-hidden="true" />{action}</button>
          </div>
        </form>
        {isRental && <p className="search-hint">Pickup and return times are in Nepal local time.</p>}
      </div>
      <section className="shell search-results catalogue-results" aria-labelledby="demo-results-heading">
        <div className="section-heading demo-results-heading">
          <h2 id="demo-results-heading">{errors.length ? "Check your search" : offers.length === 1 ? "1 available option" : `${offers.length} available options`}</h2>
          {Object.keys(params).length > 0 && <Link className="text-link" href={path}>Reset search</Link>}
        </div>
        {errors.length > 0 ? (
          <div className="enquiry-error" role="alert"><ul>{errors.map((error) => <li key={error}>{error}</li>)}</ul></div>
        ) : offers.length ? (
          <ul className="demo-results">
            {offers.map((offer) => {
              const selection = new URLSearchParams(search);
              selection.set("service", service);
              selection.set("selection", offer.id);
              return (
                <li className="demo-result" key={offer.id}>
                  <div className={offer.image ? "demo-result-offer demo-result-with-photo" : "demo-result-offer"}>
                    {offer.image && <Image
                      className="demo-offer-photo" src={offer.image.src} alt={offer.image.alt}
                      width={600} height={400} sizes="(max-width: 620px) 100px, (max-width: 1000px) 126px, 154px"
                    />}
                    <div>
                      {offer.provider !== offer.title && <p className="demo-provider">{offer.provider}</p>}
                      <h3>{offer.title}</h3>
                      <p className="demo-offer-description">{offer.description}</p>
                    </div>
                  </div>
                  <div className="demo-result-details">
                    <strong>{offer.route}</strong>
                    <p>{offer.schedule}</p>
                    <p>{offer.details}</p>
                  </div>
                  <div className="demo-result-price">
                    <span>Booking total</span>
                    <strong>{quoteAmount(offer.totalMinor, offer.currency)}</strong>
                    <span>{quoteAmount(offer.unitMinor, offer.currency)} {rateBasis[service]}</span>
                    <Link className="button button-primary" href={`/demo/checkout?${selection}`} aria-label={`Select ${offer.title}`}>Select</Link>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="empty-state">
            <h3>No options match this search</h3>
            <p>Try different dates, locations or group sizes to see more sample inventory.</p>
            <Link className="button button-outline" href={path}>Show sample options</Link>
          </div>
        )}
      </section>
    </>
  );
}

function Choice({ label, name, value, options }: { label: string; name: string; value: string; options: Readonly<Record<string, string>> }) {
  return <label className="search-field search-region">{label}
    <select name={name} defaultValue={value}>{Object.entries(options).map(([key, text]) => <option key={key} value={key}>{text}</option>)}</select>
  </label>;
}

function DateField({ label, name, value, min, time, optional }: { label: string; name: string; value: string; min: string; time?: boolean; optional?: boolean }) {
  return <label className={`search-field${optional ? " demo-return" : ""}`}>{label}
    <input type={time ? "datetime-local" : "date"} name={name} min={optional ? undefined : min} defaultValue={value} required={!optional} />
  </label>;
}

function CountField({ name, label, value, min, max }: { name: string; label: string; value: number; min: number; max: number }) {
  return <label className="search-field">{label}
    <input type="number" name={name} defaultValue={Number.isFinite(value) ? value : ""} min={min} max={max} step={1} required />
  </label>;
}
