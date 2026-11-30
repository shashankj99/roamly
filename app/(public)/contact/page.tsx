import type { Metadata } from "next";
import { Suspense } from "react";
import { ContactForm } from "@/app/_components/contact-form";
import { readContactTopic } from "@/app/_components/site-content";
import { agencyContact } from "@/app/_data/site-settings";

export const metadata: Metadata = { title: "Contact us" };
type Props = PageProps<"/contact">;

export default function ContactPage({ searchParams }: Props) {
  const { email, whatsapp } = agencyContact();
  return (
    <main id="main-content" className="shell content-page">
      <header className="page-intro"><h1>Contact us</h1><p>Tell the travel team what you have in mind. Share your destination, dates and group size if you know them.</p></header>
      <div className="contact-layout">
        <section className="resource-card" aria-label="Send a travel enquiry">
          <Suspense fallback={<p role="status">Loading contact options…</p>}><ContactByTopic searchParams={searchParams} /></Suspense>
        </section>
        {(email || whatsapp) && (
          <aside className="resource-card contact-channels" aria-label="Direct contact">
            <h2>Reach the travel team</h2>
            {email && <a className="text-link" href={`mailto:${encodeURIComponent(email).replace("%40", "@")}`}>{email}</a>}
            {whatsapp && <a className="text-link" href={whatsapp}>Chat on WhatsApp</a>}
          </aside>
        )}
      </div>
    </main>
  );
}

async function ContactByTopic({ searchParams }: Pick<Props, "searchParams">) {
  return <ContactForm id="contact" topic={readContactTopic((await searchParams).topic)} />;
}
