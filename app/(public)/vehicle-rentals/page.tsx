import type { Metadata } from "next";
import { DemoSearchPage } from "@/app/_components/demo-search-page";

export const metadata: Metadata = { title: "Vehicle rentals" };

export default function VehicleRentals({ searchParams }: PageProps<"/vehicle-rentals">) {
  return <DemoSearchPage service="rentals" searchParams={searchParams} />;
}
