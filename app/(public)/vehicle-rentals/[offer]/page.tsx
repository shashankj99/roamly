import { redirect } from "next/navigation";
import { Suspense } from "react";

type Props = Pick<PageProps<"/vehicle-rentals/[offer]">, "searchParams">;

export default function LegacyRentalOffer({ searchParams }: Props) {
  return <Suspense fallback={<p role="status">Opening rental search…</p>}><RentalSearchRedirect searchParams={searchParams} /></Suspense>;
}

async function RentalSearchRedirect({ searchParams }: Props) {
  const previous = await searchParams;
  const query = new URLSearchParams();
  for (const [oldField, field] of [["pickup", "from"], ["dropoff", "to"], ["seats", "adults"], ["start", "start"], ["end", "end"]]) {
    const value = previous[oldField];
    if (typeof value === "string" && value.length <= 100) query.set(field, value);
  }
  return redirect(query.size ? `/vehicle-rentals?${query}` : "/vehicle-rentals");
}
