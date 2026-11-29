# Roamly

Roamly is a travel agency website and operations portal. The public site includes package discovery, itineraries, and package enquiries.

## Local development

Use Node.js 24 or later.

```sh
npm ci
npm run dev
```

Open [Roamly in your browser](http://localhost:3000). Use `npm run dev -- --webpack` if the development environment prevents Turbopack’s CSS worker from starting.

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
