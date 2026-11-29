import Image from "next/image";
import Link from "next/link";
import { TripCards, TripSearch } from "@/app/_components/trip-discovery";
import { trips } from "@/app/_components/trips";

export default function Home() {
  return (
    <main id="main-content">
      <section className="shell hero" aria-labelledby="home-heading">
        <div className="hero-content">
          <h1 id="home-heading">Nepal and <span>beyond.</span></h1>
          <p>Trek through Khumbu, spend a few days by Phewa Lake, or explore Bali’s temples and coast.</p>
          <TripSearch />
        </div>
        <figure className="hero-figure">
          <div className="hero-scene">
            <Image src="/travel/hero.webp" alt="Snow-covered Himalayan peaks above a broad glacial valley" fill preload sizes="(max-width: 620px) calc(100vw - 36px), (max-width: 880px) calc(100vw - 64px), (max-width: 1248px) 56vw, 704px" className="hero-photo" />
          </div>
          <figcaption className="hero-location"><strong>Pheriche Valley</strong><span>Khumbu, Nepal</span></figcaption>
        </figure>
      </section>

      <section id="featured" className="shell featured" aria-labelledby="featured-heading">
        <div className="section-heading">
          <h2 id="featured-heading">Featured trips</h2>
          <Link href="/packages" className="text-link">View all trips</Link>
        </div>
        <TripCards trips={trips} layout="featured" />
      </section>
    </main>
  );
}
