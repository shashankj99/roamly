"use client";

import { useActionState, useEffect, useRef } from "react";
import { submitPackageEnquiry } from "./actions";
import type { EnquiryState } from "@/app/_components/enquiry-fields";
import { EnquiryInputs } from "@/app/_components/enquiry-inputs";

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

  return (
    <form action={action} className="enquiry-form" key={state.revision} aria-busy={pending}>
      <input type="hidden" name="submissionId" value={state.submissionId} />
      {state.message && (
        <div className="enquiry-error" role="alert" ref={feedback} tabIndex={-1}>{state.message}</div>
      )}
      <EnquiryInputs state={state} earliestDate={earliestDate} />
      <button className="button button-primary" type="submit" disabled={pending}>
        {pending ? "Sending enquiry…" : "Send enquiry"}
      </button>
    </form>
  );
}
