import type { Metadata } from "next";
import { DemoSearchPage } from "@/app/_components/demo-search-page";

export const metadata: Metadata = { title: "Package departures" };

export default function PackageDepartures({ searchParams }: PageProps<"/demo/packages">) {
  return <DemoSearchPage service="packages" searchParams={searchParams} />;
}
