import { existsSync, readFileSync } from "node:fs";
import { todayInNepal } from "../app/_components/travel-dates.ts";
import { writeTransaction } from "../app/_data/database.ts";
import { saveSiteContent } from "../app/_data/site-content.mjs";

for (const file of [".env.local", ".env"]) {
  if (existsSync(file)) process.loadEnvFile(file);
}

const catalogue = JSON.parse(readFileSync(new URL("../data/catalogue.json", import.meta.url), "utf8"));
saveSiteContent({ packages: catalogue.packages }, undefined, { insertOnly: true });

const today = todayInNepal();
const daysAfter = (days) => new Date(Date.parse(today) + days * 86_400_000).toISOString().slice(0, 10);
const flights = [
  ["KTM", "PKR", "Kathmandu to Pokhara", "09:20", "09:50", 480000],
  ["PKR", "KTM", "Pokhara to Kathmandu", "14:15", "14:45", 470000],
  ["KTM", "BWA", "Kathmandu to Bhairahawa", "11:00", "11:40", 590000],
  ["BWA", "KTM", "Bhairahawa to Kathmandu", "15:15", "15:55", 570000],
];
const hotels = [
  ["pokhara-lakeside", "Lakeside double room", "Pokhara", "Double room", 2, 390000],
  ["kathmandu-city", "City twin room", "Kathmandu", "Twin room", 2, 440000],
  ["chitwan-family", "Family garden room", "Chitwan", "Family room", 4, 580000],
];
const rentals = [
  ["kathmandu-car", "Car with driver", "Kathmandu", "Kathmandu", "Sedan", 4, 560000],
  ["kathmandu-pokhara", "Private intercity transfer", "Kathmandu", "Pokhara", "SUV", 5, 1150000],
  ["pokhara-van", "Group van with driver", "Pokhara", "Pokhara", "Van", 10, 820000],
];
const terms = "Sample inventory for trying the booking flow. This reservation does not arrange travel or reserve supplier capacity.";

const added = writeTransaction((db) => {
  const insert = db.prepare(`
    INSERT INTO direct_inventory (starter_key, service, name, provider, origin, destination, starts_at, ends_at, variant, capacity, occupancy, unit_minor, terms, published)
    VALUES (?, ?, ?, '', ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    ON CONFLICT (starter_key) DO NOTHING
  `);
  const counts = { flights: 0, hotels: 0, rentals: 0 };

  for (let day = 1; day <= 30; day += 1) {
    const date = daysAfter(day);
    for (const [from, to, name, departure, arrival, price] of flights) {
      counts.flights += Number(insert.run(`flight-${from}-${to}-${date}`, "flights", name, from, to, `${date}T${departure}`, `${date}T${arrival}`, "economy", 24, 1, price, terms).changes);
    }
  }

  const start = `${today}T00:00`;
  const end = `${daysAfter(365)}T00:00`;
  for (const [key, name, destination, variant, occupancy, price] of hotels) {
    counts.hotels += Number(insert.run(`hotel-${key}`, "hotels", name, "", destination, start, end, variant, 10, occupancy, price, terms).changes);
  }
  for (const [key, name, from, to, variant, occupancy, price] of rentals) {
    counts.rentals += Number(insert.run(`rental-${key}`, "rentals", name, from, to, start, end, variant, 8, occupancy, price, terms).changes);
  }

  return counts;
});

console.log(`Starter itineraries are available. Added ${added.flights} sample flights, ${added.hotels} sample hotels and ${added.rentals} sample rentals. Existing inventory was preserved.`);
