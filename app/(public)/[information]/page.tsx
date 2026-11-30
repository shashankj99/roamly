import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { resources, services } from "@/app/_components/site-content";
import { DemoSearchPage } from "@/app/_components/demo-search-page";
import { demoServices, type DemoService } from "@/app/_components/demo-search";
import { HomepageContent } from "@/app/_components/site-campaigns";
import { getDatabase } from "@/app/_data/database";

type Props = PageProps<"/[information]">;

function getResource(slug: string) {
  return Object.hasOwn(resources, slug) ? resources[slug] : null;
}

export function generateStaticParams() {
  return Object.keys(resources).map((information) => ({ information }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = getResource((await params).information);
  return page ? { title: page.title, description: page.intro } : {};
}

export default function InformationPage(props: Props) {
  return <Suspense fallback={<main id="main-content" className="shell content-page"><p role="status">Loading page…</p></main>}>
    <InformationRoute {...props} />
  </Suspense>;
}

async function InformationRoute({ params, searchParams }: Props) {
  const { information } = await params;
  const service = (Object.keys(demoServices) as DemoService[]).find((key) => demoServices[key].path === `/${information}`);
  if (service) return <DemoSearchPage service={service} searchParams={searchParams} />;
  return <main id="main-content" className="shell content-page"><InformationContent information={information} /></main>;
}

function InformationContent({ information }: { information: string }) {
  const page = getResource(information);
  if (!page) notFound();
  const policy = information === "privacy-policy" || information === "terms-and-conditions" || information === "cancellation-and-refund-policy";
  const service = services.find(({ slug }) => slug === information);
  const contact = service ? `/contact?topic=${service.topic}` : "/contact";

  return (
    <>
      <nav aria-label="Breadcrumb" className="breadcrumb">
        <Link href={service ? "/services" : "/"}>{service ? "Services" : "Home"}</Link>
        <span aria-hidden="true">/</span><span aria-current="page">{page.title}</span>
      </nav>
      <header className="page-intro">
        <h1>{page.title}</h1>
        {!policy && <p>{page.intro}</p>}
      </header>
      {page.category && <ServiceLinks />}
      {information === "testimonials" && <HomepageContent kind="testimonial" empty="Traveller reviews will appear here as they are published." />}
      {policy && <Suspense><PolicyCopy identifier={information} fallback={page} /></Suspense>}
      {!policy && page.sections && (
        <div className="resource-copy">
          {page.sections.map(({ heading, text }) => information === "faqs" ? (
            <details key={heading} className="faq-item"><summary>{heading}</summary><p>{text}</p></details>
          ) : (
            <section key={heading}><h2>{heading}</h2><p>{text}</p></section>
          ))}
        </div>
      )}
      {!page.category && <div className="resource-actions">
        <Link className="button button-primary" href={contact}>{service ? "Ask about this service" : "Contact the travel team"}</Link>
        {information === "travel-guides" && <Link className="button button-outline" href="/packages">Browse trips</Link>}
      </div>}
    </>
  );
}

async function PolicyCopy({ identifier, fallback }: { identifier: string; fallback: ResourceFallback }) {
  await connection();
  const policy = getDatabase().prepare("SELECT body FROM site_policies WHERE slug = ?").get(identifier);
  return (
    <div className="resource-copy">
      {policy ? <p className="preserve-lines">{String(policy.body)}</p> : <>
        <p>{fallback.intro}</p>
        {fallback.sections?.map(({ heading, text }) => <section key={heading}><h2>{heading}</h2><p>{text}</p></section>)}
      </>}
    </div>
  );
}

type ResourceFallback = Pick<(typeof resources)[string], "intro" | "sections">;

function ServiceLinks() {
  return (
    <ul className="resource-grid">
      {services.map(({ slug, title, intro }) => (
        <li key={slug}><Link href={`/${slug}`}><h2>{title}</h2><p>{intro}</p></Link></li>
      ))}
      <li><Link href="/vehicle-rentals"><h2>Vehicle rentals</h2><p>Compare vehicles by pickup, return and passenger count.</p></Link></li>
    </ul>
  );
}
