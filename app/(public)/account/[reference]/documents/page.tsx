import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BookingDocumentPanel } from "@/app/_components/booking-document-panel";
import { readBookingDocuments } from "@/app/_data/booking-documents";

export default function DocumentsPage({ params }: PageProps<"/account/[reference]/documents">) {
  return <main id="main-content" className="shell content-page">
    <Suspense fallback={<p role="status">Loading booking documents…</p>}><Documents params={params} /></Suspense>
  </main>;
}

async function Documents({ params }: Pick<PageProps<"/account/[reference]/documents">, "params">) {
  const { reference } = await params;
  const record = await readBookingDocuments(reference, "customer");
  if (!record) notFound();
  return <>
    <nav className="breadcrumb" aria-label="Breadcrumb"><Link href="/account">Your trips</Link><span aria-hidden="true">/</span><span aria-current="page">{reference}</span></nav>
    <header className="page-intro"><h1>Booking documents</h1></header>
    <div className="contact-layout"><BookingDocumentPanel reference={reference} scope="customer" record={record} /></div>
  </>;
}
