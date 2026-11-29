# Roamly roles and permissions

This matrix is a design draft. Staff and agent access requires explicit business rules before implementation. Assignment identifies responsibility and can be used to limit record visibility.

| Role | Working access boundary |
| --- | --- |
| Public visitor | Browse published packages, services, and rental offers. Submit permitted public enquiries or requests. |
| Customer | Access their own profile, booking and payment history, trip details, invoices, vouchers, and documents. Upload documents to their own records where required. |
| Admin | Manage agency records and assignments, confirm or reject bookings, handle cancellation, and access internal notes and reporting as allowed by their administrative permissions. |
| Staff | Work on assigned records or a team queue allowed by policy. Scope of booking edits, uploads, and payment recording remains open. |
| Agent | Work on records attributed or assigned to the agent as allowed. Scope of client visibility, payment access, and commission access remains open. |
| Supplier | Future role. Provider records and offers can be managed by the agency for the current release. |

## Staff enquiry queue

Active, named staff accounts can review the shared package enquiry queue and record first contact. The application checks access before reads and updates. The activity record stores who recorded the contact, when, and any internal note. Booking confirmation requires a separate permission on an active staff account. Account setup and permission management use the CLI commands in the [project README](../README.md#staff-workspace).

## Authorization rules to carry into design

- Enforce access to records and actions on the server. Apply the same access rules in lists, dashboard counts, detail pages, exports, uploads, and downloads.
- Keep internal notes separate from customer-visible updates. Passenger details and travel documents should only be available to users with the required role, record relationship, and action permission.
- Record significant actions such as assignment changes, confirmation, cancellation, and payment updates with the actor and time.
- Resolve who can view all versus assigned records, edit quotes, confirm or cancel bookings, record payments or refunds, download documents, and view commissions before implementing those controls. See the [decision log](decisions-and-open-questions.md).
