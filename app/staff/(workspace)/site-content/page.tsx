import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getDatabase } from "@/app/_data/database";
import { getCatalogueTrip } from "@/app/_data/package-catalogue";
import { requireStaff } from "@/app/_data/staff-session";
import { StaffAccount } from "../queue-ui";
import { campaignKinds, contentSections, contentSection, contentUrl, policies, type ContentGroup } from "./content-types";
import { ContentEditor, PhotoLibraryUpload, type Draft } from "./editor";

export const metadata: Metadata = { title: "Site content" };
type Props = Pick<PageProps<"/staff/site-content">, "searchParams">;
type Row = { slug: string; title: string | null; detail: string | null; published: number };
const queries = {
  packages: "SELECT slug, json_extract(content, '$.title') AS title, json_extract(content, '$.place') AS detail, published FROM site_packages ORDER BY title, slug",
  rentalOffers: "SELECT slug, vehicle AS title, provider AS detail, published FROM rental_offers ORDER BY vehicle, slug",
  campaigns: "SELECT slug, heading AS title, kind AS detail, published FROM site_campaigns ORDER BY kind, heading",
  policies: "SELECT slug, slug AS title, NULL AS detail, 1 AS published FROM site_policies",
};
const bundledPhotos = [
  ["hero", "Himalayan peaks"], ["khumbu", "Khumbu valley"], ["namche", "Namche Bazaar"],
  ["phewa", "Phewa Lake"], ["pokhara", "Pokhara"], ["bali", "Bali rice terraces"], ["tanah-lot", "Tanah Lot temple"],
].map(([key, label]) => ({ path: `/travel/${key}.webp`, label }));

export default function SiteContentPage({ searchParams }: Props) {
  return <main id="main-content" className="staff-main">
    <Suspense fallback={<p role="status">Loading site content…</p>}><SiteContent searchParams={searchParams} /></Suspense>
  </main>;
}

async function SiteContent({ searchParams }: Props) {
  const staff = await requireStaff();
  if (!staff.canManageSite) notFound();
  const { group, slug, saved } = await searchParams;
  const selected = contentSection(group);
  const section = contentSections[selected];
  const db = getDatabase();
  const uploaded = selected === "photos" || (selected === "packages" && slug)
    ? (db.prepare("SELECT '/site-photos/' || id AS path, name AS label FROM site_photos ORDER BY uploaded_at DESC").all() as typeof bundledPhotos)
      .map(({ path, label }) => ({ path, label })) : [];
  const savedRow = typeof saved === "string" && selected !== "photos";
  const item = typeof slug === "string" && /^[a-z0-9-]{1,80}$/.test(slug) ? slug : null;

  let rows: Row[] = [];
  let draft: Draft | null = null;
  let title = "Site content";
  if (selected !== "photos") {
    rows = db.prepare(queries[selected]).all() as Row[];
    if (selected === "policies") {
      const published = new Set(rows.map((row) => row.slug));
      rows = Object.entries(policies).map(([key, title]) => ({ slug: key, title, detail: null, published: Number(published.has(key)) }));
    }
    if (item) {
      const existing = rows.find((row) => row.slug === item);
      if (!existing && (item !== "new" || selected === "policies")) notFound();
      title = existing ? `Edit ${existing.title ?? item}` : `Add ${section.single}`;
      draft = readDraft(selected, existing);
    }
  }

  return <>
    <header className="staff-page-heading"><h1>{title}</h1><StaffAccount name={staff.name} /></header>
    <nav className="staff-tabs cms-tabs" aria-label="Website content">
      {Object.entries(contentSections).map(([key, section]) =>
        <Link href={contentUrl(key as keyof typeof contentSections)} aria-current={selected === key ? "page" : undefined} key={key}>{section.title}</Link>
      )}
    </nav>
    {savedRow && rows.some((row) => row.slug === saved) && <p className="form-receipt cms-feedback" role="status">Changes saved.</p>}
    {selected === "photos" ? <section className="staff-panel cms-library">
      <div className="staff-table-heading"><h2>Photo library</h2></div>
      <PhotoLibraryUpload />
      <ul className="cms-photo-grid">{[...uploaded, ...bundledPhotos].map(({ path, label }) => <li key={path}>
        <Image src={path} alt="" width={240} height={150} unoptimized /><span>{label}</span>
      </li>)}</ul>
    </section> : draft ? <ContentEditor key={`${selected}/${item}`} group={selected} slug={item === "new" ? null : item} draft={draft}
      photos={photoChoices([...uploaded, ...bundledPhotos], draft)} /> : <section className="staff-panel">
      <div className="staff-table-heading cms-table-heading">
        <h2>{section.title}</h2>
        {selected !== "policies" && <Link className="button button-primary" href={contentUrl(selected, "new")}>Add {section.single}</Link>}
      </div>
      {rows.length ? <table className="staff-table cms-table">
        <thead><tr><th scope="col">Name</th><th scope="col">Status</th><th scope="col">Actions</th></tr></thead>
        <tbody>{rows.map(({ slug, title, detail, published }) => <tr key={slug}>
          <td><Link className="staff-record-link" href={contentUrl(selected, slug)}>{title ?? getCatalogueTrip(slug, true)?.title ?? slug}</Link>
            {detail && <small className="staff-table-secondary">{selected === "campaigns" ? campaignKinds[detail as keyof typeof campaignKinds] : detail}</small>}
          </td>
          <td><span className="staff-status" data-status={published ? "confirmed" : undefined}>{published ? "Published" : selected === "policies" ? "Needs text" : "Hidden"}</span></td>
          <td><Link className="text-link" aria-label={`Edit ${title ?? slug}`} href={contentUrl(selected, slug)}>Edit</Link>
            {Boolean(published) && selected !== "campaigns" && selected !== "rentalOffers" && <Link className="text-link" aria-label={`View ${title ?? slug} on the website`} href={`${selected === "packages" ? "/packages/" : "/"}${slug}`}>View</Link>}
          </td>
        </tr>)}</tbody>
      </table> : <p className="staff-empty">No entries yet. Add an entry to get started.</p>}
    </section>}
  </>;
}

