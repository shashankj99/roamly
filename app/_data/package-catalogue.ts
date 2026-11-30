import type { Trip } from "@/app/_components/trips";
import seedContent from "@/data/catalogue.json";
import { getDatabase } from "./database";

type Listing = { slug: string; content: string | null };

const starterTrips = new Map(seedContent.packages.map((trip) => [trip.slug, trip as Trip]));
export const starterPackageSlugs = [...starterTrips.keys()];

export function getCatalogueTrip(slug: string, includeHidden = false) {
  const listing = getDatabase().prepare("SELECT slug, content FROM site_packages WHERE slug = ? AND (? OR published = 1)")
    .get(slug, Number(includeHidden)) as Listing | undefined;
  if (listing?.content) return { ...(JSON.parse(listing.content) as Omit<Trip, "slug">), slug };
  return includeHidden ? starterTrips.get(slug) : undefined;
}

export function getCatalogue({ includeHidden = false, featured = false } = {}) {
  const listings = getDatabase().prepare(`
    SELECT slug, content FROM site_packages WHERE (? OR published = 1) AND (? = 0 OR featured = 1) ORDER BY slug
  `).all(Number(includeHidden), Number(featured)) as Listing[];
  const trips = includeHidden && !featured ? new Map(starterTrips) : new Map<string, Trip>();
  for (const listing of listings) {
    if (listing.content) trips.set(listing.slug, { ...(JSON.parse(listing.content) as Omit<Trip, "slug">), slug: listing.slug });
  }
  return [...trips.values()];
}
