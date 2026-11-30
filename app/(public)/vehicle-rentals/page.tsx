import type { Metadata } from "next";
import { DirectServicePage } from "@/app/_components/direct-service-page";

export const metadata: Metadata = { title: "Vehicle rentals" };

export default function RentalsPage({ searchParams }: PageProps<"/vehicle-rentals">) {
  return <DirectServicePage service="rentals" searchParams={searchParams} />;
}
