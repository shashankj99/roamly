import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ContactForm } from "@/app/_components/contact-form";
import { HomepageContent } from "@/app/_components/site-campaigns";
import { services } from "@/app/_components/site-content";
import { SubmissionForm } from "@/app/_components/submission-form";
import { TripCards, TripSearch } from "@/app/_components/trip-discovery";
import { getCatalogue } from "@/app/_data/package-catalogue";
import { subscribeNewsletter } from "@/app/_data/public-intake";
import { agencyContact } from "@/app/_data/site-settings";

const destinationPhotos: Record<string, { image: string; alt: string }> = {
  "Khumbu, Nepal": { image: "/travel/namche.webp", alt: "Snow-covered rooftops of Namche Bazaar in the Khumbu" },
  "Pokhara, Nepal": { image: "/travel/phewa.webp", alt: "Colourful boats on Phewa Lake in Pokhara" },
  "Bali, Indonesia": { image: "/travel/tanah-lot.webp", alt: "Tanah Lot temple on Bali’s coast" },
};

export default function Home() {
  const { whatsapp } = agencyContact();
  return (
    <main id="main-content">
      <HomepageContent kind="banner" />
      <section className="home-hero" aria-labelledby="home-heading">
        <figure className="home-hero-figure">
          <Image src="/travel/hero.webp" alt="Snow-covered Himalayan peaks above the Pheriche Valley" fill preload sizes="(max-width: 700px) 100vw, 60vw" />
          <figcaption>Pheriche Valley, Nepal</figcaption>
        </figure>
        <div className="shell home-hero-copy">
          <h1 id="home-heading">Explore Nepal<br />and beyond.</h1>
          <p>Find Himalayan treks, lakeside escapes and international holidays with Roamly.</p>
        </div>
      </section>
      <div className="shell home-discovery">
        <TripSearch />
        <nav className="home-shortcuts" aria-label="Browse travel packages">
          <Link href="/packages?region=nepal">Trips in Nepal <span aria-hidden="true">↗</span></Link>
          <Link href="/packages?region=international">International trips <span aria-hidden="true">↗</span></Link>
          <Link href="/custom-travel-planning">Plan a custom trip <span aria-hidden="true">↗</span></Link>
        </nav>
      </div>

      <Suspense fallback={<p className="shell featured featured-placeholder" role="status">Loading trips…</p>}>
        <HomeTrips />
      </Suspense>
      <div className="shell home-more">
        <HomepageContent kind="promotion" />
        <section aria-labelledby="services-heading">
          <div className="section-heading"><h2 id="services-heading">Travel services</h2><Link className="text-link" href="/services">All services</Link></div>
          <ul className="resource-grid home-service-links">
            {services.map((service) => (
              <li key={service.slug}><Link href={`/${service.slug}`}>
                <h3>{service.title}</h3><p>{service.intro}</p><span aria-hidden="true">↗</span>
              </Link></li>
            ))}
            <li><Link href="/vehicle-rentals"><h3>Vehicle rentals</h3><p>Compare vehicles by pickup, return and passenger count.</p><span aria-hidden="true">↗</span></Link></li>
          </ul>
        </section>
        <HomepageContent kind="testimonial" />
        <section className="home-contact" aria-labelledby="quick-enquiry-heading">
          <div>
            <h2 id="quick-enquiry-heading">Let’s plan your trip</h2>
            <p>Share where you’d like to go and the travel team can help you work through dates, routes and options.</p>
            {whatsapp && <a className="text-link" href={whatsapp}>Chat on WhatsApp</a>}
          </div>
          <ContactForm id="quick-enquiry" />
        </section>
        <section className="home-contact home-newsletter" aria-labelledby="newsletter-heading">
          <div><h2 id="newsletter-heading">Travel updates</h2><p>Sign up for Roamly trip news and offers.</p></div>
          <SubmissionForm id="newsletter" action={subscribeNewsletter} label="Sign up" fields={[
            { name: "email", label: "Email address", kind: "email", required: true, limit: 254 },
            { name: "consent", label: "I agree to receive travel updates from Roamly.", kind: "checkbox", required: true },
          ]} />
        </section>
      </div>
    </main>
  );
}

async function HomeTrips() {
  await connection();
  const featured = getCatalogue({ featured: true }).slice(0, 3);
  const destinations = new Map<string, { trip: (typeof featured)[number]; count: number }>();
  for (const trip of getCatalogue()) {
    const destination = destinations.get(trip.place);
    if (destination) destination.count += 1;
    else destinations.set(trip.place, { trip, count: 1 });
  }
  return (
    <>
      {featured.length > 0 && <section id="featured" className="shell featured" aria-labelledby="featured-heading">
        <div className="section-heading">
          <h2 id="featured-heading">Featured trips</h2>
          <Link href="/packages" className="text-link">View all trips <span aria-hidden="true">→</span></Link>
        </div>
        <TripCards trips={featured} />
      </section>}
      {destinations.size > 0 && <section className="home-destination-section" aria-labelledby="destinations-heading">
        <div className="shell">
          <div className="section-heading"><h2 id="destinations-heading">Explore by destination</h2></div>
          <ul className="home-destinations">
            {[...destinations.values()].slice(0, 6).map(({ trip, count }) => {
              const photo = Object.hasOwn(destinationPhotos, trip.place) ? destinationPhotos[trip.place] : { image: trip.image, alt: trip.imageAlt };
              return (
                <li key={trip.place}>
                  <Link href={`/packages?${new URLSearchParams({ q: trip.place, region: trip.region })}`}>
                    <Image src={photo.image} alt={photo.alt} fill sizes="(max-width: 820px) 46vw, 410px" />
                    <div className="destination-label">
                      <h3>{trip.place}</h3>
                      <p>{count} {count === 1 ? "trip" : "trips"}</p>
                    </div>
                    <span className="destination-arrow" aria-hidden="true">↗</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </section>}
    </>
  );
}
