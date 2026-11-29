import Link from "next/link";

export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="staff-workspace">
      <aside className="staff-sidebar">
        <Link className="staff-brand" href="/staff/enquiries">roamly<span>.</span><small>Staff workspace</small></Link>
        <nav aria-label="Staff navigation">
          <Link className="staff-nav-current" href="/staff/enquiries" aria-current="location" prefetch={false}>Enquiries</Link>
        </nav>
        <Link className="staff-public-link" href="/">View travel website</Link>
      </aside>
      {children}
    </div>
  );
}
