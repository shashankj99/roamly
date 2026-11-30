"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const destinations = [
  { href: "/packages", label: "Packages" },
  { href: "/vehicle-rentals", label: "Rentals" },
  { href: "/flight-services", label: "Flights" },
  { href: "/hotel-services", label: "Hotels" },
  { href: "/services", label: "Services" },
];

export function SiteNavigation({ pathname }: { pathname?: string }) {
  return (
    <nav aria-label="Main navigation" className="site-nav">
      {destinations.map(({ href, label }) => {
        const current = pathname === href;
        const active = current || pathname?.startsWith(href + "/") || (href === "/packages" && pathname === "/demo/packages");
        return <Link key={href} href={href} aria-current={current ? "page" : undefined} data-active={active || undefined}>{label}</Link>;
      })}
    </nav>
  );
}

export function ActiveSiteNavigation() {
  return <SiteNavigation pathname={usePathname()} />;
}
