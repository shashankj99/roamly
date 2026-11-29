import type { Metadata } from "next";
import Link from "next/link";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Staff sign-in" };

export default function StaffSignInPage() {
  return (
    <main id="main-content" className="staff-sign-in">
      <section aria-labelledby="staff-sign-in-title">
        <Link href="/" className="staff-brand" aria-label="Roamly home">roamly<span>.</span></Link>
        <h1 id="staff-sign-in-title">Staff sign-in</h1>
        <SignInForm />
      </section>
    </main>
  );
}
