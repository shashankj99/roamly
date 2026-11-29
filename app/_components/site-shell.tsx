import Link from "next/link";

function Wordmark() {
  return (
    <Link href="/" className="wordmark" aria-label="Roamly home">
      <span className="wordmark-mark" aria-hidden="true"><span /></span>
      roamly<span className="wordmark-dot" aria-hidden="true">.</span>
    </Link>
  );
}

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="shell header-inner">
        <Wordmark />
        <nav aria-label="Main navigation" className="site-nav">
          <Link href="/packages">All trips</Link>
          <Link href="/packages?region=nepal">Nepal</Link>
          <Link href="/packages?region=international">International</Link>
        </nav>
        <Link className="button button-outline header-action" href="/#destination-search">Find a trip</Link>
      </div>
    </header>
  );
}

const credits = [
  { author: "Jone Jones", title: "Ama Dablam from the Pheriche valley", file: "Ama_Dablam_from_the_Pheriche_valley.jpg", license: "by-sa/3.0" },
  { author: "Vyacheslav Argenberg", title: "Ama Dablam and the Himalayas", file: "Ama_Dablam_and_the_Himalayas,_Mountains_of_Nepal.jpg", license: "by/4.0" },
  { author: "Innertruth108", title: "Phewa Lake, Pokhara", file: "Phewa-Lake_Pokhara.jpg", license: "by-sa/4.0" },
  { author: "PhilipNalangan", title: "Tegallalang Rice Terraces Bali", file: "Tegallalang_Rice_Terraces_Bali.jpg", license: "by/4.0" },
];

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="shell footer-inner">
        <Wordmark />
        <Link href="/packages">Explore all trips</Link>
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
