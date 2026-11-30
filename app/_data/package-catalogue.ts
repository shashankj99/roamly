import { trips, type Trip } from "@/app/_components/trips";
import { getDatabase } from "./database";

type Listing = { slug: string; content: string | null; published: number; featured: number };

function readListing(listing: Listing | undefined, sample: Trip | undefined, includeHidden: boolean): Trip | undefined {
  if (!listing) return sample;
  if (!includeHidden && !listing.published) return undefined;
  return listing.content ? { ...(JSON.parse(listing.content) as Omit<Trip, "slug">), slug: listing.slug } : sample;
}

export function getCatalogueTrip(slug: string, includeHidden = false) {
  const listing = getDatabase().prepare("SELECT slug, content, published, featured FROM site_packages WHERE slug = ?")
    .get(slug) as Listing | undefined;
  return readListing(listing, trips.find((trip) => trip.slug === slug), includeHidden);
}

export function getCatalogue({ includeHidden = false, featured = false } = {}) {
  const listings = getDatabase().prepare("SELECT slug, content, published, featured FROM site_packages ORDER BY slug").all() as Listing[];
  const bySlug = new Map(listings.map((listing) => [listing.slug, listing]));
  const slugs = new Set([...bySlug.keys(), ...trips.map((trip) => trip.slug)]);
  return [...slugs].flatMap((slug) => {
    const listing = bySlug.get(slug);
    if (featured && listing && !listing.featured) return [];
    const trip = readListing(listing, trips.find((sample) => sample.slug === slug), includeHidden);
    return trip ? [trip] : [];
  });
}
