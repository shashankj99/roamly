import Link from "next/link";
import { SiteFooter, SiteHeader } from "./_components/site-shell";

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main id="main-content" className="shell content-page">
        <div className="page-intro">
          <h1>Page not found</h1>
          <p>This page may have moved. You can find current routes in the trip catalogue.</p>
        </div>
        <Link className="button button-primary" href="/packages">Browse trips</Link>
      </main>
      <SiteFooter />
    </>
  );
}
