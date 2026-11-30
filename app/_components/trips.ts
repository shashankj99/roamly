import type { StaticImageData } from "next/image";
import baliPhoto from "@/public/travel/bali.webp";
import khumbuPhoto from "@/public/travel/khumbu.webp";
import pokharaPhoto from "@/public/travel/pokhara.webp";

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

export const trips: Trip[] = [
  {
    slug: "everest-base-camp",
    title: "Everest Base Camp Trek",
    place: "Khumbu, Nepal",
    region: "nepal",
    style: "Trekking",
    days: 14,
    price: 1490,
    image: khumbuPhoto,
    imageAlt: "Ama Dablam and neighbouring Himalayan peaks above a lake in the Khumbu",
    summary: "Follow the Dudh Koshi into the high Himalayas, with time to acclimatize in Sherpa villages before the walk to Everest Base Camp.",
    itinerary: [
      { days: "Days 1–3", title: "Kathmandu to Namche Bazaar", description: "Meet in Kathmandu, travel to Lukla, then follow the river through Phakding and up to Namche Bazaar." },
      { days: "Days 4–8", title: "Acclimatize and trek to Dingboche", description: "Spend a day in Namche, visit Tengboche, and build in time to adjust to the altitude before heading higher." },
      { days: "Days 9–11", title: "Everest Base Camp and Kala Patthar", description: "Continue to Gorak Shep for the walk to Base Camp. Conditions permitting, visit the Kala Patthar viewpoint before descending." },
      { days: "Days 12–14", title: "Return to Kathmandu", description: "Follow the trail back to Lukla and return to Kathmandu." },
    ],
    accommodation: "Hotels in Kathmandu and simple teahouses on the trail.",
    inclusions: ["Trekking guide", "Trek accommodation", "Required trekking permits"],
    exclusions: ["International flights", "Travel insurance", "Personal expenses"],
  },
  {
    slug: "pokhara-lakeside",
    title: "Pokhara Lakeside Escape",
    place: "Pokhara, Nepal",
    region: "nepal",
    style: "Short break",
    days: 4,
    price: 290,
    image: pokharaPhoto,
    imageAlt: "Brightly painted wooden boats along the shore of Phewa Lake",
    summary: "Spend a few unhurried days around Phewa Lake, with a hilltop sunrise and time to explore the lakeside neighbourhood on foot.",
    itinerary: [
      { days: "Day 1", title: "Arrive in Pokhara", description: "Check in near the lake and spend the afternoon walking the waterfront." },
      { days: "Day 2", title: "Phewa Lake and the Peace Pagoda", description: "Cross the lake by boat, then visit the hillside pagoda for a view of the valley." },
      { days: "Days 3–4", title: "Sarangkot and Lakeside", description: "Head to Sarangkot at sunrise. Spend the rest of the trip exploring the town before departure." },
    ],
    accommodation: "A lakeside hotel in Pokhara with breakfast.",
    inclusions: ["Three nights of accommodation", "Breakfast", "Phewa Lake boat ride"],
    exclusions: ["Transport to Pokhara", "Other meals", "Optional activities"],
  },
  {
    slug: "bali-temples-and-rice-terraces",
    title: "Bali, Temples & Terraces",
    place: "Bali, Indonesia",
    region: "international",
    style: "Culture",
    days: 7,
    price: 790,
    image: baliPhoto,
    imageAlt: "Green Tegallalang rice terraces bordered by palms in Bali",
    summary: "Explore Bali from the rice terraces around Ubud to its coastal temples, with a few free afternoons to set your own pace.",
    itinerary: [
      { days: "Days 1–2", title: "Arrive in Bali and settle into Ubud", description: "Transfer to Ubud and explore its markets, cafés, and walking paths." },
      { days: "Days 3–4", title: "Rice terraces and water temples", description: "Visit Tegallalang and spend time at a water temple with a local guide." },
      { days: "Days 5–7", title: "Head to the coast", description: "Visit a coastal temple, spend a free day by the sea, and transfer to the airport." },
    ],
    accommodation: "Small hotels in Ubud and on Bali's south coast.",
    inclusions: ["Six nights of accommodation", "Breakfast", "Airport transfers"],
    exclusions: ["International flights", "Visa fees where applicable", "Travel insurance"],
  },
];

export function tripPrice(price: number) {
  return new Intl.NumberFormat("en", {
    style: "currency",
    currency: "USD",
    currencyDisplay: "code",
    maximumFractionDigits: 0,
  }).format(price);
}
