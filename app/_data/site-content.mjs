import { existsSync } from "node:fs";
import { isCalendarDate } from "../_components/travel-dates.ts";
import { getDatabase, writeTransaction } from "./database.ts";

export class ContentUpdateError extends Error {}

function text(record, field, limit) {
  if (!record || typeof record !== "object" || Array.isArray(record)) throw new ContentUpdateError(`Invalid record for ${field}.`);
  const value = record[field];
  if (typeof value !== "string" || !value.trim() || value.length > limit) throw new ContentUpdateError(`Invalid ${field}.`);
  return value.trim();
}

function slug(record) {
  const value = text(record, "slug", 80);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)) throw new ContentUpdateError("Use a lowercase, hyphenated slug.");
  return value;
}

function published(record) {
  if (typeof record.published !== "boolean") throw new ContentUpdateError("Set published to true or false.");
  return Number(record.published);
}

function localPhoto(record) {
  const path = text(record, "image", 160);
  const uploaded = /^\/site-photos\/([a-f\d]{64})$/.exec(path);
  if (uploaded && getDatabase().prepare("SELECT 1 FROM site_photos WHERE id = ?").get(uploaded[1])) return path;
  if (!/^\/travel\/[a-z\d_-]+\.(?:webp|jpg|jpeg|png|avif)$/i.test(path) || !existsSync(/* turbopackIgnore: true */ `public${path}`)) {
    throw new ContentUpdateError("Choose a photo from the photo library.");
  }
  return path;
}

function list(record, field, limit) {
  const values = record[field];
  if (!Array.isArray(values) || values.length > 30) throw new ContentUpdateError(`Provide up to 30 entries for ${field}.`);
  return values.map((value) => text({ [field]: value }, field, limit));
}

