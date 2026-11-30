import type { Metadata } from "next";
import Link from "next/link";
import { SignInForm } from "@/app/staff/sign-in/sign-in-form";

export const metadata: Metadata = { title: "Admin sign-in" };

export default function AdminSignInPage() {
  return <main id="main-content" className="staff-sign-in">
    <section aria-labelledby="admin-sign-in-title">
      <Link href="/" className="staff-brand" aria-label="Roamly home">roamly<span>.</span></Link>
      <h1 id="admin-sign-in-title">Admin sign-in</h1>
      <SignInForm portal="admin" />
      <p><Link className="text-link" href="/staff/sign-in">Agency sign-in</Link></p>
    </section>
  </main>;
}
