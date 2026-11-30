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
  { slug: "visa-services", title: contactTopics.visa, topic: "visa", intro: "Discuss travel dates, your destination and the documents you may need." },
  { slug: "flight-services", title: contactTopics.flights, topic: "flights", intro: "Request flight options around your route, dates and baggage needs." },
  { slug: "hotel-services", title: contactTopics.hotels, topic: "hotels", intro: "Find accommodation that fits your itinerary, group and budget." },
  { slug: "travel-insurance", title: contactTopics.insurance, topic: "insurance", intro: "Ask about cover for your destination and planned activities." },
  { slug: "custom-travel-planning", title: contactTopics.custom, topic: "custom", intro: "Work with the travel team to shape a trip around your group." },
] as const;

export const resources: Record<string, Resource> = {
  "about": {
    title: "About Roamly",
    intro: "Roamly helps travellers plan trips in Nepal and abroad, from choosing an itinerary to coordinating the details with the travel team.",
    sections: [{ heading: "How planning works", text: "Browse the packages for ideas or send a request with your dates and group size. The travel team checks availability, prepares a quote and confirms the arrangements after you review the terms." }],
  },
  "services": {
    title: "Travel services",
    intro: "Get help with a single part of your trip or plan the whole itinerary with the travel team.",
    category: true,
  },
  "faqs": {
    title: "Frequently asked questions",
    intro: "Find out how enquiries, quotations and bookings work.",
    sections: [
      { heading: "How do I start a booking?", text: "Open a package and send an enquiry. If you are still deciding, use the contact form to tell the team what you are looking for." },
      { heading: "Can I enquire with flexible dates?", text: "Yes. Leave the preferred departure blank, or describe your flexibility in the message." },
      { heading: "When is my booking confirmed?", text: "The travel team confirms the booking after you respond to the quote and the team verifies availability. Your quote link shows the booking reference once it is confirmed." },
      { heading: "How can I request a rental?", text: "Search by pickup and return details, then request an offer. The travel team checks the vehicle and rate with the provider." },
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
