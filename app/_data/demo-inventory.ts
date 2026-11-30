import "server-only";

import type { QuoteCurrency } from "@/app/_components/quote-terms";
import type { DemoService } from "@/app/_components/demo-search";
import { getCatalogue } from "./package-catalogue";

export type DemoOffer = {
  id: string;
  title: string;
  provider: string;
  price: number;
  currency: QuoteCurrency;
  description: string;
  capacity: number;
  from?: string;
  to?: string;
  time?: string;
  returnTime?: string;
  minutes?: number;
  partyLimit?: number;
  image?: { src: string; alt: string };
  style?: string;
  duration?: number;
};

const nprOffer = (offer: Omit<DemoOffer, "currency">): DemoOffer => ({ ...offer, currency: "NPR" });

const demoPhotos = {
  summit: { src: "/travel/demo/flight-summit.webp", alt: "Sample commuter aircraft on a mountain airport apron" },
  skyline: { src: "/travel/demo/flight-skyline.webp", alt: "Sample passenger jet on an airport apron" },
  lakeside: { src: "/travel/demo/hotel-lakeside.webp", alt: "Sample double room with timber furnishings and a wide picture window" },
  courtyard: { src: "/travel/demo/hotel-courtyard.webp", alt: "Sample stone lodge with a landscaped courtyard" },
  compact: { src: "/travel/demo/rental-compact.webp", alt: "Sample silver compact hatchback" },
  suv: { src: "/travel/demo/rental-suv.webp", alt: "Sample olive mid-size SUV" },
  van: { src: "/travel/demo/rental-van.webp", alt: "Sample white passenger van" },
};

const flights = [
  { from: "KTM", to: "PKR", minutes: 30, price: 5400 },
  { from: "KTM", to: "BWA", minutes: 35, price: 6100 },
  { from: "KTM", to: "DEL", minutes: 105, price: 17800 },
  { from: "KTM", to: "BKK", minutes: 205, price: 26500 },
].flatMap((route) => [
  nprOffer({ ...route, id: `summit-${route.to}`, title: "Summit Link Demo", provider: "Summit Link Demo", image: route.minutes > 60 ? demoPhotos.skyline : demoPhotos.summit, time: "08:20", returnTime: "10:15", description: "Nonstop · 7 kg cabin bag included", capacity: 18 }),
  nprOffer({ ...route, id: `skyline-${route.to}`, title: "Skyline Demo Airways", provider: "Skyline Demo Airways", image: demoPhotos.skyline, price: route.price + 1500, time: "14:45", returnTime: "17:10", description: "Nonstop · 15 kg checked bag included", capacity: 22 }),
]);

const hotels = [
  nprOffer({ id: "lakeside-house", title: "Lakeside House", image: demoPhotos.lakeside, provider: "Roamly Stays Demo", to: "pokhara", price: 4800, capacity: 8, partyLimit: 2, description: "Lakeside · Double room · Breakfast included" }),
  nprOffer({ id: "annapurna-courtyard", title: "Annapurna Courtyard", image: demoPhotos.courtyard, provider: "Roamly Stays Demo", to: "pokhara", price: 7200, capacity: 6, partyLimit: 4, description: "Lakeside · Family room · Garden courtyard" }),
  nprOffer({ id: "thamel-house", title: "Thamel House", image: demoPhotos.lakeside, provider: "Roamly Stays Demo", to: "kathmandu", price: 5500, capacity: 10, partyLimit: 3, description: "Thamel · Twin or double room · Breakfast included" }),
  nprOffer({ id: "valley-courtyard", title: "Valley Courtyard", image: demoPhotos.courtyard, provider: "Roamly Stays Demo", to: "kathmandu", price: 7900, capacity: 7, partyLimit: 4, description: "Kathmandu Valley · Family room · Courtyard view" }),
  ...[
    ["chitwan", "Riverbank Lodge", "Riverside · Family room · Breakfast included", 6400],
    ["lumbini", "Lotus Guesthouse", "Central Lumbini · Family room · Garden view", 4400],
    ["delhi", "Garden Court Delhi", "Central Delhi · Family room · Breakfast included", 7300],
    ["bangkok", "Riverside Bangkok", "Riverside · Family room · Breakfast included", 8900],
    ["bali", "Ubud Terrace Stay", "Ubud · Family room · Pool access", 9800],
  ].map(([to, title, description, price]) => nprOffer({ id: `demo-stay-${to}`, title: String(title), provider: "Roamly Stays Demo", image: demoPhotos.courtyard, to: String(to), description: String(description), price: Number(price), partyLimit: 4, capacity: 8 })),
];

const rentals = [
  nprOffer({ id: "city-compact", title: "Compact hatchback", image: demoPhotos.compact, provider: "Valley Drive Demo", price: 4200, capacity: 5, partyLimit: 4, description: "Automatic · 4 passenger seats · 2 bags" }),
  nprOffer({ id: "trail-suv", title: "Mid-size SUV", image: demoPhotos.suv, provider: "Himalayan Wheels Demo", price: 6900, capacity: 5, partyLimit: 5, description: "Automatic · 5 passenger seats · 3 bags" }),
  nprOffer({ id: "highland-van", title: "Passenger van", image: demoPhotos.van, provider: "Valley Drive Demo", price: 9800, capacity: 4, partyLimit: 10, description: "Manual · 10 passenger seats · 6 bags" }),
];

const visas = [
  nprOffer({ id: "document-review", title: "Document review appointment", provider: "Roamly Travel Desk Demo", price: 2500, capacity: 12, description: "30-minute sample appointment · Document checklist review" }),
  nprOffer({ id: "application-walkthrough", title: "Application walkthrough", provider: "Roamly Travel Desk Demo", price: 4000, capacity: 10, description: "45-minute sample appointment · Application preparation" }),
];

const insurance = [
  nprOffer({ id: "essential", title: "Essential Travel", provider: "Roamly Cover Demo", price: 240, capacity: 99, description: "Sample plan · Emergency assistance and baggage delay" }),
  nprOffer({ id: "plus", title: "Travel Plus", provider: "Roamly Cover Demo", price: 420, capacity: 99, description: "Sample plan · Emergency assistance, baggage delay and trip interruption" }),
];

const custom = [
  nprOffer({ id: "local-culture", title: "Local culture and food", provider: "Roamly Experiences Demo", price: 6200, capacity: 12, duration: 2, style: "culture", description: "2 days · Guided market visit, local food and heritage stops" }),
  nprOffer({ id: "nature-break", title: "Nature and viewpoints", provider: "Roamly Experiences Demo", price: 9700, capacity: 12, duration: 3, style: "nature", description: "3 days · Scenic walks, viewpoints and picnic stops" }),
  nprOffer({ id: "slow-weekend", title: "A slower weekend", provider: "Roamly Experiences Demo", price: 7200, capacity: 12, duration: 2, style: "relaxed", description: "2 days · A local guide, flexible stops and free time" }),
];

export function demoInventory(service: DemoService): DemoOffer[] {
  switch (service) {
    case "flights": return flights;
    case "hotels": return hotels;
    case "rentals": return rentals;
    case "visas": return visas;
    case "insurance": return insurance;
    case "custom": return custom;
    case "packages": return getCatalogue().map((trip) => ({
      id: trip.slug, title: trip.title, provider: "Roamly Trips Demo", price: trip.price, currency: "USD",
      to: trip.place, description: `${trip.days} days · ${trip.style}`, duration: trip.days, capacity: 16,
    }));
  }
}
