import type { Metadata } from "next";
import localFont from "next/font/local";
import { SiteFooter, SiteHeader } from "./_components/site-shell";
import "./globals.css";

const bodyFont = localFont({ src: "./_fonts/dm-sans.woff2", weight: "400 700", variable: "--font-dm", display: "swap" });
const displayFont = localFont({ src: "./_fonts/plus-jakarta-sans.woff2", weight: "500 800", variable: "--font-jakarta", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Roamly | Nepal and beyond", template: "%s | Roamly" },
  description: "Explore travel packages in Nepal and abroad, from Himalayan treks to cultural and lakeside escapes.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${bodyFont.variable} ${displayFont.variable}`}>
      <body>
        <a className="skip-link" href="#main-content">Skip to main content</a>
        <SiteHeader />
        {children}
        <SiteFooter />
      </body>
    </html>
  );
}
