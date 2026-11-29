import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { TripCards, TripSearch } from "@/app/_components/trip-discovery";
import { regions, trips } from "@/app/_components/trips";

export const metadata: Metadata = { title: "Travel packages" };

export default function PackagesPage({ searchParams }: PageProps<"/packages">) {
  return (
    <main id="main-content" className="shell content-page">
      <Suspense fallback={<p role="status">Loading trips…</p>}>
        <PackageResults searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function PackageResults({ searchParams }: Pick<PageProps<"/packages">, "searchParams">) {
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const region = regions.find((option) => option.value === params.region);
  const tokens = query.toLocaleLowerCase("en").split(/\s+/u).filter(Boolean);
  const matches = trips.filter((trip) => {
    const searchable = `${trip.title} ${trip.place} ${trip.style} ${trip.summary}`.toLocaleLowerCase("en");
    return (!region || trip.region === region.value) && tokens.every((token) => searchable.includes(token));
  });
  const returnParams = new URLSearchParams();
  if (query) returnParams.set("q", query);
  if (region) returnParams.set("region", region.value);

  return (
    <>
      <div className="page-intro">
        <h1>{region?.value === "nepal" ? "Trips in Nepal" : region?.value === "international" ? "International trips" : "Travel packages"}</h1>
        <p>Find a destination and explore its itinerary before you travel.</p>
      </div>
      <TripSearch key={returnParams.toString()} query={query} region={region?.value} />
      <section className="search-results" aria-labelledby="results-heading">
        <div className="section-heading">
          <h2 id="results-heading">{matches.length} {matches.length === 1 ? "trip" : "trips"}{query ? ` for “${query}”` : ""}</h2>
          {returnParams.size > 0 && <Link className="text-link" href="/packages">Clear filters</Link>}
        </div>
        {matches.length > 0 ? (
          <TripCards trips={matches} returnQuery={returnParams.toString()} />
        ) : (
          <div className="empty-state">
            <p>Try a nearby destination or search across all destinations.</p>
            <Link className="button button-outline" href="/packages">Browse all trips</Link>
          </div>
        )}
      </section>
    </>
  );
}
