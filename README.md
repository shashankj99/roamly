# Roamly

Roamly is a travel booking demo and operations portal. The public demo supports self-service search, checkout and confirmation.

## Local development

Use Node.js 24 or later.

```sh
npm ci
npm run dev
```

Open [Roamly in your browser](http://localhost:3000). Use `npm run dev -- --webpack` if the development environment prevents Turbopack’s CSS worker from starting.

## Customer booking demo

The public Flights, Hotels, Vehicle rentals, Packages and Services pages use local sample inventory. Open a service, search dates and group size, select a result, then confirm with the prefilled sample contact details. **Your trips** reopens confirmations from the same browser for 30 days. Demo availability and confirmations are stored in SQLite. Checkout simulates payment and sends no emails, charges or requests to suppliers.

The sample visa flow demonstrates reserving an appointment. Travel cover demonstrates plan selection. Neither creates an application or an insurance policy. The existing staff workspace tracks agency records separately from demo bookings.

## SQLite

Package enquiries use the built-in `node:sqlite` driver. The first database access creates and migrates `.data/roamly.sqlite`. The `.data/` directory is ignored by Git.

For deployment, set `ROAMLY_DB_PATH` to an absolute file path on persistent local storage outside the public directory and deployment output. Give the Node process read and write access to the database and its directory.

## Staff workspace

Create a named staff account on the same machine and against the same database the app uses.

```sh
npm run staff:create -- staff@example.com "Staff Name"
```

Save the generated password. The command displays it once. Open [Staff sign-in](http://localhost:3000/staff/sign-in) to review the shared package enquiry queue. For a custom database path, set the same `ROAMLY_DB_PATH` for the command and the application. Staff sessions use HTTPS in production.

Run `npm run staff:disable -- staff@example.com` to revoke staff access and invalidate existing sessions while preserving activity history.

Grant booking confirmation access to designated staff with `npm run staff:booking-access -- staff@example.com grant`. Use `revoke` to remove that permission. Staff can confirm from the full quotation on a pending enquiry after verifying availability.

Active staff can open **Bookings** to search confirmed package bookings and review the original quotation and enquiry activity.

In the staff sidebar, expand **Enquiries** and choose **Create New Enquiry** to log a package request received by phone, email, or WhatsApp. The traveller’s email is required for quote acceptance. The enquiry enters the shared queue as **New enquiry**, with the source and the staff member who logged it recorded in the detail view.

## Public site and request inbox

Use **Requests** in the staff workspace for contact and vehicle rental enquiries. Staff can mark contact enquiries handled and record rental quotes after checking availability and sharing the terms with the traveller. A staff member with booking confirmation access can confirm the rental after the traveller accepts. Keep the provider terms, fees, inclusions and deposit information together in the recorded quote.

Set `ROAMLY_CONTACT_EMAIL` and `ROAMLY_WHATSAPP` (an international number with country code) before building to show the corresponding public contact links. Newsletter signups are stored with their consent timestamp. A campaign sender and unsubscribe workflow must be configured before any marketing mail is sent.

An operator with access to the application database can run `npm run site:content -- path/to/content.json` to add or update homepage and rental listings. Use the same `ROAMLY_DB_PATH` as the application. Changes are keyed by slug. Set `published` to `false` to unpublish a listing, and use one published banner at a time.

- `campaigns` is an array of objects with `slug`, `kind` (`banner`, `promotion`, or `testimonial`), `heading`, `body`, and `published`. Promotions and banners can include `href` and `label`. Use an internal path such as `/packages`. Publish only approved offers and reviews.
- `rentalOffers` is an array of objects with `slug`, `provider`, `vehicle`, `seats`, `pickup`, `dropoff`, `currency` (`NPR` or `USD`), `dailyMinor`, `terms`, and `published`. Use whole minor units for the daily rate. The agency verifies availability for every request.
- `packages` is an array of objects with `slug`, `title`, `place`, `region` (`nepal` or `international`), `style`, `days`, `price` (whole USD per person), `image`, `imageAlt`, `summary`, `itinerary` (objects with `days`, `title`, and `description`), `accommodation`, `inclusions` and `exclusions` (arrays of strings), `terms`, `published`, and `featured`. Optional fields are `nextDeparture` (`YYYY-MM-DD`) and `gallery` (objects with `image` and `alt`). Photos use local `/travel/` paths. To remove a listing from public discovery, submit its `slug` with `published: false`.

- `policies` is an array of entries with a `slug` matching `privacy-policy`, `terms-and-conditions`, or `cancellation-and-refund-policy`, and a `body` containing the approved copy.

Publish the approved policies and replace the sample package catalogue before launch. Use a persistent SQLite volume and test backup and restore on the deployment host.

## Booking management

Run `npm run staff:booking-management -- staff@example.com grant` for authorised booking managers. This permission allows assignment, recording offline quote acceptance, declining requests awaiting confirmation, cancelling confirmed package bookings, and recording completed offline payments and refunds. Use `revoke` to remove access. Confirmation has its own permission.

Booked prices and payment records retain the quoted currency. Record only completed transactions. The ledger records payments and refunds made through existing agency channels. It uses the booking price as the maximum net amount received and prevents refunds above the recorded net amount. Payment totals and outstanding balances on the dashboard apply to package bookings. Monthly net payments group transactions by their recorded date and currency.

## Traveller accounts

Provide `RESEND_API_KEY`, `ROAMLY_AUTH_EMAIL_FROM` (a verified sender), and a random `ROAMLY_ACCOUNT_CODE_SECRET` of at least 32 characters. Keep the key and secret server-side. The customer account uses the [Resend email API](https://resend.com/docs/api-reference/emails/send-email) to deliver one-time codes. Customers use the same email they provided for their requests and bookings.

Verified customers can edit their display name, see their trips and rentals, review package payment history, and download confirmed booking vouchers. Agency invoice issuance, passenger-document access and retention, online payments, agent role boundaries and commissions still require business rules or production integrations.
