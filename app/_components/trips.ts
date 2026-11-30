import type { StaticImageData } from "next/image";

export const regions = [
  { value: "nepal", label: "Nepal" },
  { value: "international", label: "International" },
] as const;

type Region = (typeof regions)[number]["value"];

export type Trip = {
  slug: string;
  title: string;
  place: string;
  region: Region;
  style: string;
  days: number;
  price: number;
  image: StaticImageData | string;
  imageAlt: string;
  gallery?: { image: string; alt: string }[];
  nextDeparture?: string;
  terms?: string;
  summary: string;
  itinerary: { days: string; title: string; description: string }[];
  accommodation: string;
  inclusions: string[];
  exclusions: string[];
};

export function tripPrice(price: number) {
  return new Intl.NumberFormat("en", {
    style: "currency",
    currency: "USD",
    currencyDisplay: "code",
    maximumFractionDigits: 0,
  }).format(price);
}
