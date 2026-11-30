import Link from "next/link";
import { Suspense } from "react";
import { ActiveSiteNavigation, SiteNavigation } from "./site-navigation";
import { getCustomer } from "@/app/_data/customer-account";
import { agencyContact } from "@/app/_data/site-settings";

function Wordmark() {
  return (
    <Link href="/" className="wordmark" aria-label="Roamly home">
      <span className="wordmark-mark" aria-hidden="true"><span /></span>
      roamly<span className="wordmark-dot" aria-hidden="true">.</span>
    </Link>
  );
}

async function CustomerAccountLink() {
  const customer = await getCustomer();
  return <Link className="button button-outline" href="/account">{customer ? "Your trips" : "Sign in"}</Link>;
}

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="shell header-inner">
        <Wordmark />
        <Suspense fallback={<SiteNavigation />}><ActiveSiteNavigation /></Suspense>
        <div className="header-actions">
          <Link className="header-help" href="/contact">Contact</Link>
          <Suspense fallback={<Link className="button button-outline" href="/account">Sign in</Link>}><CustomerAccountLink /></Suspense>
        </div>
      </div>
    </header>
  );
}

const credits = [
  { author: "Gurkhanabin", title: "Namche Bazaar", file: "Namche_Bazaar.jpg", license: "by/4.0" },
  { author: "Johnnyadams13", title: "Phewa Lake in Pokhara", file: "Phewa_Lake_in_Pokhara,.jpg", license: "by-sa/4.0" },
  { author: "Varenniabhargah", title: "Tanah Lot Temple, Bali, Indonesia", file: "Tanah_Lot_Temple,_Bali,_Indonesia.jpg", license: "by-sa/4.0" },
  { author: "Jone Jones", title: "Ama Dablam from the Pheriche valley", file: "Ama_Dablam_from_the_Pheriche_valley.jpg", license: "by-sa/3.0" },
  { author: "Vyacheslav Argenberg", title: "Ama Dablam and the Himalayas", file: "Ama_Dablam_and_the_Himalayas,_Mountains_of_Nepal.jpg", license: "by/4.0" },
  { author: "Innertruth108", title: "Phewa Lake, Pokhara", file: "Phewa-Lake_Pokhara.jpg", license: "by-sa/4.0" },
  { author: "PhilipNalangan", title: "Tegallalang Rice Terraces Bali", file: "Tegallalang_Rice_Terraces_Bali.jpg", license: "by/4.0" },
];

export function SiteFooter() {
  const { whatsapp } = agencyContact();
  return (
    <footer className="site-footer">
      <div className="shell footer-inner">
        <div className="footer-brand">
          <Wordmark />
          <p>Plan travel in Nepal and abroad.</p>
        </div>
        <nav className="footer-links" aria-labelledby="footer-explore">
          <h2 id="footer-explore">Explore</h2>
          <Link href="/packages?region=nepal">Trips in Nepal</Link>
          <Link href="/packages?region=international">International trips</Link>
          <Link href="/vehicle-rentals">Vehicle rentals</Link>
          <Link href="/travel-guides">Travel guides</Link>
          <Link href="/services">Travel services</Link>
        </nav>
        <nav className="footer-links" aria-labelledby="footer-support">
          <h2 id="footer-support">Help &amp; support</h2>
          <Link href="/account">Customer account</Link>
          <Link href="/staff/sign-in">Agency sign-in</Link>
          <Link href="/admin/sign-in">Admin sign-in</Link>
          <Link href="/faqs">FAQs</Link>
          <Link href="/contact">Contact us</Link>
          {whatsapp && <a href={whatsapp}>WhatsApp</a>}
        </nav>
        <nav className="footer-links" aria-labelledby="footer-about">
          <h2 id="footer-about">About Roamly</h2>
          <Link href="/about">About us</Link>
          <Link href="/testimonials">Traveller reviews</Link>
          <Link href="/privacy-policy">Privacy policy</Link>
          <Link href="/terms-and-conditions">Terms and conditions</Link>
          <Link href="/cancellation-and-refund-policy">Cancellation and refunds</Link>
        </nav>
        <details className="photo-credits">
          <summary>Photo credits</summary>
          <ul>
            {credits.map((credit) => (
              <li key={credit.file}>
                <a href={`https://commons.wikimedia.org/wiki/File:${credit.file}`}>{credit.title}</a>
                {" by "}{credit.author}{" · "}
                <a href={`https://creativecommons.org/licenses/${credit.license}/`}>CC {credit.license.toUpperCase().replace("/", " ")}</a>
                {" · resized and presented with responsive crops"}
              </li>
            ))}
          </ul>
        </details>
      </div>
    </footer>
  );
}
