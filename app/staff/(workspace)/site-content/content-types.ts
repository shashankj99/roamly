export const contentSections = {
  packages: { title: "Travel packages", single: "package" },
  rentalOffers: { title: "Legacy rental offers", single: "rental offer" },
  campaigns: { title: "Banners, offers and reviews", single: "banner, offer or review" },
  policies: { title: "Policies", single: "policy" },
  photos: { title: "Photo library", single: "photo" },
} as const;

export const policies = {
  "privacy-policy": "Privacy policy",
  "terms-and-conditions": "Terms and conditions",
  "cancellation-and-refund-policy": "Cancellation and refunds",
} as const;

export const campaignKinds = {
  banner: "Homepage banner",
  promotion: "Promotion",
  testimonial: "Traveller review",
} as const;

export type Section = keyof typeof contentSections;
export type ContentGroup = Exclude<Section, "photos">;

export function contentSection(section: unknown): Section {
  return typeof section === "string" && Object.hasOwn(contentSections, section) ? section as Section : "packages";
}

export function contentUrl(section: Section, slug?: string) {
  const query = new URLSearchParams({ group: section });
  if (slug) query.set("slug", slug);
  return `/staff/site-content?${query}`;
}
