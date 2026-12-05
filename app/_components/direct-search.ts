import { isCalendarDate, todayInNepal } from "./travel-dates";
import { nepalNow } from "./rental-terms";

export const bookingServices = {
  flights: { href: "/flight-services", title: "Find flights", label: "Flights", intro: "Search flights by route, dates and cabin class." },
  hotels: { href: "/hotel-services", title: "Find hotels and stays", label: "Hotels", intro: "Compare rooms by destination, stay dates and group size." },
  rentals: { href: "/vehicle-rentals", title: "Find a rental vehicle", label: "Vehicle rentals", intro: "Find a vehicle for your pickup and return dates." },
} as const;
export type BookingService = keyof typeof bookingServices;
export const cabins = { economy: "Economy", premium: "Premium economy", business: "Business", first: "First" };
export type DirectQuery = { from: string; to: string; start: string; end: string; adults: number; children: number; rooms: number; cabin: string; journey: string };
type RawQuery = Record<string, string | string[] | undefined>;

export function readDirectSearch(service: BookingService, raw: RawQuery) {
  const string = (name: string, limit: number) => typeof raw[name] === "string" ? raw[name].trim().slice(0, limit + 1) : "";
  const count = (name: string, fallback: number) => raw[name] === undefined ? fallback : /^\d{1,2}$/.test(string(name, 2)) ? Number(string(name, 2)) : NaN;
  const round = service === "flights" && string("journey", 7) === "round";
  const search: DirectQuery = {
    from: service === "hotels" ? "" : string("from", 100), to: string("to", 100),
    start: string("start", 16), end: service !== "flights" || round ? string("end", 16) : "",
    adults: count("adults", 1), children: service === "hotels" ? count("children", 0) : 0,
    rooms: service === "hotels" ? count("rooms", 1) : 1,
    cabin: service === "flights" ? string("cabin", 15) || "economy" : "",
    journey: round ? "round" : "oneway",
  };
  const validDate = service === "rentals" ? validLocalDateTime : isCalendarDate;
  const today = service === "rentals" ? nepalNow() : todayInNepal();
  const errors: string[] = [];
  if (!search.to || search.to.length > 100 || (service !== "hotels" && (!search.from || search.from.length > 100))) errors.push("Enter the locations for this search.");
  if (service === "flights" && search.from.toLowerCase() === search.to.toLowerCase()) errors.push("Choose different departure and arrival airports.");
  if (!validDate(search.start) || search.start < today) errors.push("Choose today or a later start date.");
  if (service !== "flights" || round) {
    if (!validDate(search.end) || search.end < search.start || (service !== "flights" && search.end === search.start)) errors.push("Choose a return or end date after the start.");
    else if (Date.parse(search.end.slice(0, 10)) - Date.parse(search.start.slice(0, 10)) > 90 * 86_400_000) errors.push("Search a date range of up to 90 days.");
  }
  if (!(search.adults >= 1 && search.adults <= 12 && search.children >= 0 && search.children <= 8 && search.rooms >= 1 && search.rooms <= 6)) errors.push("Check the traveller and room counts.");
  if (service === "flights" && !Object.hasOwn(cabins, search.cabin)) errors.push("Choose a cabin class.");
  return { search, errors };
}

export function validLocalDateTime(value: string) {
  return /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(value) && isCalendarDate(value.slice(0, 10));
}

export function searchParamsForBooking(search: DirectQuery) {
  return new URLSearchParams(Object.entries(search).map(([key, value]) => [key, String(value)]));
}


export function bookingReturnPath(value: unknown) {
  if (typeof value !== "string" || value.length > 1600) return null;
  if (/^\/book\/(?:flights|hotels|rentals)\?[^#\r\n]*$/.test(value)) return value;
  return /^\/(?:flight|hotel)-services\?inventory=sabre(?:&run=[a-f0-9-]{36})?$/.test(value) ? value : null;
}
