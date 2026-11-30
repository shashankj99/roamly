import { DirectServicePage } from "@/app/_components/direct-service-page";

export default function Page({ searchParams }: PageProps<"/hotel-services">) {
  return <DirectServicePage service="hotels" searchParams={searchParams} />;
}
