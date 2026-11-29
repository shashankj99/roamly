import Link from "next/link";

export default function EnquiryNotFound() {
  return (
    <main id="main-content" className="staff-main">
      <div className="staff-page-heading"><h1>Enquiry not found</h1></div>
      <Link href="/staff/enquiries" className="text-link" prefetch={false}>Back to enquiries</Link>
    </main>
  );
}
