import "server-only";

export function validContactEmail(email: string) {
  return email.length <= 254 && /^[^\s@<>,;]+@[a-z\d-]+(?:\.[a-z\d-]+)+$/iu.test(email);
}

export function agencyContact() {
  const email = (process.env.ROAMLY_CONTACT_EMAIL ?? process.env.GMAIL_SMTP_USER ?? "").trim();
  const whatsapp = (process.env.ROAMLY_WHATSAPP ?? "+977 976-5483050").replace(/[\s()-]/g, "");
  return {
    email: validContactEmail(email) ? email : null,
    whatsapp: /^\+?[1-9]\d{7,14}$/.test(whatsapp) ? `https://wa.me/${whatsapp.replace(/^\+/, "")}` : null,
  };
}

export function agencySiteOrigin() {
  try {
    const url = new URL(process.env.ROAMLY_SITE_URL ?? "");
    if (url.protocol === "https:" && !url.username && !url.password && url.pathname === "/" && !url.search && !url.hash) return url.origin;
  } catch {
    // An origin is optional until an external integration is configured.
  }
  return null;
}
