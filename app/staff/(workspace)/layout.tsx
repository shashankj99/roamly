import Link from "next/link";
import { Suspense } from "react";
import { requireStaff } from "@/app/_data/staff-session";
import { StaffNavigation, StaffNavigationLinks } from "./staff-navigation";

export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="staff-workspace">
      <aside className="staff-sidebar">
        <Link className="staff-brand" href="/staff/dashboard">roamly<span>.</span><small>Staff workspace</small></Link>
        <Suspense fallback={<StaffNavigationLinks />}>
          <WorkspaceNavigation />
        </Suspense>
        <Link className="staff-public-link" href="/">View travel website</Link>
      </aside>
      {children}
    </div>
  );
}

async function WorkspaceNavigation() {
  const staff = await requireStaff();
  return <StaffNavigation siteAccess={staff.canManageSite} bookingManagement={staff.canManageBookings} admin={staff.isAdmin} />;
}
