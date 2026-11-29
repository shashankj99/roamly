"use client";

import { useActionState, useEffect, useRef } from "react";
import { manualEnquirySources } from "@/app/_components/enquiry-fields";
import { EnquiryInputs } from "@/app/_components/enquiry-inputs";
import { createManualEnquiry, type ManualEnquiryState } from "./actions";

export function ManualEnquiryForm({ submissionId, earliestDate, packages }: {
  submissionId: string;
  earliestDate: string;
  packages: { slug: string; title: string }[];
}) {
  const initial: ManualEnquiryState = {
    submissionId,
    fields: { name: "", email: "", preferredDate: "", travellers: "1", message: "" },
    packageSlug: "",
    source: "",
  };
  const [state, action, pending] = useActionState(createManualEnquiry, initial, "/staff/enquiries/new");
  const feedback = useRef<HTMLDivElement>(null);

  useEffect(() => {
    feedback.current?.focus();
  }, [state]);

  return (
    <form action={action} className="enquiry-form" key={state.revision} aria-busy={pending}>
      <input type="hidden" name="submissionId" value={state.submissionId} />
      {state.message && <div className="enquiry-error" role="alert" ref={feedback} tabIndex={-1}>{state.message}</div>}
      <EnquiryInputs state={state} earliestDate={earliestDate} nameLabel="Traveller full name" messageLabel="Request details">
        <div className="search-field">
          <label htmlFor="enquiry-package">Travel package</label>
          <div className="search-region">
            <select id="enquiry-package" name="packageSlug" required defaultValue={state.packageSlug}
              aria-invalid={state.packageError ? true : undefined} aria-describedby={state.packageError ? "enquiry-package-error" : undefined}>
              <option value="">Choose a package</option>
              {packages.map(({ slug, title }) => <option key={slug} value={slug}>{title}</option>)}
            </select>
          </div>
          {state.packageError && <p className="field-error" id="enquiry-package-error">{state.packageError}</p>}
        </div>
        <div className="search-field">
          <label htmlFor="enquiry-source">Received via</label>
          <div className="search-region">
            <select id="enquiry-source" name="source" required defaultValue={state.source}
              aria-invalid={state.sourceError ? true : undefined} aria-describedby={state.sourceError ? "enquiry-source-error" : undefined}>
              <option value="">Choose a channel</option>
              {Object.entries(manualEnquirySources).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
          {state.sourceError && <p className="field-error" id="enquiry-source-error">{state.sourceError}</p>}
        </div>
      </EnquiryInputs>
      <button type="submit" className="button button-primary" disabled={pending}>
        {pending ? "Saving enquiry…" : "Save enquiry"}
      </button>
    </form>
  );
}
