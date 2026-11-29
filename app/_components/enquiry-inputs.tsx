import type { ReactNode } from "react";
import { enquiryLimits, type EnquiryState } from "./enquiry-fields";

export function EnquiryInputs({
  state, earliestDate, children, nameLabel = "Full name", messageLabel = "Anything else we should know?",
}: {
  state: EnquiryState;
  earliestDate: string;
  children?: ReactNode;
  nameLabel?: string;
  messageLabel?: string;
}) {
  const { fields, errors } = state;
  return (
    <div className="enquiry-fields">
      {children}
      <div className="search-field">
        <label htmlFor="enquiry-name">{nameLabel}</label>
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
        <label htmlFor="enquiry-message">{messageLabel} <span className="field-optional">(optional)</span></label>
        <textarea id="enquiry-message" name="message" rows={4} maxLength={enquiryLimits.message} defaultValue={fields.message}
          aria-invalid={errors?.message ? true : undefined} aria-describedby={errors?.message ? "enquiry-message-error" : undefined} />
        {errors?.message && <p className="field-error" id="enquiry-message-error">{errors.message}</p>}
      </div>
    </div>
  );
}
