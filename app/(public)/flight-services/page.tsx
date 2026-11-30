import { DirectServicePage } from "@/app/_components/direct-service-page";

export default function Page({ searchParams }: PageProps<"/flight-services">) {
  return <DirectServicePage service="flights" searchParams={searchParams} />;
}
