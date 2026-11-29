import { NextResponse, type NextRequest } from "next/server";
import { trips } from "./app/_components/trips";

export function proxy(request: NextRequest) {
  const encodedSlug = request.nextUrl.pathname.split("/")[2];
  let slug: string;
  try {
    slug = decodeURIComponent(encodedSlug);
  } catch {
    return NextResponse.next();
  }

  // Check the catalogue before a loading fallback can commit the HTTP status.
  if (!trips.some((trip) => trip.slug === slug)) {
    return NextResponse.rewrite(new URL("/404", request.url), { status: 404 });
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/packages/:slug", "/packages/:slug/enquire"],
};
