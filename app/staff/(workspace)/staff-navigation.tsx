"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const enquiriesPath = "/staff/enquiries";
const newEnquiryPath = "/staff/enquiries/new";
const bookingsPath = "/staff/bookings";

type Permissions = { siteAccess?: boolean; bookingManagement?: boolean; admin?: boolean };
export function StaffNavigationLinks({ pathname, siteAccess, bookingManagement, admin }: Permissions & { pathname?: string }) {
  const inEnquiries = pathname === enquiriesPath || pathname?.startsWith(`${enquiriesPath}/`);

  return (
    <nav className="staff-nav" aria-label="Staff navigation">
      <Link href={admin ? "/admin" : "/staff/dashboard"} aria-current={(pathname === "/staff/dashboard" || pathname === "/admin") ? "page" : undefined} prefetch={false}>Dashboard</Link>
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
      {bookingManagement && <Link href="/staff/customers" aria-current={pathname === "/staff/customers" ? "page" : undefined} prefetch={false}>Customers</Link>}
      {siteAccess && <Link href="/staff/inventory" aria-current={pathname === "/staff/inventory" ? "page" : undefined} prefetch={false}>Bookable inventory</Link>}
      {siteAccess && <Link href="/staff/site-content" aria-current={pathname === "/staff/site-content" ? "page" : undefined} prefetch={false}>Site content</Link>}
      {admin && <Link href="/staff/sabre" aria-current={pathname === "/staff/sabre" ? "page" : undefined} prefetch={false}>Sabre sandbox</Link>}
    </nav>
  );
}

export function StaffNavigation(permissions: Permissions) {
  return <StaffNavigationLinks pathname={usePathname()} {...permissions} />;
}
