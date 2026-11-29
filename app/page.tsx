import Image from "next/image";
import Link from "next/link";
import { TripCards, TripSearch } from "./_components/trip-discovery";
import { trips } from "./_components/trips";

export default function Home() {
  return (
    <main id="main-content">
      <section className="hero" aria-labelledby="home-heading">
        <div className="hero-scene">
          <Image src="/travel/hero.webp" alt="" fill preload sizes="(max-width: 600px) 100vw, 96vw" className="hero-photo" />
          <div className="shell hero-content">
            <h1 id="home-heading">Nepal and<br />beyond.</h1>
            <p>Find your next trek, lakeside break, or trip abroad.</p>
          </div>
          <p className="hero-location"><span aria-hidden="true" />Pheriche Valley, Nepal</p>
        </div>
        <div className="shell home-search"><TripSearch /></div>
      </section>

      <section id="featured" className="shell featured" aria-labelledby="featured-heading">
        <div className="section-heading">
          <div>
            <h2 id="featured-heading">Featured trips</h2>
            <p>Explore itineraries in the Himalayas and further afield.</p>
          </div>
          <Link href="/packages" className="button button-outline">View all trips</Link>
        </div>
        <TripCards trips={trips} />
      </section>

      <section className="shell browse-section" aria-labelledby="browse-heading">
        <h2 id="browse-heading">Where would you like to go?</h2>
        <div className="browse-choices">
          <Link href="/packages?region=nepal" className="browse-choice"><strong>Explore Nepal</strong><span>Mountain trails and lakeside stays</span></Link>
          <Link href="/packages?region=international" className="browse-choice"><strong>Travel abroad</strong><span>International trips and itineraries</span></Link>
        </div>
      </section>
    </main>
  );
}