function readDraft(group: ContentGroup, entry?: Row): Draft {
  const db = getDatabase();
  const draft: Draft = { fields: { visibility: entry?.published ? "published" : "hidden" }, itinerary: [{}], gallery: [] };
  const { fields } = draft;
  if (group === "packages") {
    if (!entry) { fields.region = "nepal"; return draft; }
    const trip = getCatalogueTrip(entry.slug, true);
    if (!trip) { fields.region = "nepal"; return draft; }
    Object.assign(fields, {
      title: trip.title, place: trip.place, region: trip.region, style: trip.style, days: String(trip.days), price: String(trip.price),
      image: typeof trip.image === "string" ? trip.image : trip.image.src, imageAlt: trip.imageAlt, summary: trip.summary,
      accommodation: trip.accommodation, terms: trip.terms ?? "", nextDeparture: trip.nextDeparture ?? "",
      inclusions: trip.inclusions.join("\n"), exclusions: trip.exclusions.join("\n"),
      featured: db.prepare("SELECT featured FROM site_packages WHERE slug = ?").get(entry.slug)?.featured ? "yes" : "",
    });
    draft.itinerary = trip.itinerary.map(({ days, title, description }) => ({ day: days, stop: title, description }));
    draft.gallery = (trip.gallery ?? []).map(({ image, alt }) => ({ galleryImage: image, galleryAlt: alt }));
  } else if (group === "rentalOffers") {
    const row = entry && db.prepare("SELECT provider, vehicle, seats, pickup, dropoff, currency, daily_minor, rate_on_request, terms FROM rental_offers WHERE slug = ?").get(entry.slug);
    Object.assign(fields, row ? { ...row, seats: String(row.seats), rate: row.rate_on_request ? "" : (Number(row.daily_minor) / 100).toFixed(2), pricing: row.rate_on_request ? "quote" : "fixed" } : { currency: "NPR", pricing: "fixed" });
  } else if (group === "campaigns") {
    const row = entry && db.prepare("SELECT kind, heading, body, coalesce(label, '') AS label, coalesce(href, '') AS href FROM site_campaigns WHERE slug = ?").get(entry.slug);
    Object.assign(fields, row ?? { kind: "banner" });
  } else if (entry) {
    fields.body = String(db.prepare("SELECT body FROM site_policies WHERE slug = ?").get(entry.slug)?.body ?? "");
  }
  return draft;
}


function photoChoices(library: typeof bundledPhotos, draft: Draft) {
  const existing = [draft.fields.image, ...draft.gallery.map((photo) => photo.galleryImage)];
  const choices = new Map(library.map((photo) => [photo.path, photo]));
  for (const path of existing) {
    if (path && !choices.has(path)) choices.set(path, { path, label: path.split("/").pop() ?? "Current photo" });
  }
  return [...choices.values()];
}
