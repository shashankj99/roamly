"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { requestCode, signInCustomer } from "./actions";

export function CustomerSignInForm({ available, next }: { available: boolean; next: string }) {
  const [email, setEmail] = useState("");
  const [editing, setEditing] = useState(false);
  const [request, sendCode, sending] = useActionState(requestCode, {});
  const [verification, verifyCode, verifying] = useActionState(signInCustomer, {});
  const codeInput = useRef<HTMLInputElement>(null);
  const [lastSent, setLastSent] = useState("");
  const sentTo = request.receipt && request.values?.email === email.trim().toLowerCase() ? request.values.email : lastSent;
  const enterCode = Boolean(sentTo) && !editing;

  useEffect(() => {
    if (enterCode) codeInput.current?.focus();
  }, [enterCode, request]);

  return enterCode ? <>
    <p className="account-code-note" role="status">Check your email for a code. It was sent to <strong>{sentTo}</strong>.</p>
    <form className="account-sign-in-form" action={verifyCode} aria-busy={verifying}>
      <input type="hidden" name="email" value={sentTo} />
      <input type="hidden" name="next" value={next} />
      <label className="search-field">Eight-digit code
        <input ref={codeInput} name="code" type="text" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{8}" maxLength={8} required />
      </label>
      {request.error && <p className="enquiry-error" role="alert">{request.error}</p>}
      {verification.error && <p className="enquiry-error" role="alert">{verification.error}</p>}
      <button type="submit" className="button button-primary" disabled={verifying}>{verifying ? "Signing in…" : "Sign in"}</button>
    </form>
    <div className="account-code-actions">
      <form action={(data) => { setLastSent(sentTo ?? ""); sendCode(data); }}>
        <input type="hidden" name="email" value={sentTo} />
        <button type="submit" className="button button-outline" disabled={sending}>{sending ? "Sending…" : "Send a new code"}</button>
      </form>
      <button className="button button-outline" type="button" onClick={() => setEditing(true)}>Change email</button>
    </div>
  </> : <form action={(data) => { setLastSent(""); setEditing(false); sendCode(data); }} className="account-sign-in-form" aria-busy={sending}>
    <label className="search-field">Email address
      <input name="email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} />
    </label>
    {request.error && <p className="enquiry-error" role="alert">{request.error}</p>}
    <button type="submit" className="button button-primary" disabled={sending || !available}>{sending ? "Sending…" : "Email me a code"}</button>
  </form>;
}
