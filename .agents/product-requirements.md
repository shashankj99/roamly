# Roamly product requirements

This is the current product scope based on the client brief and the added vehicle rental requirement. Working assumptions and unresolved business rules are tracked in the [decision log](decisions-and-open-questions.md).

## Public website

- Build a mobile-responsive site that helps travellers discover services, submit enquiries, and initiate bookings.
- Include Homepage, About Us, Travel Packages, Domestic Travel, International Travel, Visa Services, Flight Services, Hotel Services, Travel Insurance, Custom Travel Planning, Vehicle Rentals, Contact Us, FAQs, Blogs / Travel Guides, Testimonials, Privacy Policy, Terms & Conditions, and Cancellation & Refund Policy.
- On the homepage, include destination or package search, featured packages, popular destinations, promotions and special deals, managed banners, testimonials, a quick enquiry form, WhatsApp contact, newsletter signup, and relevant calls to action.
- For each package, show title, destination, gallery, description, duration, price, departure date, availability, itinerary, accommodation, inclusions, exclusions, terms, and a booking or enquiry action.
- Let customers request package quotes, select travel dates, specify traveller count, enter passenger details and upload documents where applicable, receive confirmation and updates, and contact the agency by WhatsApp or email.
- For flights, hotels, and vehicle rentals, customers search real availability, choose an option, and reserve directly online. The agency can publish seats, rooms, and vehicles it has verified and is authorized to sell. Payment sandbox activity stays separate from actual settlement.

## Customer account

Customers can register and sign in, manage their profile, view upcoming trips and booking history, track current status, view payment history, download invoices and vouchers, and upload or access relevant travel documents. The account should show the status of a customer's rental requests and confirmed rentals alongside their other bookings.

## Admin portal

- Support manually created bookings, access to all bookings for authorized admins, booking edits and assignments, confirmation, rejection, cancellation, status updates, payment tracking, internal notes, history, and generated booking IDs.
- Display total bookings, total customers, total revenue, pending enquiries, confirmed bookings, pending payments, outstanding balances, monthly sales, agent performance, recent bookings, and recent enquiries.
- Support centralized management of customers, packages, enquiries, payments, agents, staff, commissions, documents, and reporting. Detailed commission rules, payment handling, and reporting definitions remain open.

The client supplied four initial stages under booking statuses: **New Enquiry**, **Contacted**, **Quotation Sent**, and **Pending Confirmation**. Confirmation, rejection, and cancellation are required admin actions. See [business workflows](business-workflows.md) for how these may fit together.

## Agent and staff workspace

Provide role-based workspace access backed by the shared business records. Use booking assignment as an input to permission design. The [permissions draft](roles-and-permissions.md) records where agent and staff authority still needs a product decision.

## Multi-provider vehicle rentals

Customers can discover and request rentals from different service providers through the same website. The first workflow proposal starts with pickup and return locations and dates, then shows suitable provider offers with vehicle details, rates, terms, and availability status. The agency verifies availability and pricing where provider information needs confirmation. The supplier portal is optional for a future phase. See [rental workflow](business-workflows.md#vehicle-rental).
