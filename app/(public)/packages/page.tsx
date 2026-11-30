import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { TripCards, TripSearch } from "@/app/_components/trip-discovery";
import { regions } from "@/app/_components/trips";
import { getCatalogue } from "@/app/_data/package-catalogue";
import { connection } from "next/server";

export const metadata: Metadata = { title: "Travel packages" };

export default function PackagesPage({ searchParams }: PageProps<"/packages">) {
  return (
    <main id="main-content" className="catalogue-page">
      <Suspense fallback={<p className="shell catalogue-loading" role="status">Loading trips…</p>}>
        <PackageResults searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function PackageResults({ searchParams }: Pick<PageProps<"/packages">, "searchParams">) {
  await connection();
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const region = regions.find((option) => option.value === params.region);
  const tokens = query.toLocaleLowerCase("en").split(/\s+/u).filter(Boolean);
  const matches = getCatalogue().filter((trip) => {
    const searchable = `${trip.title} ${trip.place} ${trip.style} ${trip.summary}`.toLocaleLowerCase("en");
    return (!region || trip.region === region.value) && tokens.every((token) => searchable.includes(token));
  });
  const returnParams = new URLSearchParams();
  if (query) returnParams.set("q", query);
  if (region) returnParams.set("region", region.value);

  return (
    <>
      <header className="catalogue-heading">
        <div className="shell">
          <h1>{region?.value === "nepal" ? "Trips in Nepal" : region?.value === "international" ? "International trips" : "Travel packages"}</h1>
          <p>Compare destinations, itineraries and prices to find your next trip.</p>
        </div>
      </header>
      <div className="shell catalogue-search">
        <TripSearch key={returnParams.toString()} query={query} region={region?.value} />
      </div>
      <section className="shell search-results catalogue-results" aria-labelledby="results-heading">
        <div className="section-heading">
          <h2 id="results-heading">{matches.length} {matches.length === 1 ? "trip" : "trips"}{query ? ` for “${query}”` : ""}</h2>
          {returnParams.size > 0 && <Link className="text-link" href="/packages">Clear filters</Link>}
        </div>
        {matches.length > 0 ? (
          <TripCards trips={matches} returnQuery={returnParams.toString()} />
        ) : (
          <div className="empty-state">
            <h3>No trips match your search</h3>
            <p>Try another destination or search across all regions.</p>
            <Link className="button button-outline" href="/packages">Browse all trips</Link>
          </div>
        )}
      </section>
    </>
  );
}
