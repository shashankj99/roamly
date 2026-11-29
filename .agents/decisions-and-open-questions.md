# Roamly decisions and open questions

Use this log to keep confirmed requirements distinct from planning proposals. Update it when a decision affects workflow, access, scope, or architecture.

## Confirmed

| Topic | Decision |
| --- | --- |
| Release database | Use SQLite. The package enquiry flow uses `node:sqlite` on Node.js 24 or later. See [system architecture](system-architecture.md). |
| Vehicle rentals | Include offers from multiple providers on the same website. |
| Supplier portal | Optional future phase. |
| UI reference | Use Lekha's colour combination and input and button styling as the design starting point. See [design system](design-system.md). |

## Working assumptions

- The agency manages provider listings and verifies the availability and price of a rental request before confirmation.
- The operations dashboard prioritizes activities requiring follow-up alongside reporting totals.
- Production starts with one application deployment owning the SQLite file on durable local storage. Hosting remains open.

## Open questions

| Area | Decision needed |
| --- | --- |
| Enquiries and booking | When does an enquiry become a booking? Should they use linked records or one staged record? What transitions and approvals are allowed? |
| Confirmation and payments | Can customers confirm and pay online? Are deposits required? Which channels or gateways are supported, who collects rental payments, and who can record payment or issue refunds? |
| Rental offering | Will rentals support self-drive, chauffeur service, or both? Can they be added to a travel package? How do providers communicate availability and changes? |
| Staff and agent authority | Who sees assigned or agency-wide records, and who can issue quotes, confirm bookings, view sensitive documents, or manage payments? |
| Commissions and reporting | What triggers a commission, how is it calculated and settled, and how does cancellation affect it? Define revenue date, outstanding balance, reporting currency, and agent performance measures. |
| Documents and communications | When are passenger or rental documents collected, how long are they retained, and which events trigger confirmation or updates over email or WhatsApp? |
| Infrastructure | Select a host with persistent SQLite storage, authentication, private document storage, and backup and restore targets. |