/** @param {(database: import("node:sqlite").DatabaseSync) => boolean} [authorize] */
export function saveSiteContent(data, authorize = () => true, { insertOnly = false } = {}) {
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new ContentUpdateError("Provide a JSON object with content arrays.");
  for (const key of Object.keys(data)) {
    if (!["campaigns", "rentalOffers", "packages", "policies"].includes(key) || !Array.isArray(data[key])) throw new ContentUpdateError(`Unknown content array: ${key}.`);
    if (data[key].some((record) => !record || typeof record !== "object" || Array.isArray(record))) {
      throw new ContentUpdateError(`Provide valid records in ${key}.`);
    }
  }
  const campaigns = (data.campaigns ?? []).map((entry) => {
    const { kind } = entry;
    if (!["banner", "promotion", "testimonial"].includes(kind)) throw new ContentUpdateError("Unknown campaign kind.");
    const href = entry.href == null ? null : text(entry, "href", 180);
    const label = href ? text(entry, "label", 65) : null;
    if (href && !/^\/[a-z\d][a-z\d/?=&%._#-]*$/i.test(href)) throw new ContentUpdateError("Use an internal link starting with a single /.");
    return [slug(entry), kind, text(entry, "heading", 120), text(entry, "body", 800), label, href, published(entry)];
  });
  const offers = (data.rentalOffers ?? []).map((entry) => {
    const { seats, dailyMinor, currency, rateOnRequest = false } = entry;
    if (!["USD", "NPR"].includes(currency)) throw new ContentUpdateError("Use USD or NPR for an offer’s currency.");
    if (!Number.isInteger(seats) || seats < 1 || seats > 70) throw new ContentUpdateError("Seats must be between 1 and 70.");
    if (typeof rateOnRequest !== "boolean") throw new ContentUpdateError("Set rateOnRequest to true or false.");
    if (!rateOnRequest && (!Number.isInteger(dailyMinor) || dailyMinor < 1 || dailyMinor > 99999999999)) throw new ContentUpdateError("Set a positive daily rate in minor currency units.");
    return [
      slug(entry), text(entry, "provider", 120), text(entry, "vehicle", 120), seats,
      text(entry, "pickup", 100), text(entry, "dropoff", 100), currency, rateOnRequest ? 1 : dailyMinor, text(entry, "terms", 2000), published(entry), Number(rateOnRequest),
    ];
  });
  const packages = (data.packages ?? []).map((entry) => {
    const key = slug(entry);
    const visible = published(entry);
    if (!visible && !entry.title) return [key, null, 0, 0];
    if (!["nepal", "international"].includes(entry.region)) throw new ContentUpdateError("Use nepal or international for a package’s region.");
    if (!Number.isInteger(entry.days) || entry.days < 1 || entry.days > 120) throw new ContentUpdateError("Package duration must be between 1 and 120 days.");
    if (!Number.isSafeInteger(entry.price) || entry.price < 1 || entry.price > 999999999) throw new ContentUpdateError("Set a positive package price in whole USD.");
    if (typeof entry.featured !== "boolean") throw new ContentUpdateError("Set featured to true or false.");
    if (!Array.isArray(entry.itinerary) || !entry.itinerary.length || entry.itinerary.length > 120) throw new ContentUpdateError("Provide one or more itinerary stops.");
    if (entry.nextDeparture != null && (typeof entry.nextDeparture !== "string" || !isCalendarDate(entry.nextDeparture))) {
      throw new ContentUpdateError("Use YYYY-MM-DD for the optional next departure.");
    }
    if (entry.gallery != null && (!Array.isArray(entry.gallery) || entry.gallery.length > 12)) throw new ContentUpdateError("Provide at most 12 gallery photos.");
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
    if (!["privacy-policy", "terms-and-conditions", "cancellation-and-refund-policy"].includes(key)) throw new ContentUpdateError("Unknown policy page.");
    return [key, text(entry, "body", 30000)];
  });
  if (!campaigns.length && !offers.length && !packages.length && !policies.length) throw new ContentUpdateError("Provide at least one campaign, rental offer, package or policy.");

  writeTransaction((db) => {
    if (!authorize(db)) throw new ContentUpdateError("Your staff account does not have site administration access.");
    const saveCampaign = db.prepare(`
      INSERT INTO site_campaigns (slug, kind, heading, body, label, href, published) VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (slug) DO UPDATE SET kind = excluded.kind, heading = excluded.heading, body = excluded.body,
        label = excluded.label, href = excluded.href, published = excluded.published
    `);
    const saveOffer = db.prepare(`
      INSERT INTO rental_offers (slug, provider, vehicle, seats, pickup, dropoff, currency, daily_minor, terms, published, rate_on_request)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (slug) ${insertOnly ? "DO NOTHING" : `DO UPDATE SET
        provider = excluded.provider, vehicle = excluded.vehicle, seats = excluded.seats,
        pickup = excluded.pickup, dropoff = excluded.dropoff, currency = excluded.currency,
        daily_minor = excluded.daily_minor, terms = excluded.terms, published = excluded.published,
        rate_on_request = excluded.rate_on_request`}
    `);
    const savePackage = db.prepare(`
      INSERT INTO site_packages (slug, content, published, featured) VALUES (?, ?, ?, ?)
      ON CONFLICT (slug) ${insertOnly ? "DO NOTHING" : "DO UPDATE SET content = COALESCE(excluded.content, site_packages.content), published = excluded.published, featured = excluded.featured"}
    `);
    const savePolicy = db.prepare(`
      INSERT INTO site_policies (slug, body) VALUES (?, ?) ON CONFLICT (slug) DO UPDATE SET body = excluded.body
    `);
    for (const policy of policies) savePolicy.run(...policy);
    for (const trip of packages) savePackage.run(...trip);
    for (const campaign of campaigns) saveCampaign.run(...campaign);
    for (const offer of offers) saveOffer.run(...offer);
  });
  return { campaigns: campaigns.length, offers: offers.length, packages: packages.length, policies: policies.length };
}
