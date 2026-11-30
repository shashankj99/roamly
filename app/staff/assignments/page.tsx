import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getDatabase } from "@/app/_data/database";
import { getCatalogue } from "@/app/_data/package-catalogue";
import { getStaff } from "@/app/_data/staff-session";
import { PreferredDate, StaffAccount, StatusLabel } from "../(workspace)/queue-ui";

export const metadata: Metadata = { title: "Agent assignments" };
type Props = Pick<PageProps<"/staff/assignments">, "searchParams">;
type Assignment = { reference: string; package_slug: string; status: string; departure: string | null; travellers: number };

export default function AssignmentsPage({ searchParams }: Props) {
  return <main id="main-content" className="staff-main">
    <Suspense fallback={<p role="status">Loading assignments…</p>}><Assignments searchParams={searchParams} /></Suspense>
  </main>;
}

async function Assignments({ searchParams }: Props) {
  const staff = await getStaff();
  if (!staff) redirect("/staff/sign-in");
  if (!staff.isAgent) redirect("/staff/enquiries");

  const { page } = await searchParams;
  const requestedPage = typeof page === "string" && /^\d{1,9}$/.test(page) ? Math.max(1, Number(page)) : 1;
  const db = getDatabase();
  const count = Number(db.prepare("SELECT count(*) AS count FROM package_enquiries WHERE assigned_staff_id = ?").get(staff.id)?.count ?? 0);
  const size = 25;
  const last = Math.max(1, Math.ceil(count / size));
  const current = Math.min(requestedPage, last);
  const assignments = db.prepare(`
    SELECT e.reference, e.package_slug, e.status, COALESCE(q.departure, e.preferred_date) AS departure,
      COALESCE(q.traveller_count, e.traveller_count) AS travellers
    FROM package_enquiries AS e LEFT JOIN package_quotes AS q ON q.enquiry_id = e.id AND q.shared_at IS NOT NULL
    WHERE e.assigned_staff_id = ? ORDER BY e.created_at DESC, e.id DESC LIMIT ? OFFSET ?
  `).all(staff.id, size, (current - 1) * size) as Assignment[];
  const titles = new Map(getCatalogue({ includeHidden: true }).map(({ slug, title }) => [slug, title]));
  return <>
    <header className="staff-page-heading"><h1>My package assignments</h1><StaffAccount name={staff.name} /></header>
    <section className="staff-panel" aria-label="Assigned packages">
      <div className="staff-table-heading"><h2>{count} {count === 1 ? "assignment" : "assignments"}</h2></div>
      {assignments.length ? <table className="staff-table">
        <thead><tr><th scope="col">Package</th><th scope="col">Departure</th><th scope="col">Travellers</th><th scope="col">Status</th></tr></thead>
        <tbody>{assignments.map((assignment) => <tr key={assignment.reference}>
          <td>{titles.get(assignment.package_slug) ?? assignment.package_slug}<span className="staff-table-secondary">{assignment.reference}</span></td>
          <td><PreferredDate value={assignment.departure} /></td><td>{assignment.travellers}</td><td><StatusLabel status={assignment.status} /></td>
        </tr>)}</tbody>
      </table> : <p className="staff-empty">Your assigned package enquiries will appear here.</p>}
      {last > 1 && <nav className="staff-pagination" aria-label="Assignment pages">
        {current > 1 && <Link className="button button-outline" href={`/staff/assignments?page=${current - 1}`}>Previous</Link>}
        <span>Page {current} of {last}</span>
        {current < last && <Link className="button button-outline" href={`/staff/assignments?page=${current + 1}`}>Next</Link>}
      </nav>}
    </section>
  </>;
}
