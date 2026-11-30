import "server-only";

export function validContactEmail(email: string) {
  return email.length <= 254 && /^[^\s@<>,;]+@[a-z\d-]+(?:\.[a-z\d-]+)+$/iu.test(email);
}

export function agencyContact() {
  const email = process.env.ROAMLY_CONTACT_EMAIL?.trim() ?? "";
  const whatsapp = process.env.ROAMLY_WHATSAPP?.trim() ?? "";
  return {
    email: validContactEmail(email) ? email : null,
    whatsapp: /^\+?[1-9]\d{7,14}$/.test(whatsapp) ? `https://wa.me/${whatsapp.replace(/^\+/, "")}` : null,
  };
}
