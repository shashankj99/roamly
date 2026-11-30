"use client";

import { useState } from "react";
import { bookingServices, cabins, type BookingService, type DirectQuery } from "./direct-search";

export function DirectSearchForm({ service, search, minimum, locations }: { service: BookingService; search: DirectQuery; minimum: string; locations: string[] }) {
  const [round, setRound] = useState(search.journey === "round");
  const isFlight = service === "flights";
  const isRental = service === "rentals";
  const isHotel = service === "hotels";
  const action = bookingServices[service].href;
  const location = (name: "from" | "to", label: string) => <label className="search-field">{label}
    <input name={name} defaultValue={search[name]} list="booking-locations" maxLength={100} required
      placeholder={isFlight ? "Airport code" : "City or location"} autoComplete="off" />
  </label>;
  const date = (name: "start" | "end", label: string) => <label className="search-field booking-date-field">{label}
    <input type={isRental ? "datetime-local" : "date"} name={name} min={name === "end" && search.start > minimum ? search.start : minimum}
      defaultValue={search[name]} required />
  </label>;
  const count = (name: "adults" | "rooms" | "children", label: string, min: number, max: number) => <label className="search-field">{label}
    <input name={name} type="number" min={min} max={max} defaultValue={Number.isFinite(search[name]) ? search[name] : min} required />
  </label>;

  return <form action={action} className="booking-search-form" role="search" aria-label={`Search ${service}`}>
    {locations.length > 0 && <datalist id="booking-locations">{locations.map((item) => <option key={item} value={item} />)}</datalist>}
    {isFlight && <fieldset className="booking-journey">
      <legend>Trip type</legend>
      <label><input type="radio" name="journey" value="oneway" checked={!round} onChange={() => setRound(false)} />One way</label>
      <label><input type="radio" name="journey" value="round" checked={round} onChange={() => setRound(true)} />Round trip</label>
    </fieldset>}
    <div className="booking-search-fields">
      {!isHotel && location("from", isRental ? "Pickup location" : "From")}
      {location("to", isRental ? "Return location" : isHotel ? "Destination" : "To")}
      {date("start", isRental ? "Pickup date and time" : isHotel ? "Check-in" : "Departure date")}
      {(!isFlight || round) && date("end", isRental ? "Return date and time" : isHotel ? "Check-out" : "Return date")}
      {count("adults", isRental ? "Passengers" : isHotel ? "Adults" : "Travellers", 1, 12)}
      {isHotel && <>{count("children", "Children", 0, 8)}{count("rooms", "Rooms", 1, 6)}</>}
      {isFlight && <label className="search-field">Cabin class<select name="cabin" defaultValue={search.cabin}>
        {Object.entries(cabins).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label>}
      <button className="button button-primary" type="submit"><span className="search-icon" aria-hidden="true" />{isRental ? "Search vehicles" : `Search ${service}`}</button>
    </div>
  </form>;
}
