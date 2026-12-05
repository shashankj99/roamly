# Roamly

Roamly is a travel agency website with a traveller account, an agency workspace and an admin portal. Travellers search and reserve flights, hotels and rentals directly from inventory published by the agency. Custom travel and package quotations retain their own workflows.

## Run locally

Use Node.js 24 or later.

```sh
npm ci
test -f .env.local || cp .env.example .env.local
npm run db:seed
npm run dev -- --webpack
```

Open [the website](http://localhost:3000), [Your trips](http://localhost:3000/account), [Agency sign-in](http://localhost:3000/staff/sign-in), or [Admin sign-in](http://localhost:3000/admin/sign-in).

`db:seed` inserts the Everest Base Camp, Pokhara and Bali itineraries and preserves existing entries, including entries the agency has unpublished. Package prices are indicative. The seed also publishes two daily economy departures in each of 10 route directions for the next 60 days, 15 hotel options across five destinations, and 16 vehicle rental options. Sample results support test reservations and sandbox checkout. Verified inventory published by the agency is available for direct travel reservations. The seed creates no customer accounts or bookings. The data lives in [data/catalogue.json](data/catalogue.json) and [data/direct-inventory.mjs](data/direct-inventory.mjs).

## Configure Gmail and checkout

Set these values in `.env.local` for development and in the host’s secret configuration for deployment. Restart the app after changing credentials.

| Variable | Purpose |
| --- | --- |
| `GMAIL_SMTP_USER` | Gmail or Google Workspace sender address. Also used as the public email when `ROAMLY_CONTACT_EMAIL` is unset. |
| `GMAIL_SMTP_APP_PASSWORD` | Google App Password for the sender, with 2-Step Verification enabled on that account. |
| `ROAMLY_ACCOUNT_CODE_SECRET` | Random server-side secret of at least 32 characters. Generate one with `openssl rand -hex 32`. |
| `ROAMLY_SITE_URL` | The public HTTPS origin for payment returns and email links, with no path. Use a reachable HTTPS test host for end-to-end checkout. |
| `KHALTI_SANDBOX_SECRET_KEY` | Secret from the Khalti sandbox merchant dashboard. |
| `ESEWA_SANDBOX` | Set to `enabled` to use the official `EPAYTEST` UAT configuration. Set `ESEWA_SANDBOX_PRODUCT_CODE` and `ESEWA_SANDBOX_SECRET_KEY` for a different eSewa UAT merchant. |
| `FONEPAY_SANDBOX_MERCHANT_CODE`, `FONEPAY_SANDBOX_SECRET_KEY`, `FONEPAY_SANDBOX_API_USER`, `FONEPAY_SANDBOX_API_PASSWORD` | Credentials and status API access issued for the Fonepay merchant sandbox. Set `FONEPAY_SANDBOX_VERIFY_URL` to the sandbox transaction-status URL issued with the merchant credentials when it differs from the web integration specification. |
| `ROAMLY_CONTACT_EMAIL` | Optional public email override. |
| `ROAMLY_WHATSAPP` | Optional WhatsApp override. The default is +977 976-5483050. |
| `ROAMLY_DB_PATH` | Absolute SQLite path on private persistent storage. Locally defaults to `.data/roamly.sqlite`. |

Roamly sends account sign-in codes through Gmail SMTP over TLS. With Gmail and the public origin configured, staff can email a package quotation or booking confirmation from the enquiry. Staff can also share the quote through WhatsApp and mark it sent. [Google App Passwords](https://support.google.com/accounts/answer/185833)

Configured providers appear in **Your trips** on eligible NPR bookings. Khalti, eSewa and Fonepay open hosted sandbox checkout. Roamly verifies status, the merchant order and the booking amount with the provider before recording a test receipt. A booking has one active sandbox payment attempt. Test payments are separate from real revenue and agency settlement.

[Khalti Web Checkout](https://docs.khalti.com/khalti-epayment/) · [eSewa ePay v2](https://developer.esewa.com.np/pages/Epay) · [Fonepay Checkout merchant onboarding](https://fonepay.com/faqs)

## Provision the workspaces

Create individual accounts against the same SQLite file the app uses. Each command displays a generated password once.

```sh
npm run admin:create -- admin@your-agency.example "Agency Administrator"
npm run staff:create -- team@your-agency.example "Agency Staff"
npm run agent:create -- agent@your-agency.example "Travel Agent"
```

- **Admin** uses `/admin/sign-in` and has booking confirmation, booking management and site publishing permissions.
- **Agency staff** uses `/staff/sign-in` and can work the team enquiry and request queues. Grant booking confirmation with `npm run staff:booking-access -- email grant`, booking management with `npm run staff:booking-management -- email grant`, and publishing with `npm run staff:site-access -- email grant`. Use `revoke` to remove a grant.
- **Agents** use the agency sign-in and see their assigned package records.
- **Travellers** use `/account`. The first verified sign-in creates an account linked to enquiries and bookings made with that email address.

Use `npm run staff:reset -- email` to rotate a workspace password and invalidate active sessions. Use `npm run staff:disable -- email` to revoke access while preserving activity history.

## Operate bookings

For a package, submit an enquiry or create one in the workspace. Record initial contact, finalize and send a quote, then capture the traveller's response. Verify availability and confirm the booking. The booking and voucher appear in the traveller account.

For **Flights**, **Hotels** and **Vehicle rentals**, go to **Bookable inventory** in the staff workspace and publish seats, rooms or vehicles the agency has verified and is authorized to sell. Use one listing per independently managed pool of inventory and keep its availability current with the supplier. Enter times in Nepal local time. Flights use one listing per flight and cabin, with each leg counted separately. Hotel prices are per room per night and rental prices are per vehicle per day.

Customers search, select an option, sign in and reserve. Roamly checks availability and price again before reserving capacity, then opens checkout. The checkout page shows configured sandbox payment methods or an availability message. Customers can reopen checkout for an existing reservation from **Your trips**. Staff can open the reservation from **Bookings** and cancel it to release capacity. Airline ticket issuance and supplier synchronization require supplier integrations. Historical rental requests can still be serviced through **Requests**.

Booking managers can record completed offline package payments or refunds and settle approved package agent commissions.

To enable private file exchange, set `ROAMLY_BOOKING_DOCUMENTS=enabled` after agreeing access and retention with the agency. Booking managers can upload one agency-issued invoice PDF and open a request for one traveller PDF per booking. Each file can be up to 768 KB. Booking managers and the traveller who owns the booking can access the files. Files are stored in SQLite and included in backups.

## Publish agency content

Admins and authorized staff can open **Site content** to edit travel packages, maintain legacy rental records, publish homepage banners or promotions, add traveller reviews, and update policy pages. Choose an entry from the list, make changes in the form and save. Use **Visibility** to show or hide an entry. For a new package, add itinerary stops and choose a cover and optional gallery photos from **Photo library**. Photos can be uploaded directly as JPEG, PNG or WebP files up to 4 MB.

Publish agency-approved rates, offers, policies and reviews. Newsletter signup stores consent. Sending campaigns requires a mailing and unsubscribe process.

## Deploy and verify

From the deployed project directory, set `ROAMLY_DB_PATH` to the running app's absolute SQLite path in `.env.local` or your production environment, then run:

```sh
npm run db:seed:production
```

Rerunning the command preserves existing listings and bookings, including staff edits and unpublished entries. It inserts missing departures for the next 60 days. New hotel and rental listings get a one-year availability window.

1. Configure the HTTPS host, a persistent private SQLite location and the integrations above. Run the production seed command and provision the named accounts.
2. Run `npm run lint`, `npm run build` and `npm run start`. Keep the database outside the app’s build output and public directory.
3. Verify Gmail delivery and both workspace logins. On the test deployment, publish test inventory, make an NPR reservation, and complete checkout with each configured provider’s test wallet. Check the receipt in **Your trips** and the sandbox status in **Bookings**.
4. Run `npm run db:backup -- /absolute/private/path/roamly-backup.sqlite` to create a verified SQLite snapshot. Test recovery against a separate database before replacing an active file.
