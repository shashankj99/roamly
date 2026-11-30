import "server-only";

import { connection } from "next/server";
import type { QuoteCurrency } from "@/app/_components/quote-terms";
import { getDatabase } from "./database";

export type RentalOffer = {
  slug: string;
  provider: string;
  vehicle: string;
  seats: number;
  pickup: string;
  dropoff: string;
  currency: QuoteCurrency;
  daily_minor: number;
  terms: string;
};

export async function readPublishedRentalOffers() {
  await connection();
  return getDatabase().prepare(`
    SELECT slug, provider, vehicle, seats, pickup, dropoff, currency, daily_minor, terms
    FROM rental_offers WHERE published = 1 ORDER BY provider COLLATE NOCASE, vehicle COLLATE NOCASE, slug
  `).all() as RentalOffer[];
}

export async function readPublishedRentalOffer(slug: string) {
  await connection();
  return getDatabase().prepare(`
    SELECT slug, provider, vehicle, seats, pickup, dropoff, currency, daily_minor, terms
    FROM rental_offers WHERE slug = ? AND published = 1
  `).get(slug) as RentalOffer | undefined;
}
