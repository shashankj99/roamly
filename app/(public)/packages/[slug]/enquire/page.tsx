import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { trips } from "@/app/_components/trips";
import { getCatalogueTrip } from "@/app/_data/package-catalogue";
import { hasWebsitePackageEnquiry } from "@/app/_data/package-enquiries";
import { todayInNepal } from "@/app/_components/travel-dates";
import { EnquiryForm } from "./enquiry-form";

export const metadata: Metadata = { title: "Package enquiry" };

export function generateStaticParams() {
  return trips.map(({ slug }) => ({ slug }));
}

async function EnquiryContent({ slug, searchParams }: { slug: string; searchParams: PageProps<"/packages/[slug]/enquire">["searchParams"] }) {
  await connection();
  const { ref } = await searchParams;
  if (typeof ref === "string" && /^ENQ-[A-F0-9]{16}$/.test(ref) && hasWebsitePackageEnquiry(slug, ref)) {
    return (
      <section className="enquiry-receipt" aria-labelledby="enquiry-receipt-heading">
        <h2 id="enquiry-receipt-heading" tabIndex={-1}>Enquiry received</h2>
        <p className="enquiry-reference"><span>Enquiry reference</span><strong>{ref}</strong></p>
        <p>The travel team reviews your preferred dates and group size before following up by email about availability and pricing.</p>
      </section>
    );
  }

  return (
    <EnquiryForm
      slug={slug}
      submissionId={randomUUID()}
      earliestDate={todayInNepal()}
      initialMessage={ref ? "This enquiry reference couldn’t be found." : undefined}
    />
  );
}

export default function EnquiryPage(props: PageProps<"/packages/[slug]/enquire">) {
  return (
    <main id="main-content" className="shell content-page enquiry-page">
      <Suspense fallback={<p role="status">Loading package enquiry…</p>}>
        <PackageEnquiry {...props} />
      </Suspense>
    </main>
  );
}

async function PackageEnquiry({ params, searchParams }: PageProps<"/packages/[slug]/enquire">) {
  await connection();
  const { slug } = await params;
  const trip = getCatalogueTrip(slug);
  if (!trip) notFound();

  return (
    <>
      <nav aria-label="Breadcrumb" className="breadcrumb">
        <Link href={`/packages/${trip.slug}`}>{trip.title}</Link>
        <span aria-hidden="true">/</span><span aria-current="page">Package enquiry</span>
      </nav>
      <div className="page-intro">
        <h1>Enquire about this trip</h1>
        <p>Share your preferred dates and group size. The agency will check availability and pricing before any booking is confirmed.</p>
      </div>
      <div className="enquiry-layout">
        <aside className="enquiry-trip" aria-labelledby="enquiry-trip-heading">
          <div className="enquiry-photo">
            <Image src={trip.image} alt="" width={typeof trip.image === "string" ? 900 : undefined} height={typeof trip.image === "string" ? 600 : undefined} loading="eager" sizes="(max-width: 700px) 96px, 340px" />
          </div>
          <div className="enquiry-trip-copy">
            <h2 id="enquiry-trip-heading">{trip.title}</h2>
            <p className="trip-meta">{trip.place}<span aria-hidden="true">·</span>{trip.days} days</p>
          </div>
        </aside>
        <Suspense fallback={<p role="status" className="enquiry-form">Loading enquiry form…</p>}>
          <EnquiryContent slug={trip.slug} searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}
