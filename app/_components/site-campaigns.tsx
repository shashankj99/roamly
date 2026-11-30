import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { getDatabase } from "@/app/_data/database";

type Kind = "banner" | "promotion" | "testimonial";
type Campaign = { slug: string; heading: string; body: string; href: string | null; label: string | null };

export function HomepageContent({ kind, empty }: { kind: Kind; empty?: string }) {
  return <Suspense><PublishedContent kind={kind} empty={empty} /></Suspense>;
}

async function PublishedContent({ kind, empty }: { kind: Kind; empty?: string }) {
  await connection();
  const entries = getDatabase().prepare(`
    SELECT slug, heading, body, href, label FROM site_campaigns WHERE kind = ? AND published = 1 ORDER BY slug
  `).all(kind) as Campaign[];
  if (!entries.length) return empty ? <p>{empty}</p> : null;
  if (kind === "banner") {
    const banner = entries[0];
    return (
      <aside className="home-announcement" aria-label={banner.heading}>
        <div className="shell"><strong>{banner.heading}</strong><p>{banner.body}</p>
          {banner.href && banner.label && <Link className="text-link" href={banner.href}>{banner.label}</Link>}
        </div>
      </aside>
    );
  }
  return (
    <section className="home-content-block" aria-label={kind === "promotion" ? "Special offers" : "Traveller reviews"}>
      {!empty && <div className="section-heading"><h2>{kind === "promotion" ? "Special offers" : "What travellers say"}</h2></div>}
      <ul className="resource-grid">
        {entries.map(({ slug, heading, body, href, label }) => (
          <li key={slug} className="resource-card">
            {kind === "testimonial" ? <blockquote><p>{body}</p><footer>{heading}</footer></blockquote> : (
              <><h3>{heading}</h3><p>{body}</p>{href && label && <Link className="text-link" href={href}>{label}</Link>}</>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
