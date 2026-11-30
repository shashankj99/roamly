"use client";

import { useActionState, useEffect, useRef } from "react";

export type SubmissionState = {
  values?: Record<string, string>;
  errors?: Record<string, string>;
  error?: string;
  receipt?: string;
};

type Field = {
  name: string;
  label: string;
  kind?: "file" | "email" | "textarea" | "datetime-local" | "date" | "checkbox";
  accept?: string;
  required?: boolean;
  limit?: number;
  min?: string;
  max?: string;
  initial?: string;
  autoComplete?: string;
  inputMode?: "numeric" | "decimal";
  options?: { value: string; label: string }[];
};

export function SubmissionForm({ action, fields, hidden, label, id, danger = false }: {
  action: (state: SubmissionState, form: FormData) => Promise<SubmissionState>;
  fields: Field[];
  hidden?: Record<string, string>;
  label: string;
  id: string;
  danger?: boolean;
}) {
  const [state, submit, pending] = useActionState(action, {});
  const feedback = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    feedback.current?.focus();
  }, [state]);

  if (state.receipt) return <p ref={feedback} role="status" tabIndex={-1} className="form-receipt">{state.receipt}</p>;

  return (
    <form action={submit} className="submission-form" aria-busy={pending}>
      {Object.entries(hidden ?? {}).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
      {state.error && <p className="enquiry-error" role="alert" tabIndex={-1} ref={feedback}>{state.error}</p>}
      <div className="enquiry-fields" key={JSON.stringify(state.values ?? {})}>
        {fields.map((field) => <SubmissionField key={field.name} field={field} id={`${id}-${field.name}`} state={state} />)}
      </div>
      <button className={`button ${danger ? "button-danger" : "button-primary"}`} type="submit" disabled={pending}>{pending ? "Submitting…" : label}</button>
    </form>
  );
}

function SubmissionField({ field, id, state }: { field: Field; id: string; state: SubmissionState }) {
  const error = state.errors?.[field.name];
  const value = state.values?.[field.name] ?? field.initial ?? "";
  const attributes = {
    id,
    name: field.name,
    required: field.required,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? `${id}-error` : undefined,
  } as const;
  const message = error && <p id={`${id}-error`} className="field-error">{error}</p>;
  if (field.kind === "checkbox") {
    return (
      <div className="enquiry-message">
        <label className="consent-field" htmlFor={id}><input {...attributes} type="checkbox" value="yes" defaultChecked={value === "yes"} />{field.label}</label>
        {message}
      </div>
    );
  }

  return (
    <div className={field.kind === "textarea" ? "search-field enquiry-message" : "search-field"}>
      <label htmlFor={id}>{field.label}</label>
      {field.options ? (
        <div className="search-region">
          <select {...attributes} defaultValue={value}>
            {field.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </div>
      ) : field.kind === "textarea" ? (
        <textarea {...attributes} rows={4} maxLength={field.limit} defaultValue={value} />
      ) : field.kind === "file" ? (
        <input {...attributes} type="file" accept={field.accept} />
      ) : (
        <input {...attributes} type={field.kind ?? "text"} min={field.min} max={field.max} maxLength={field.limit} defaultValue={value}
          inputMode={field.inputMode} autoComplete={field.autoComplete ?? (field.name === "name" || field.kind === "email" ? field.name : undefined)} />
      )}
      {message}
    </div>
  );
}
