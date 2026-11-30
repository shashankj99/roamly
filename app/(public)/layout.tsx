import { SiteFooter, SiteHeader } from "@/app/_components/site-shell";

import "./public.css";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="public-site">
      <SiteHeader />
      {children}
      <SiteFooter />
    </div>
  );
}
