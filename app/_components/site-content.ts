type Resource = {
  title: string;
  intro: string;
  sections?: { heading: string; text: string }[];
  category?: true;
};

export const contactTopics = {
  general: "General enquiry",
  visa: "Visa services",
  flights: "Flight services",
  hotels: "Hotel services",
  insurance: "Travel insurance",
  custom: "Custom travel planning",
  rentals: "Vehicle rentals",
} as const;

export type ContactTopic = keyof typeof contactTopics;

export const services = [
  { slug: "visa-services", title: contactTopics.visa, topic: "visa", intro: "Browse sample visa appointments by destination." },
  { slug: "flight-services", title: contactTopics.flights, topic: "flights", intro: "Compare flight times and fares by route and cabin." },
  { slug: "hotel-services", title: contactTopics.hotels, topic: "hotels", intro: "Search stays by destination, dates and group size." },
  { slug: "travel-insurance", title: contactTopics.insurance, topic: "insurance", intro: "Compare sample travel cover plans for your trip." },
  { slug: "custom-travel-planning", title: contactTopics.custom, topic: "custom", intro: "Build a sample itinerary around your destination and travel style." },
] as const;

export const resources: Record<string, Resource> = {
  "about": {
    title: "About Roamly",
    intro: "Roamly helps travellers plan trips in Nepal and abroad, from choosing an itinerary to coordinating the details with the travel team.",
    sections: [{ heading: "How planning works", text: "Browse the packages for ideas, or choose a service to compare sample options for your dates. You can complete a simulated booking directly on Roamly." }],
  },
  "services": {
    title: "Travel services",
    intro: "Search and book sample travel services through Roamly.",
    category: true,
  },
  "faqs": {
    title: "Frequently asked questions",
    intro: "Find out how enquiries, quotations and bookings work.",
    sections: [
      { heading: "How do I start a booking?", text: "Choose a service, search for your dates, and select an available option. You can review the total before confirming your demo booking." },
      { heading: "Can I change my search dates?", text: "Yes. Update your dates in the search panel to see the options for that period." },
      { heading: "When is my booking confirmed?", text: "Your demo booking is confirmed after checkout. You’ll see a booking reference and can reopen it from Your trips in the same browser." },
      { heading: "How can I book a rental?", text: "Search by pickup and return details, choose a vehicle, and review the total before confirming your demo booking." },
    ],
  },
  "travel-guides": {
    title: "Travel guides",
    intro: "Practical questions to work through while you choose where to go and how to travel.",
    sections: [
      { heading: "Planning a trek in the Khumbu", text: "Set aside time for acclimatisation and allow flexibility around transfers. Review which meals, accommodation and transfers are included before comparing itineraries." },
      { heading: "Planning a few days in Pokhara", text: "Decide what you want to fit around a lakeside stay. Leave room for outdoor activities to move if weather changes, and confirm how you will return to your departure city." },
      { heading: "Balancing temple visits and coast time in Bali", text: "Group stops by area to reduce travel time between them. Ask about dress expectations for temple visits and check how transfers fit your flight times." },
    ],
  },
  "testimonials": {
    title: "Traveller testimonials",
    intro: "Published reviews from travellers who have shared their experience with Roamly.",
  },
  "privacy-policy": {
    title: "Privacy policy",
    intro: "Roamly’s full privacy policy is awaiting publication.",
    sections: [{ heading: "Information requested on this site", text: "Enquiry forms collect contact details and trip preferences so the agency can respond. The newsletter form collects the email address you provide for travel updates. Use the contact form for questions about your information." }],
  },
  "terms-and-conditions": {
    title: "Terms and conditions",
    intro: "Roamly’s general booking terms are awaiting publication. Review the terms in your quotation and ask the travel team to clarify anything before accepting it.",
  },
  "cancellation-and-refund-policy": {
    title: "Cancellation and refund policy",
    intro: "Roamly’s general cancellation and refund policy is awaiting publication. Ask the travel team about the cancellation terms that apply to your specific booking.",
  },
  ...Object.fromEntries(services.map((service) => [service.slug, {
    title: service.title,
    intro: service.intro,
    sections: [{ heading: "What to include in your request", text: "Share your destination, travel dates, group size and any preferences the team should consider. The team can follow up with available options and applicable terms." }],
  }])),
};

export function readContactTopic(value: unknown): ContactTopic {
  return typeof value === "string" && Object.hasOwn(contactTopics, value) ? value as ContactTopic : "general";
}
