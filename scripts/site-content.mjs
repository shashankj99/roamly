import { existsSync, readFileSync } from "node:fs";
import { isCalendarDate } from "../app/_components/travel-dates.ts";
import { writeTransaction } from "../app/_data/database.ts";

const filePath = process.argv[2];
if (!filePath) {
  console.error("Usage: npm run site:content -- path/to/content.json");
  process.exit(1);
}

for (const file of [".env.local", ".env"]) {
  if (existsSync(file)) process.loadEnvFile(file);
}

function text(record, field, limit) {
  const value = record[field];
  if (typeof value !== "string" || !value.trim() || value.length > limit) throw new Error(`Invalid ${field}.`);
  return value.trim();
}

function slug(record) {
  const value = text(record, "slug", 80);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)) throw new Error("Use a lowercase, hyphenated slug.");
  return value;
}

function published(record) {
  if (typeof record.published !== "boolean") throw new Error("Set published to true or false.");
  return Number(record.published);
}

const data = JSON.parse(readFileSync(filePath, "utf8"));
const campaigns = (data.campaigns ?? []).map((entry) => {
  const { kind } = entry;
  if (!["banner", "promotion", "testimonial"].includes(kind)) throw new Error("Unknown campaign kind.");
  const href = entry.href == null ? null : text(entry, "href", 180);
  const label = href ? text(entry, "label", 65) : null;
  if (href && !/^\/[a-z\d][a-z\d/?=&%._#-]*$/i.test(href)) throw new Error("Use an internal link starting with a single /.");
  return [slug(entry), kind, text(entry, "heading", 120), text(entry, "body", 800), label, href, published(entry)];
});
const offers = (data.rentalOffers ?? []).map((entry) => {
  const { seats, dailyMinor, currency } = entry;
  if (!["USD", "NPR"].includes(currency)) throw new Error("Use USD or NPR for an offer’s currency.");
  if (!Number.isInteger(seats) || seats < 1 || seats > 70) throw new Error("Seats must be between 1 and 70.");
  if (!Number.isInteger(dailyMinor) || dailyMinor < 1 || dailyMinor > 99999999999) throw new Error("Set a positive daily rate in minor currency units.");
  return [
    slug(entry), text(entry, "provider", 120), text(entry, "vehicle", 120), seats,
    text(entry, "pickup", 100), text(entry, "dropoff", 100), currency, dailyMinor, text(entry, "terms", 2000), published(entry),
  ];
});
function localPhoto(record) {
  const path = text(record, "image", 160);
  if (!/^\/travel\/[a-z\d_-]+\.(?:webp|jpg|jpeg|png|avif)$/i.test(path) || !existsSync(`public${path}`)) {
    throw new Error("Store each package photo in public/travel and use its /travel/ URL.");
  }
  return path;
}

function list(record, field, limit) {
  const values = record[field];
  if (!Array.isArray(values) || values.length > 30) throw new Error(`Provide up to 30 entries for ${field}.`);
  return values.map((value) => text({ [field]: value }, field, limit));
}

const packages = (data.packages ?? []).map((entry) => {
  const key = slug(entry);
  const visible = published(entry);
  if (!visible && !entry.title) return [key, null, 0, 0];
  if (!["nepal", "international"].includes(entry.region)) throw new Error("Use nepal or international for a package’s region.");
  if (!Number.isInteger(entry.days) || entry.days < 1 || entry.days > 120) throw new Error("Package duration must be between 1 and 120 days.");
  if (!Number.isSafeInteger(entry.price) || entry.price < 1 || entry.price > 999999999) throw new Error("Set a positive package price in whole USD.");
  if (typeof entry.featured !== "boolean") throw new Error("Set featured to true or false.");
  if (!Array.isArray(entry.itinerary) || !entry.itinerary.length || entry.itinerary.length > 120) throw new Error("Provide one or more itinerary stops.");
  if (entry.nextDeparture != null && (typeof entry.nextDeparture !== "string" || !isCalendarDate(entry.nextDeparture))) {
    throw new Error("Use YYYY-MM-DD for the optional next departure.");
  }
  if (entry.gallery != null && (!Array.isArray(entry.gallery) || entry.gallery.length > 12)) throw new Error("Provide at most 12 gallery photos.");
  const content = {
    title: text(entry, "title", 120),
    place: text(entry, "place", 120),
    region: entry.region,
    style: text(entry, "style", 70),
    days: entry.days,
    price: entry.price,
    image: localPhoto(entry),
    imageAlt: text(entry, "imageAlt", 200),
    summary: text(entry, "summary", 600),
    itinerary: entry.itinerary.map((stop) => ({
      days: text(stop, "days", 45), title: text(stop, "title", 120), description: text(stop, "description", 1000),
    })),
    accommodation: text(entry, "accommodation", 800),
    inclusions: list(entry, "inclusions", 180),
    exclusions: list(entry, "exclusions", 180),
    nextDeparture: entry.nextDeparture ?? undefined,
    terms: text(entry, "terms", 2000),
    gallery: entry.gallery?.map((photo) => ({ image: localPhoto(photo), alt: text(photo, "alt", 200) })),
  };
  return [key, JSON.stringify(content), visible, Number(entry.featured)];
});
const policies = (data.policies ?? []).map((entry) => {
  const key = slug(entry);
  if (!["privacy-policy", "terms-and-conditions", "cancellation-and-refund-policy"].includes(key)) throw new Error("Unknown policy page.");
  return [key, text(entry, "body", 30000)];
});
if (!campaigns.length && !offers.length && !packages.length && !policies.length) throw new Error("Provide at least one campaign, rental offer, package or policy.");


writeTransaction((db) => {
  const saveCampaign = db.prepare(`
    INSERT INTO site_campaigns (slug, kind, heading, body, label, href, published) VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (slug) DO UPDATE SET kind = excluded.kind, heading = excluded.heading, body = excluded.body,
      label = excluded.label, href = excluded.href, published = excluded.published
  `);
  const saveOffer = db.prepare(`
    INSERT INTO rental_offers (slug, provider, vehicle, seats, pickup, dropoff, currency, daily_minor, terms, published)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (slug) DO UPDATE SET
      provider = excluded.provider, vehicle = excluded.vehicle, seats = excluded.seats, pickup = excluded.pickup,
      dropoff = excluded.dropoff, currency = excluded.currency, daily_minor = excluded.daily_minor,
      terms = excluded.terms, published = excluded.published
  `);
  const savePackage = db.prepare(`
    INSERT INTO site_packages (slug, content, published, featured) VALUES (?, ?, ?, ?)
    ON CONFLICT (slug) DO UPDATE SET content = COALESCE(excluded.content, site_packages.content),
      published = excluded.published, featured = excluded.featured
  `);
  const savePolicy = db.prepare(`
    INSERT INTO site_policies (slug, body) VALUES (?, ?) ON CONFLICT (slug) DO UPDATE SET body = excluded.body
  `);
  for (const policy of policies) savePolicy.run(...policy);
  for (const trip of packages) savePackage.run(...trip);
  for (const campaign of campaigns) saveCampaign.run(...campaign);
  for (const offer of offers) saveOffer.run(...offer);
});
console.log(`Saved ${campaigns.length} homepage entries, ${offers.length} rental offers, ${packages.length} travel packages, and ${policies.length} policies.`);
