"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const enquiriesPath = "/staff/enquiries";
const newEnquiryPath = "/staff/enquiries/new";
const bookingsPath = "/staff/bookings";

export function StaffNavigationLinks({ pathname }: { pathname?: string }) {
  const inEnquiries = pathname === enquiriesPath || pathname?.startsWith(`${enquiriesPath}/`);

  return (
    <nav className="staff-nav" aria-label="Staff navigation">
      <Link href="/staff/dashboard" aria-current={pathname === "/staff/dashboard" ? "page" : undefined} prefetch={false}>Dashboard</Link>
      <details className="staff-nav-group">
        <summary data-active={inEnquiries || undefined}>Enquiries</summary>
        <ul className="staff-nav-submenu">
          <li>
            <Link href={enquiriesPath} aria-current={pathname === enquiriesPath ? "page" : undefined} prefetch={false}>View Enquiries</Link>
          </li>
          <li>
            <Link href={newEnquiryPath} aria-current={pathname === newEnquiryPath ? "page" : undefined} prefetch={false}>Create New Enquiry</Link>
          </li>
        </ul>
      </details>
      <Link href="/staff/requests" aria-current={pathname === "/staff/requests" ? "page" : pathname?.startsWith("/staff/requests/") ? "location" : undefined} prefetch={false}>Requests</Link>
      <Link href={bookingsPath} aria-current={pathname === bookingsPath ? "page" : undefined} prefetch={false}>Bookings</Link>
    </nav>
  );
}

export function StaffNavigation() {
  return <StaffNavigationLinks pathname={usePathname()} />;
}
