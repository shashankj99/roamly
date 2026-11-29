# Roamly domain model

These are business concepts for discussion. See the [system architecture](system-architecture.md) for persistence decisions.

| Concept | Meaning and relationships |
| --- | --- |
| User account and role | Identity and permissions for a customer, admin, agent, or staff member. An assignment connects an agency user to the relevant work. |
| Customer and traveller | The customer is the contact who makes or manages a request. Travellers are the passengers on it and may include individuals without an account. |
| Destination, package, and departure | A package describes the itinerary, accommodation, terms, and inclusions. A departure represents a dated offering and its availability when the package uses fixed dates. |
| Enquiry, quote, and booking | An enquiry captures travel intent. A quote captures offered terms. A booking represents the fulfilment record and its lifecycle. The decision about linked records or one staged record remains open. |
| Provider, vehicle, and rental offer | A provider supplies the rental. A vehicle describes what is shown to the customer. An offer binds the provider and vehicle to a rate basis, location, and terms. The same model can be listed by different providers. |
| Rental request and confirmed rental | The request captures the chosen offer and pickup and return details. Confirmation preserves the agreed provider, rate, dates, and terms for later reference. |
| Payment, invoice, and voucher | Payments record settlement events. Invoices and vouchers are customer-facing records for amounts due or travel fulfilment, as applicable. |
| Document | Private file metadata and access relationship to the customer, traveller, or booking. |
| Note and history event | Internal notes capture agency context. History events record significant changes with an actor and timestamp. |
| Commission | Amount attributable to an agent and linked to a booking under an agreed calculation and settlement policy. |

Keep catalogue values and confirmed terms distinguishable. Later changes to a provider listing or package should preserve what the customer agreed to. Use booking, payment, and provider verification statuses to represent their respective decisions.
