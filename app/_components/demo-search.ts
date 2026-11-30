import { isCalendarDate } from "./travel-dates";
import { nepalNow, rentalDateTime } from "./rental-terms";

export const demoServices = {
  flights: { path: "/flight-services", title: "Find flights", label: "Flights", action: "Search flights", intro: "Compare flights by route, travel dates and cabin class." },
  hotels: { path: "/hotel-services", title: "Find hotels and stays", label: "Hotels", action: "Search hotels", intro: "Compare stays by destination, dates, guests and rooms." },
  rentals: { path: "/vehicle-rentals", title: "Find a rental vehicle", label: "Vehicle rentals", action: "Search vehicles", intro: "Compare vehicles from multiple providers for your pickup and return." },
  packages: { path: "/demo/packages", title: "Choose a package departure", label: "Travel packages", action: "Find departures", intro: "Choose your dates and check availability for your group." },
  visas: { path: "/visa-services", title: "Explore visa services", label: "Visa services", action: "Find appointments", intro: "Choose a destination and reserve a sample document review or visa consultation." },
  insurance: { path: "/travel-insurance", title: "Compare travel cover", label: "Travel insurance", action: "Compare plans", intro: "Explore sample plans for your dates and group size." },
  custom: { path: "/custom-travel-planning", title: "Build your own trip", label: "Custom trips", action: "Find itineraries", intro: "Choose a destination and travel style, then reserve a sample itinerary for your group." },
} as const;

export type DemoService = keyof typeof demoServices;
export type DemoQuery = Record<string, string | string[] | undefined>;
export type DemoSearch = {
  from: string;
  to: string;
  start: string;
  end: string;
  guests: number;
  children: number;
  rooms: number;
  option: string;
  offer: string;
};

export const airportOptions = {
  KTM: "Kathmandu (KTM)",
  PKR: "Pokhara (PKR)",
  BWA: "Bhairahawa (BWA)",
  DEL: "New Delhi (DEL)",
  BKK: "Bangkok (BKK)",
} as const;
export const nepalCities = { kathmandu: "Kathmandu", pokhara: "Pokhara", chitwan: "Chitwan", lumbini: "Lumbini" } as const;
export const stayCities = { ...nepalCities, delhi: "New Delhi", bangkok: "Bangkok", bali: "Bali" } as const;
export const visaDestinations = { india: "India", thailand: "Thailand", indonesia: "Indonesia", australia: "Australia" } as const;
export const cabinOptions = { economy: "Economy", business: "Business" } as const;
export const insuranceRegions = { domestic: "Nepal", international: "International" } as const;
export const travelStyles = { all: "Any style", culture: "Culture", nature: "Nature", relaxed: "Relaxed" } as const;

export function addDays(date: string, days: number) {
  const result = new Date(`${date}T00:00:00Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

export function daysBetween(start: string, end: string) {
  return (Date.parse(`${end.slice(0, 10)}T00:00:00Z`) - Date.parse(`${start.slice(0, 10)}T00:00:00Z`)) / 86400000;
}

export function demoService(value: unknown): DemoService | undefined {
  return typeof value === "string" && Object.hasOwn(demoServices, value) ? value as DemoService : undefined;
}

export function optionLabel(options: Readonly<Record<string, string>>, value: string) {
  return Object.hasOwn(options, value) ? options[value] : value;
}

export function demoSearchDefaults(service: DemoService, today: string): DemoSearch {
  const start = addDays(today, 3);
  const end = addDays(start, 2);
  const defaults = { from: "", to: "", start, end: "", guests: 1, children: 0, rooms: 1, option: "", offer: "" };
  switch (service) {
    case "flights": return { ...defaults, from: "KTM", to: "PKR", option: "economy" };
    case "hotels": return { ...defaults, to: "pokhara", end, guests: 2 };
    case "rentals": return { ...defaults, from: "kathmandu", to: "kathmandu", start: `${start}T10:00`, end: `${end}T10:00`, guests: 2 };
    case "visas": return { ...defaults, to: "thailand" };
    case "insurance": return { ...defaults, to: "international", end };
    case "custom": return { ...defaults, to: "pokhara", option: "all", guests: 2 };
    case "packages": return defaults;
  }
}

export function searchDemo(service: DemoService, query: DemoQuery) {
  const now = nepalNow();
  const today = now.slice(0, 10);
  const defaults = demoSearchDefaults(service, today);
  const validUntil = addDays(today, 365);
  const read = (name: keyof DemoSearch) => {
    const value = query[name];
    return typeof value === "string" ? value.slice(0, 121) : String(defaults[name]);
  };
  const values = {
    from: read("from"), to: read("to"), start: read("start"), end: read("end"),
    guests: Number(read("guests")), children: Number(read("children")), rooms: Number(read("rooms")),
    option: read("option"), offer: read("offer"),
  };
  if (service === "flights" && query.journey === "oneway") values.end = "";
  const errors: string[] = [];
  const validCount = (value: number, min: number, max: number) => Number.isInteger(value) && value >= min && value <= max;
  if (!validCount(values.guests, 1, 12)) errors.push("Choose between 1 and 12 travellers.");
  if (service === "hotels" && (!validCount(values.children, 0, 8) || !validCount(values.rooms, 1, 6))) errors.push("Choose up to 8 children and between 1 and 6 rooms.");

  const locations = service === "flights" ? airportOptions : service === "rentals" ? nepalCities : undefined;
  const destinations = locations ?? (service === "visas" ? visaDestinations : service === "insurance" ? insuranceRegions : service === "packages" ? undefined : stayCities);
  if ((locations && !Object.hasOwn(locations, values.from)) || (destinations && !Object.hasOwn(destinations, values.to))) errors.push("Choose locations from the list.");
  if (service === "flights" && values.from === values.to) errors.push("Choose different departure and arrival airports.");
  if ((service === "flights" && !Object.hasOwn(cabinOptions, values.option)) || (service === "custom" && !Object.hasOwn(travelStyles, values.option))) errors.push("Choose a valid travel option.");

  if (service === "rentals") {
    if (!rentalDateTime(values.start) || values.start < now || values.start.slice(0, 10) > validUntil) errors.push("Choose a pickup time within the next year.");
    if (!rentalDateTime(values.end) || values.end <= values.start || daysBetween(values.start, values.end) > 30) errors.push("Choose a return time after pickup and within 30 days.");
  } else {
    if (!isCalendarDate(values.start) || values.start < today || values.start > validUntil) errors.push("Choose a start date within the next year.");
    const needsEnd = service === "hotels" || service === "insurance" || (service === "flights" && (Boolean(values.end) || query.journey === "round"));
    if (needsEnd && (!isCalendarDate(values.end) || values.end < values.start || daysBetween(values.start, values.end) > 30 || (service === "hotels" && values.end === values.start))) {
      errors.push(service === "hotels" ? "Check-out must be after check-in and within 30 nights." : "Choose an end date on or after the start date and within 30 days.");
    }
    if (!needsEnd) values.end = "";
  }

  return { values, errors, today };
}

export function demoSearchParams(service: DemoService, values: DemoSearch) {
  const keys: (keyof DemoSearch)[] = ["start", "guests"];
  if (service === "flights" || service === "rentals") keys.push("from");
  if (service !== "packages") keys.push("to");
  if (values.end) keys.push("end");
  if (service === "hotels") keys.push("children", "rooms");
  if (service === "flights" || service === "custom") keys.push("option");
  if (service === "packages" && values.offer) keys.push("offer");
  return new URLSearchParams(keys.map((key) => [key, String(values[key])]));
}
