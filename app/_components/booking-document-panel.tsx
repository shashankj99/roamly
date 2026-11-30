import { changeDocument } from "@/app/_data/document-actions";
import { readBookingDocuments } from "@/app/_data/booking-documents";
import { SubmissionForm } from "./submission-form";

export function BookingDocumentPanel({ reference, scope, record }: {
  reference: string; scope: "staff" | "customer"; record: NonNullable<Awaited<ReturnType<typeof readBookingDocuments>>>;
}) {
  const staff = scope === "staff";
  const kind = staff ? "invoice" : "traveller-document";
  const prefix = staff ? `/staff/documents/${reference}` : `/account/${reference}`;
  const panelClass = staff ? "staff-panel staff-detail-panel" : "resource-card";
  const upload = staff || (record.confirmed && record.requested);
  return <>
    <section className={panelClass}>
      <h2>Available files</h2>
      {record.files.length ? <ul className={staff ? "staff-timeline" : "booking-document-list"}>{record.files.map((file) => (
        <li key={file.kind}>
          <a className="text-link" href={`${prefix}/${file.kind}`}>{file.kind === "invoice" ? "Download agency invoice" : "Download traveller document"}</a>
          {(staff || file.kind === "traveller-document") && <details>
            <summary>Remove file</summary>
            <SubmissionForm id={`remove-${file.kind}`} fields={[]} label="Remove file" danger
              action={changeDocument.bind(null, reference, scope, "remove", file.kind)} />
          </details>}
        </li>
      ))}</ul> : <p>No documents available.</p>}
    </section>
    {upload && <section className={panelClass}>
      <h2>{staff ? "Publish an agency-issued invoice" : "Send your requested document"}</h2>
      <p>Upload one PDF up to 768 KB. Uploading again replaces the current file.</p>
      <SubmissionForm id={`upload-${kind}`} label={staff ? "Publish invoice" : "Upload document"}
        action={changeDocument.bind(null, reference, scope, "upload", kind)}
        fields={[{ name: "file", label: "PDF file", kind: "file", accept: "application/pdf,.pdf", required: true }]} />
    </section>}
    {staff && (record.confirmed || record.requested) && <section className={panelClass}>
      <h2>Request a traveller document</h2>
      <p>{record.requested ? "The request is open in the traveller’s account. Contact the traveller to tell them which document is needed." : "Open a document upload for this booking in the traveller’s account."}</p>
      <SubmissionForm id="document-request" fields={[]} label={record.requested ? "Close upload request" : "Open upload request"}
        action={changeDocument.bind(null, reference, scope, record.requested ? "close-request" : "request", kind)} />
    </section>}
  </>;
}
