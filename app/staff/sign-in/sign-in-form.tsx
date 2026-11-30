"use client";

import { useActionState } from "react";
import { loginStaff } from "./actions";

export function SignInForm({ portal = "agency" }: { portal?: "agency" | "admin" }) {
  const [error, action, pending] = useActionState(loginStaff.bind(null, portal), "", portal === "admin" ? "/admin/sign-in" : "/staff/sign-in");

  return (
    <form action={action} className="staff-sign-in-form">
      {error && <p className="enquiry-error" role="alert">{error}</p>}
      <label className="search-field">
        Email address
        <input type="email" name="email" autoComplete="username" maxLength={254} required />
      </label>
      <label className="search-field">
        Password
        <input type="password" name="password" autoComplete="current-password" maxLength={128} required />
      </label>
      <button className="button button-primary" type="submit" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
