import { existsSync, readFileSync } from "node:fs";
import { isAbsolute } from "node:path";
import { todayInNepal } from "../app/_components/travel-dates.ts";
import { writeTransaction } from "../app/_data/database.ts";
import { saveSiteContent } from "../app/_data/site-content.mjs";
import { flights, hotels, rentals } from "../data/direct-inventory.mjs";

const production = process.argv.includes("--production");
const envFiles = production
  ? [".env.production.local", ".env.local", ".env.production", ".env"]
  : [".env.local", ".env"];

for (const file of envFiles) {
  if (existsSync(file)) process.loadEnvFile(file);
}

if (production && !isAbsolute(process.env.ROAMLY_DB_PATH ?? "")) {
  console.error("Set ROAMLY_DB_PATH to the absolute SQLite path used by the production app.");
  process.exit(1);
}

const catalogue = JSON.parse(readFileSync(new URL("../data/catalogue.json", import.meta.url), "utf8"));
saveSiteContent({ packages: catalogue.packages }, undefined, { insertOnly: true });

const today = todayInNepal();
const daysAfter = (days) => new Date(Date.parse(today) + days * 86_400_000).toISOString().slice(0, 10);
const terms = "Sample inventory for trying the booking flow. This reservation does not arrange travel or reserve supplier capacity.";

const added = writeTransaction((db) => {
  const insert = db.prepare(`
    INSERT INTO direct_inventory (starter_key, service, name, provider, origin, destination, starts_at, ends_at, variant, capacity, occupancy, unit_minor, terms, published)
    VALUES (?, ?, ?, '', ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    ON CONFLICT (starter_key) DO NOTHING
  `);
  const counts = { flights: 0, hotels: 0, rentals: 0 };

  for (let day = 1; day <= 60; day += 1) {
    const date = daysAfter(day);
    for (const [slot, from, to, name, departure, arrival, price] of flights) {
      const routeKey = `flight-${from}-${to}-${date}`;
      const key = slot ? `${routeKey}-${slot}` : routeKey;
      counts.flights += Number(insert.run(key, "flights", name, from, to, `${date}T${departure}`, `${date}T${arrival}`, "economy", 24, 1, price, terms).changes);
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
