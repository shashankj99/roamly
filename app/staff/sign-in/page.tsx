import type { Metadata } from "next";
import Link from "next/link";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Agency sign-in" };

export default function StaffSignInPage() {
  return (
    <main id="main-content" className="staff-sign-in">
      <section aria-labelledby="staff-sign-in-title">
        <Link href="/" className="staff-brand" aria-label="Roamly home">roamly<span>.</span></Link>
        <h1 id="staff-sign-in-title">Agency sign-in</h1>
        <SignInForm />
        <p><Link className="text-link" href="/admin/sign-in">Admin sign-in</Link></p>
      </section>
    </main>
  );
}
