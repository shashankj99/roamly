"use client";

import { useActionState, useState } from "react";
import { contactEnquiry } from "../../actions";

export function ContactForm({ reference, returnSearch }: { reference: string; returnSearch: string }) {
  const [note, setNote] = useState("");
  const [error, action, pending] = useActionState(
    contactEnquiry.bind(null, reference, returnSearch),
    "",
    `/staff/enquiries/${reference}${returnSearch}`,
  );

  return (
    <form action={action} className="staff-contact-form">
      {error && <p className="enquiry-error" role="alert">{error}</p>}
      <label className="search-field">
        <span>Internal note <span className="field-optional">(optional)</span></span>
        <textarea name="note" rows={3} maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} placeholder="For example, emailed to ask about flexible dates" />
      </label>
      <button className="button button-primary" disabled={pending}>
        {pending ? "Saving…" : "Mark contacted"}
      </button>
    </form>
  );
}
