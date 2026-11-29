"use client";

import { useActionState, useState } from "react";
import { requestToProceed } from "./respond";

export function QuoteResponseForm({ token }: { token: string }) {
  const [email, setEmail] = useState("");
  const [error, action, pending] = useActionState(requestToProceed.bind(null, token), "", `/quotes/${token}`);

  return (
    <form action={action} className="quote-response-form" aria-busy={pending}>
      {error && <p className="enquiry-error" role="alert" id="quote-response-error">{error}</p>}
      <label className="search-field">
        Email used for the enquiry
        <input
          type="email" name="email" value={email} onChange={(event) => setEmail(event.target.value)}
          autoComplete="email" maxLength={254} required
          aria-describedby={error ? "quote-response-error" : undefined}
        />
      </label>
      <button type="submit" className="button button-primary" disabled={pending}>
        {pending ? "Sending response…" : "Request to proceed"}
      </button>
    </form>
  );
}
