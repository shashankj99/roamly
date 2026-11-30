import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BookingDocumentPanel } from "@/app/_components/booking-document-panel";
import { readBookingDocuments } from "@/app/_data/booking-documents";
import { requireStaff } from "@/app/_data/staff-session";
import { StaffAccount } from "../../queue-ui";

export default function StaffDocumentsPage({ params }: PageProps<"/staff/documents/[reference]">) {
  return <main id="main-content" className="staff-main">
    <Suspense fallback={<p role="status">Loading booking documents…</p>}><Documents params={params} /></Suspense>
  </main>;
}

async function Documents({ params }: Pick<PageProps<"/staff/documents/[reference]">, "params">) {
  const staff = await requireStaff();
  const { reference } = await params;
  const record = await readBookingDocuments(reference, "staff");
  if (!record) notFound();
  return <>
    <nav className="breadcrumb" aria-label="Breadcrumb"><Link href="/staff/bookings">Bookings</Link><span aria-hidden="true">/</span><span aria-current="page">{reference}</span></nav>
    <header className="staff-page-heading"><h1>Booking documents</h1><StaffAccount name={staff.name} /></header>
    <div className="staff-detail-grid"><BookingDocumentPanel reference={reference} scope="staff" record={record} /></div>
  </>;
}
