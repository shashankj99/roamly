"use client";

import { useActionState, useEffect, useRef } from "react";
import { submitPackageEnquiry } from "./actions";
import { enquiryLimits, type EnquiryState } from "./enquiry-fields";

export function EnquiryForm({
  slug,
  submissionId,
  earliestDate,
  initialMessage,
}: {
  slug: string;
  submissionId: string;
  earliestDate: string;
  initialMessage?: string;
}) {
  const initial: EnquiryState = {
    submissionId,
    fields: { name: "", email: "", preferredDate: "", travellers: "1", message: "" },
    message: initialMessage,
  };
  const [state, action, pending] = useActionState(
    submitPackageEnquiry.bind(null, slug),
    initial,
    `/packages/${slug}/enquire`,
  );
  const feedback = useRef<HTMLDivElement>(null);

  useEffect(() => {
    feedback.current?.focus();
  }, [state]);

  const { fields, errors } = state;

  return (
    <form action={action} className="enquiry-form" key={state.revision} aria-busy={pending}>
      <input type="hidden" name="submissionId" value={state.submissionId} />
      {state.message && (
        <div className="enquiry-error" role="alert" ref={feedback} tabIndex={-1}>{state.message}</div>
      )}
      <div className="enquiry-fields">
        <div className="search-field">
          <label htmlFor="enquiry-name">Full name</label>
          <input id="enquiry-name" name="name" autoComplete="name" required maxLength={enquiryLimits.name} defaultValue={fields.name}
            aria-invalid={errors?.name ? true : undefined} aria-describedby={errors?.name ? "enquiry-name-error" : undefined} />
          {errors?.name && <p className="field-error" id="enquiry-name-error">{errors.name}</p>}
        </div>
        <div className="search-field">
          <label htmlFor="enquiry-email">Email address</label>
          <input id="enquiry-email" name="email" type="email" autoComplete="email" required maxLength={enquiryLimits.email} defaultValue={fields.email}
            aria-invalid={errors?.email ? true : undefined} aria-describedby={errors?.email ? "enquiry-email-error" : undefined} />
          {errors?.email && <p className="field-error" id="enquiry-email-error">{errors.email}</p>}
        </div>
        <div className="search-field">
          <label htmlFor="enquiry-date">Preferred departure <span className="field-optional">(optional)</span></label>
          <input id="enquiry-date" name="preferredDate" type="date" min={earliestDate} defaultValue={fields.preferredDate}
            aria-invalid={errors?.preferredDate ? true : undefined} aria-describedby={errors?.preferredDate ? "enquiry-date-error" : undefined} />
          {errors?.preferredDate && <p className="field-error" id="enquiry-date-error">{errors.preferredDate}</p>}
        </div>
        <div className="search-field">
          <label htmlFor="enquiry-travellers">Number of travellers</label>
          <input id="enquiry-travellers" name="travellers" type="number" min={1} max={enquiryLimits.travellers} step={1} required defaultValue={fields.travellers}
            aria-invalid={errors?.travellers ? true : undefined} aria-describedby={errors?.travellers ? "enquiry-travellers-error" : undefined} />
          {errors?.travellers && <p className="field-error" id="enquiry-travellers-error">{errors.travellers}</p>}
        </div>
        <div className="search-field enquiry-message">
          <label htmlFor="enquiry-message">Anything else we should know? <span className="field-optional">(optional)</span></label>
          <textarea id="enquiry-message" name="message" rows={4} maxLength={enquiryLimits.message} defaultValue={fields.message}
            aria-invalid={errors?.message ? true : undefined} aria-describedby={errors?.message ? "enquiry-message-error" : undefined} />
          {errors?.message && <p className="field-error" id="enquiry-message-error">{errors.message}</p>}
        </div>
      </div>
      <button className="button button-primary" type="submit" disabled={pending}>
        {pending ? "Sending enquiry…" : "Send enquiry"}
      </button>
    </form>
  );
}
