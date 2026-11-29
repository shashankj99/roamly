# Roamly system architecture

## Release decision

**SQLite is the database for this release.** The public site, customer accounts, and staff and admin portals will operate on shared business records. Multi-provider vehicle rentals belong in the same system. A supplier-facing portal remains optional for a later phase, with agency staff managing provider records in the interim as the current planning baseline.

## SQLite implementation

Package enquiries use the built-in `node:sqlite` driver on Node.js 24 or later. The database defaults to `.data/roamly.sqlite`. Set `ROAMLY_DB_PATH` to a file on persistent local storage for deployment. The server applies versioned schema migrations in a transaction when it first opens the file. A unique submission ID allows an identical retry to return the original reference.

## Staff access

Staff accounts are provisioned from the CLI. SQLite stores password hashes, session token hashes, and contact activity. Staff cookies expire after eight hours and staff account revocation takes effect on subsequent requests. The package enquiry status and staff activity are written in one transaction.

## Deployment and data boundaries

- Start with a single application deployment that owns a SQLite database on persistent local storage. The file must survive restart and deployment. Hosting selection must support that layout. Keep the database and its sidecar files outside public assets and source control.
- Access SQLite through the server runtime. Authorize actions and records there, including staff assignments and customer document access. Use the database for document metadata and access relationships. Choose private file storage for the actual uploads when the hosting plan is settled.
- Keep writes short and use transactions for coordinated changes such as a booking transition and its history entry. SQLite serializes writers. If WAL is selected, validate it on the same host and volume, establish busy handling, and verify the SQLite runtime includes current WAL fixes before enabling it.
- Back up the live database through a SQLite-aware backup mechanism and test restore on a separate environment. Establish recovery targets and cover any separate private document store in the backup plan.

References. [Appropriate uses for SQLite](https://www.sqlite.org/whentouse.html), [SQLite write-ahead logging](https://sqlite.org/wal.html), [SQLite online backup](https://www.sqlite.org/backup.html).

## Business records and open decisions

- A provider's rental offer carries its own rate basis, terms, and fulfilment details. A confirmed rental should preserve the agreed provider, offer, and quote terms so later listing edits do not change the historical booking.
- Booking, payment, and provider availability are distinct concerns. The data model for enquiries, quotes, and bookings is open. The application should represent an enquiry or rental request accurately while confirmation is pending.
- The production host, authentication for other portals, document storage, messaging and payment integrations, and the agency's rental confirmation rules remain to be decided before their implementation.
