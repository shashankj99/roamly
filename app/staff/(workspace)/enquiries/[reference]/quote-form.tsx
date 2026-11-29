"use client";

import Link from "next/link";
import { useActionState, useState, type ReactNode } from "react";
import { quoteCurrencies, type QuoteFields, type QuoteFormState } from "@/app/_components/quote-terms";
import { recordQuoteShared, saveQuote } from "./quote-actions";
import { confirmBooking } from "./booking-actions";

function Field({ name, label, error, children }: { name: keyof QuoteFields; label: string; error?: string; children: ReactNode }) {
  return (
    <div className="search-field">
      <label htmlFor={`quote-${name}`}>{label}</label>
      {children}
      {error && <p className="field-error" id={`quote-${name}-error`}>{error}</p>}
    </div>
  );
}

export function QuoteForm({ reference, returnSearch, today, revision, initial }: {
  reference: string;
  returnSearch: string;
  today: string;
  revision: number;
  initial: QuoteFields;
}) {
  const [state, action, pending] = useActionState(
    saveQuote.bind(null, reference, returnSearch, revision),
    {} as QuoteFormState,
    `/staff/enquiries/${reference}${returnSearch}`,
  );
  const fields = state.fields ?? initial;

  function control(name: keyof QuoteFields) {
    return {
      id: `quote-${name}`,
      name,
      required: true,
      defaultValue: fields[name],
      "aria-invalid": state.errors?.[name] ? true : undefined,
      "aria-describedby": state.errors?.[name] ? `quote-${name}-error` : undefined,
    };
  }

  return (
    <form action={action} className="staff-quote-form" key={state.attempt} aria-busy={pending}>
      {state.message && <p className="enquiry-error" role="alert">{state.message}</p>}
      <div className="staff-quote-fields">
        <Field name="departure" label="Departure date" error={state.errors?.departure}>
          <input {...control("departure")} type="date" min={today} />
        </Field>
        <Field name="returnDate" label="Return date" error={state.errors?.returnDate}>
          <input {...control("returnDate")} type="date" min={today} />
        </Field>
        <Field name="validUntil" label="Quote valid through" error={state.errors?.validUntil}>
          <input {...control("validUntil")} type="date" min={today} />
        </Field>
        <Field name="travellers" label="Travellers" error={state.errors?.travellers}>
          <input {...control("travellers")} type="number" min={1} max={99} step={1} />
        </Field>
        <Field name="currency" label="Currency" error={state.errors?.currency}>
          <div className="search-region"><select {...control("currency")}>
            {quoteCurrencies.map((currency) => <option key={currency} value={currency}>{currency}</option>)}
          </select></div>
        </Field>
        <Field name="total" label="Total for the group" error={state.errors?.total}>
          <input {...control("total")} inputMode="decimal" placeholder="0.00" maxLength={12} />
        </Field>
      </div>
      <Field name="inclusions" label="What’s included" error={state.errors?.inclusions}>
        <textarea {...control("inclusions")} rows={4} maxLength={2000} />
      </Field>
      <Field name="terms" label="Quote terms and exclusions" error={state.errors?.terms}>
        <textarea {...control("terms")} rows={4} maxLength={2000} />
      </Field>
      <p className="staff-quote-help">Inclusions and terms appear on the traveller’s quote. Finalizing locks the quote and creates a link you can share.</p>
      <div className="staff-quote-actions">
        <button className="button button-outline" name="intent" value="draft" disabled={pending}>Save draft</button>
        <button className="button button-primary" name="intent" value="finalize" disabled={pending}>Finalize quote</button>
      </div>
    </form>
  );
}

export function QuoteSharing({ reference, returnSearch, token, canMarkSent, canConfirm }: {
  reference: string;
  returnSearch: string;
  token: string;
  canMarkSent: boolean;
  canConfirm: boolean;
}) {
  const [message, setMessage] = useState("");
  const permalink = `/staff/enquiries/${reference}${returnSearch}`;
  const [shareError, shareAction, sharing] = useActionState(
    recordQuoteShared.bind(null, reference, returnSearch),
    "",
    permalink,
  );
  const [bookingError, bookingAction, confirming] = useActionState(confirmBooking.bind(null, reference, returnSearch), "", permalink);
  const action = canConfirm ? bookingAction : canMarkSent ? shareAction : undefined;
  const error = canConfirm ? bookingError : shareError;
  const pending = canConfirm ? confirming : sharing;
  const url = `/quotes/${token}`;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(new URL(url, window.location.origin).toString());
      setMessage("Quote link copied.");
    } catch {
      setMessage("Open the quote and copy its address to share it.");
    }
  }

  return (
    <form action={action} className="staff-quote-sharing" aria-busy={pending}>
      {error && <p className="enquiry-error" role="alert">{error}</p>}
      {canConfirm && (
        <label className="staff-booking-check">
          <input type="checkbox" name="availability" value="verified" required />
          <span>I’ve verified availability for the quoted dates and group size.</span>
        </label>
      )}
      {canMarkSent && <p className="staff-quote-help">Share the link with the traveller before marking it sent.</p>}
      <div className="staff-quote-actions">
        <Link className="button button-outline" href={url} target="_blank" rel="noreferrer" prefetch={false} aria-label="Open customer quote">
          <span className="staff-action-full">Open customer quote</span><span className="staff-action-compact">Open quote</span>
        </Link>
        <button className="button button-outline" type="button" onClick={copyLink} aria-label="Copy quote link">
          <span className="staff-action-full">Copy quote link</span><span className="staff-action-compact">Copy link</span>
        </button>
        {action && (
          <button type="submit" className="button button-primary" disabled={pending} aria-label={canConfirm ? "Confirm booking" : "Mark quotation sent"}>
            {pending ? (canConfirm ? "Confirming…" : "Saving…") : (
              <>
                <span className="staff-action-full">{canConfirm ? "Confirm booking" : "Mark quotation sent"}</span>
                <span className="staff-action-compact">{canConfirm ? "Confirm" : "Mark sent"}</span>
              </>
            )}
          </button>
        )}
      </div>
      <p className="staff-quote-help staff-copy-feedback" role="status">{message}</p>
    </form>
  );
}
