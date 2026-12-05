"use client";

import { useActionState, type ReactNode } from "react";
import { runSabreAction } from "./actions";

export function SabreForm({ children, action, label, id, version, selection }: {
  children?: ReactNode; action: string; label: string; id?: string; version?: number; selection?: number;
}) {
  const [error, submit, pending] = useActionState(runSabreAction, "");
  return <form action={submit} className="sabre-form">
    <input type="hidden" name="action" value={action} />
    {id && <input type="hidden" name="id" value={id} />}
    {version !== undefined && <input type="hidden" name="version" value={version} />}
    {selection !== undefined && <input type="hidden" name="selection" value={selection} />}
    {children}
    {error && <p className="enquiry-error" role="alert">{error}</p>}
    <button type="submit" className="button button-primary" disabled={pending}>{pending ? "Working…" : label}</button>
  </form>;
}
