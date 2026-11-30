"use server";

import { createHash, randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import sharp from "sharp";
import { writeTransaction } from "@/app/_data/database";
import { ContentUpdateError, saveSiteContent } from "@/app/_data/site-content.mjs";
import { requireStaff } from "@/app/_data/staff-session";
import type { DatabaseSync } from "node:sqlite";
import { type ContentGroup, contentSection, contentUrl, policies } from "./content-types";

const tables = { packages: "site_packages", rentalOffers: "rental_offers", campaigns: "site_campaigns", policies: "site_policies" } as const;

function hasSiteAccess(db: DatabaseSync, id: number) {
  return Boolean(db.prepare("SELECT 1 FROM staff_users WHERE id = ? AND disabled_at IS NULL AND is_agent = 0 AND can_manage_site = 1").get(id));
}

const fieldNames: Record<string, string> = {
  title: "package or itinerary title", place: "destination", style: "trip style", summary: "overview",
  days: "day or date range", description: "day description", image: "cover or gallery photo",
  imageAlt: "cover photo description", alt: "gallery photo description", pickup: "pickup location",
  dropoff: "return location", vehicle: "vehicle name", provider: "rental operator",
  heading: "heading or traveller name", body: "body text", label: "button text", terms: "terms",
};

export async function publishContent(group: ContentGroup, existing: string | null, _state: { error?: string }, form: FormData): Promise<{ error?: string }> {
  const staff = await requireStaff();
  if (!staff.canManageSite || !Object.hasOwn(tables, group) || contentSection(group) !== group) {
    return { error: "Your account does not have access to edit website content." };
  }

  const value = (name: string) => String(form.get(name) ?? "").trim();
  const lines = (name: string) => value(name).split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const rows = (columns: string[], limit: number) => {
    const values = columns.map((column) => form.getAll(column));
    if (values[0].length > limit || values.some((column) => column.length !== values[0].length)) {
      throw new ContentUpdateError(`This section can contain up to ${limit} rows.`);
    }
    return values[0].map((_, index) => Object.fromEntries(columns.map((column, i) => [column, String(values[i][index]).trim()])));
  };
  const title = value(group === "packages" ? "title" : group === "rentalOffers" ? "vehicle" : "heading");
  const base = title.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 65).replace(/^-|-$/g, "");
  const slug = existing ?? (group === "policies" ? value("policy") : `${base || "listing"}-${randomBytes(4).toString("hex")}`);
  const published = value("visibility") === "published";
  const rateOnRequest = value("pricing") === "quote";
  const rate = value("rate");
  const dailyMinor = /^\d{1,9}(?:\.\d{1,2})?$/.test(rate) ? Math.round(Number(rate) * 100) : NaN;

  try {
    let record;
    switch (group) {
      case "packages":
        if (!title) throw new ContentUpdateError("Enter a package name.");
        record = {
          slug, published, title, place: value("place"), region: value("region"), style: value("style"),
          days: Number(value("days")), price: Number(value("price")), nextDeparture: value("nextDeparture") || null,
          image: value("image"), imageAlt: value("imageAlt"), summary: value("summary"), featured: value("featured") === "yes",
          itinerary: rows(["day", "stop", "description"], 120).map(({ day, stop, description }) => ({ days: day, title: stop, description })),
          accommodation: value("accommodation"), inclusions: lines("inclusions"), exclusions: lines("exclusions"), terms: value("terms"),
          gallery: rows(["galleryImage", "galleryAlt"], 12).filter(({ galleryImage, galleryAlt }) => galleryImage || galleryAlt)
            .map(({ galleryImage, galleryAlt }) => ({ image: galleryImage, alt: galleryAlt })),
        };
        break;
      case "rentalOffers":
        if (!rateOnRequest && !Number.isFinite(dailyMinor)) throw new ContentUpdateError("Enter a daily price with up to two decimal places.");
        record = {
          slug, published, vehicle: title, provider: value("provider"), seats: Number(value("seats")),
          pickup: value("pickup"), dropoff: value("dropoff"), currency: value("currency"),
          rateOnRequest, dailyMinor, terms: value("terms"),
        };
        break;
      case "campaigns":
        record = {
          slug, published, kind: value("kind"), heading: title, body: value("body"),
          label: value("label") || null, href: value("href") || null,
        };
        if (Boolean(record.label) !== Boolean(record.href)) throw new ContentUpdateError("Enter both the button text and destination, or leave both blank.");
        break;
      case "policies":
        if (!Object.hasOwn(policies, slug)) throw new ContentUpdateError("Choose a policy page.");
        record = { slug, body: value("body") };
        break;
    }

    saveSiteContent({ [group]: [record] }, (db) => {
      if (!hasSiteAccess(db, staff.id)) return false;
      if (group !== "policies") {
        const found = Boolean(db.prepare(`SELECT 1 FROM ${tables[group]} WHERE slug = ?`).get(slug));
        if (found !== Boolean(existing)) throw new ContentUpdateError("This entry changed. Reopen the list and try again.");
      }
      return true;
    });
  } catch (error) {
    if (error instanceof ContentUpdateError) {
      const invalid = /^Invalid (\w+)\.$/.exec(error.message)?.[1];
      return { error: invalid ? `Check the ${fieldNames[invalid] ?? invalid} field.` : error.message.replace("in minor currency units", "for the rental") };
    }
    console.error("Site content update failed", error);
    return { error: "Changes could not be saved. Try again." };
  }

  revalidatePath("/", "layout");
  const url = new URL(contentUrl(group), "https://roamly.invalid");
  url.searchParams.set("saved", slug);
  redirect(url.pathname + url.search);
}

export type SitePhoto = { path: string; label: string };
export type PhotoState = { photo?: SitePhoto; error?: string; uploaded?: SitePhoto[] };

export async function uploadSitePhoto(previous: PhotoState, form: FormData): Promise<PhotoState> {
  const uploaded = Array.isArray(previous?.uploaded) ? previous.uploaded.slice(-12) : [];
  const staff = await requireStaff();
  if (!staff.canManageSite) return { uploaded, error: "Your account does not have access to upload photos." };

  const file = form.get("photo");
  if (!(file instanceof File) || !file.size || file.size > 4 * 1024 * 1024) {
    return { uploaded, error: "Choose a JPEG, PNG or WebP photo up to 4 MB." };
  }

  let contents: Buffer;
  try {
    const image = sharp(await file.arrayBuffer(), { limitInputPixels: 30_000_000 });
    const info = await image.metadata();
    if (!info.format || !["jpeg", "png", "webp"].includes(info.format) || (info.pages ?? 1) > 1) {
      return { uploaded, error: "Choose a still JPEG, PNG or WebP photo." };
    }
    contents = await image.autoOrient().resize(1600, 1200, { fit: "inside", withoutEnlargement: true }).webp({ quality: 84 }).toBuffer();
  } catch {
    return { uploaded, error: "The photo could not be opened. Choose another image." };
  }

  const id = createHash("sha256").update(contents).digest("hex");
  const label = file.name.slice(0, 120);
  const saved = writeTransaction((db) => {
    if (!hasSiteAccess(db, staff.id)) return false;
    db.prepare("INSERT OR IGNORE INTO site_photos (id, name, contents, uploaded_at) VALUES (?, ?, ?, ?)")
      .run(id, label, contents, new Date().toISOString());
    return true;
  });
  if (!saved) return { uploaded, error: "Your account does not have access to upload photos." };
  revalidatePath("/staff/site-content");
  const photo = { path: `/site-photos/${id}`, label };
  return { photo, uploaded: [...uploaded.filter((item) => item?.path !== photo.path), photo] };
}
