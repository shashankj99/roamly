"use client";

import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";

export function StaffNavigationLinks({ section }: { section?: string | null }) {
  return (
    <nav className="staff-nav" aria-label="Staff navigation">
      <Link href="/staff/enquiries" aria-current={section === "enquiries" ? "location" : undefined} prefetch={false}>Enquiries</Link>
      <Link href="/staff/bookings" aria-current={section === "bookings" ? "page" : undefined} prefetch={false}>Bookings</Link>
    </nav>
  );
}

export function StaffNavigation() {
  return <StaffNavigationLinks section={useSelectedLayoutSegment()} />;
}
