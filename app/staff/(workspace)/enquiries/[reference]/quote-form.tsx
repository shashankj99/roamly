"use client";

import Link from "next/link";
import { useActionState, useState, type ReactNode } from "react";
import { quoteCurrencies, type QuoteFields, type QuoteFormState } from "@/app/_components/quote-terms";
import { recordQuoteShared, saveQuote } from "./quote-actions";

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

export function QuoteSharing({ reference, returnSearch, token, canMarkSent }: {
  reference: string;
  returnSearch: string;
  token: string;
  canMarkSent: boolean;
}) {
  const [message, setMessage] = useState("");
  const [error, action, pending] = useActionState(
    recordQuoteShared.bind(null, reference, returnSearch),
    "",
    `/staff/enquiries/${reference}${returnSearch}`,
  );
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
    <div className="staff-quote-sharing">
      <div className="staff-quote-actions">
        <Link className="button button-outline" href={url} target="_blank" rel="noreferrer" prefetch={false}>Open customer quote</Link>
        <button className="button button-outline" type="button" onClick={copyLink}>Copy quote link</button>
      </div>
      <p className="staff-quote-help" role="status">{message}</p>
      {canMarkSent && (
        <form action={action} className="staff-contact-form">
          {error && <p className="enquiry-error" role="alert">{error}</p>}
          <p className="staff-quote-help">Share the link with the traveller, then record that it was sent.</p>
          <button type="submit" className="button button-primary" disabled={pending}>
            {pending ? "Saving…" : "Mark quotation sent"}
          </button>
        </form>
      )}
    </div>
  );
}
