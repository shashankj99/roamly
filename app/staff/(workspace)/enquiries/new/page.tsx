import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { todayInNepal } from "@/app/_components/travel-dates";
import { getCatalogue } from "@/app/_data/package-catalogue";
import { requireStaff } from "@/app/_data/staff-session";
import { StaffAccount } from "../../queue-ui";
import { ManualEnquiryForm } from "./manual-enquiry-form";

export const metadata: Metadata = { title: "New package enquiry" };

export default function NewEnquiryPage() {
  return (
    <main id="main-content" className="staff-main">
      <Suspense fallback={<p role="status">Loading enquiry form…</p>}>
        <NewEnquiry />
      </Suspense>
    </main>
  );
}

async function NewEnquiry() {
  const staff = await requireStaff();

  return (
    <>
      <nav aria-label="Breadcrumb" className="breadcrumb">
        <Link href="/staff/enquiries" prefetch={false}>Package enquiries</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">New enquiry</span>
      </nav>
      <header className="staff-page-heading">
        <h1 id="enquiry-heading">New package enquiry</h1>
        <StaffAccount name={staff.name} />
      </header>
      <section className="staff-panel staff-detail-panel" aria-labelledby="enquiry-heading">
        <ManualEnquiryForm
          submissionId={randomUUID()}
          earliestDate={todayInNepal()}
          packages={getCatalogue().map(({ slug, title }) => ({ slug, title }))}
        />
      </section>
    </>
  );
}
