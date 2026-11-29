# Roamly design research

Reviewed on November 29, 2026. The review covered public pages, official operator documentation, and neighboring Lekha source. It established information hierarchy and interaction patterns. Authenticated competitor screens and live checkout were outside the review.

## Lekha

The local reference is `workspace/cloud-masters/lekha-app`. In `client/src/styles/global.css`, the brand uses emerald green, deep green ink, a cool off-white canvas, and white controls. The default button is 44 px high and the input is 46 px high, both with a 12 px radius. The primary button uses a darker fill on hover and active. Inputs have persistent labels, quiet helper text, and an error treatment. In `client/src/components/ui.tsx`, shared button and field primitives centralize these states. `client/src/pages/DashboardPage.tsx` pairs a concise page header with linked metrics, charts, loading, and retry states.

Use the palette, typography, and control proportions as Roamly's starting point. Let travel photography and day-by-day itineraries give the public site its identity. In operations, use links from metrics to the records they count and give actionable queues priority over charts.

## Public site and rentals

| Reference | Observed structure | Roamly design decision |
|---|---|---|
| Intrepid Travel | The Nepal catalogue surfaces duration, location, price, and departure on each trip. A trip page gives dates and prices a prominent entry point, presents the route day by day, and groups practical details separately. | Make trip cards comparable and use a structured itinerary with jump links. Pair a meaningful overview with a usable dates and enquiry area. |
| GetYourGuide | The experience page puts cancellation, duration, and pickup near the top, then offers a participant/date selection and separates itinerary, inclusions, and practical notes. | Bring the terms and logistical facts that affect a decision close to the action. Use availability and confirmation language that reflects Roamly's actual booking workflow. |
| Turo | Rental search opens with location and a time window. Its public help describes provider-specific delivery options and fees, and pickup instructions. | Make pickup and return the first choices. Keep rates, fees, terms, and fulfilment details attached to the provider's offer. Use request language when the agency still needs to check availability. |

Sources. [Intrepid Nepal catalogue](https://www.intrepidtravel.com/en/nepal?page=1), [Intrepid Classic Nepal](https://www.intrepidtravel.com/en/nepal/classic-nepal-167243), [GetYourGuide experience detail](https://www.getyourguide.com/lisbon-l42/lisbon-sintra-pena-palace-quinta-da-regaleira-cascais-to-t319253/), [Turo rental search](https://turo.com/us/en/car-rental/united-states), [Turo pickup and delivery guidance](https://help.turo.com/en_us/vehicle-delivery-hosts-B1HUH4eVq).

## Agency operations

Bókun describes a booking calendar and daily departures view that combine scheduling, capacity, and pickup or passenger information. Its manual booking workflow accommodates offline bookings and presents separate options for recording or collecting payment. These patterns support two distinct needs in Roamly. Staff can work a filtered queue of enquiries, bookings, and balances, then use a date-based view when they are coordinating departures and pickups. Staff-entered bookings should land in the same operational views as website requests. Display booking state and payment state independently so both remain visible during follow-up.

Sources. [Bókun availability and departures](https://www.bokun.io/manage/manage-availability), [Bókun daily departures](https://docs.bokun.io/en/articles/94-daily-departures), [Bókun manual booking](https://docs.bokun.io/en/articles/95-how-to-add-a-booking-within-the-create-booking-section).

## Result

[Design system](design-system.md) applies these observations to Roamly's components, customer journeys, and operations screens. Decisions about instant booking, rental provider availability, and payment collection are still open.
