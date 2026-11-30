import { closeSync, mkdirSync, openSync } from "node:fs";
import { dirname, resolve, sep } from "node:path";
import { DatabaseSync } from "node:sqlite";

const migrations = [
  `
    CREATE TABLE package_enquiries (
      id INTEGER PRIMARY KEY,
      reference TEXT NOT NULL UNIQUE,
      submission_id TEXT NOT NULL UNIQUE,
      package_slug TEXT NOT NULL,
      contact_name TEXT NOT NULL,
      contact_email TEXT NOT NULL,
      preferred_date TEXT,
      traveller_count INTEGER NOT NULL CHECK (traveller_count BETWEEN 1 AND 99),
      message TEXT,
      source TEXT NOT NULL DEFAULT 'website',
      status TEXT NOT NULL DEFAULT 'new_enquiry',
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    ) STRICT;
  `,
  `
    CREATE TABLE staff_users (
      id INTEGER PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      password_salt TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      failed_attempts INTEGER NOT NULL DEFAULT 0,
      last_failed_at INTEGER NOT NULL DEFAULT 0,
      disabled_at INTEGER
    ) STRICT;

    CREATE TABLE staff_sessions (
      token_hash TEXT PRIMARY KEY,
      staff_id INTEGER NOT NULL REFERENCES staff_users (id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL
    ) STRICT;

    CREATE TABLE package_enquiry_events (
      id INTEGER PRIMARY KEY,
      enquiry_id INTEGER NOT NULL REFERENCES package_enquiries (id),
      staff_id INTEGER NOT NULL REFERENCES staff_users (id),
      status TEXT NOT NULL,
      note TEXT,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    ) STRICT;

    CREATE INDEX staff_sessions_expiry_idx ON staff_sessions (expires_at);
    CREATE INDEX package_enquiry_events_enquiry_idx ON package_enquiry_events (enquiry_id);
    CREATE INDEX package_enquiries_queue_idx ON package_enquiries (created_at DESC, id DESC);
  `,
  `
    CREATE TABLE package_quotes (
      enquiry_id INTEGER PRIMARY KEY REFERENCES package_enquiries (id),
      reference TEXT NOT NULL UNIQUE,
      package_title TEXT NOT NULL,
      departure TEXT NOT NULL,
      return_date TEXT NOT NULL CHECK (return_date >= departure),
      valid_until TEXT NOT NULL CHECK (valid_until <= departure),
      traveller_count INTEGER NOT NULL CHECK (traveller_count BETWEEN 1 AND 99),
      currency TEXT NOT NULL CHECK (currency IN ('USD', 'NPR')),
      total_minor INTEGER NOT NULL CHECK (total_minor BETWEEN 1 AND 99999999999),
      inclusions TEXT NOT NULL,
      terms TEXT NOT NULL,
      revision INTEGER NOT NULL DEFAULT 1,
      token TEXT UNIQUE,
      issued_at TEXT,
      shared_at TEXT,
      updated_by INTEGER NOT NULL REFERENCES staff_users (id),
      updated_at TEXT NOT NULL,
      CHECK ((token IS NULL AND issued_at IS NULL AND shared_at IS NULL)
        OR (token IS NOT NULL AND issued_at IS NOT NULL))
    ) STRICT;
  `,
  `ALTER TABLE package_quotes ADD COLUMN accepted_at TEXT CHECK (accepted_at IS NULL OR shared_at IS NOT NULL);`,
  `
    ALTER TABLE staff_users ADD COLUMN can_confirm_bookings INTEGER NOT NULL DEFAULT 0 CHECK (can_confirm_bookings IN (0, 1));

    CREATE TABLE package_bookings (
      enquiry_id INTEGER PRIMARY KEY REFERENCES package_quotes (enquiry_id),
      reference TEXT NOT NULL UNIQUE,
      confirmed_by INTEGER NOT NULL REFERENCES staff_users (id),
      confirmed_at TEXT NOT NULL
    ) STRICT;
  `,
  `ALTER TABLE package_enquiries ADD COLUMN created_by_staff_id INTEGER REFERENCES staff_users (id);`,
  `
    CREATE TABLE contact_requests (
      id INTEGER PRIMARY KEY,
      reference TEXT NOT NULL UNIQUE,
      submission_id TEXT NOT NULL UNIQUE,
      topic TEXT NOT NULL,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL,
      handled_by INTEGER REFERENCES staff_users (id),
      handled_at TEXT
    ) STRICT;
    CREATE TABLE newsletter_subscriptions (
      email TEXT PRIMARY KEY,
      consented_at TEXT NOT NULL
    ) STRICT;
    CREATE TABLE site_campaigns (
      slug TEXT PRIMARY KEY,
      kind TEXT NOT NULL CHECK (kind IN ('banner', 'promotion', 'testimonial')),
      heading TEXT NOT NULL,
      body TEXT NOT NULL,
      label TEXT,
      href TEXT,
      published INTEGER NOT NULL CHECK (published IN (0, 1))
    ) STRICT;
  `,
  `
    CREATE TABLE rental_offers (
      slug TEXT PRIMARY KEY,
      provider TEXT NOT NULL,
      vehicle TEXT NOT NULL,
      seats INTEGER NOT NULL CHECK (seats BETWEEN 1 AND 70),
      pickup TEXT NOT NULL,
      dropoff TEXT NOT NULL,
      currency TEXT NOT NULL CHECK (currency IN ('NPR', 'USD')),
      daily_minor INTEGER NOT NULL CHECK (daily_minor BETWEEN 1 AND 99999999999),
      terms TEXT NOT NULL,
      published INTEGER NOT NULL CHECK (published IN (0, 1))
    ) STRICT;
    CREATE TABLE rental_requests (
      id INTEGER PRIMARY KEY,
      reference TEXT NOT NULL UNIQUE,
      submission_id TEXT NOT NULL UNIQUE,
      offer_slug TEXT NOT NULL REFERENCES rental_offers (slug),
      provider TEXT NOT NULL,
      vehicle TEXT NOT NULL,
      pickup TEXT NOT NULL,
      dropoff TEXT NOT NULL,
      currency TEXT NOT NULL CHECK (currency IN ('NPR', 'USD')),
      daily_minor INTEGER NOT NULL,
      terms TEXT NOT NULL,
      starts_at TEXT NOT NULL,
      ends_at TEXT NOT NULL CHECK (ends_at > starts_at),
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('requested', 'quoted', 'confirmed', 'closed')),
      quote_minor INTEGER,
      quote_terms TEXT,
      booking_reference TEXT UNIQUE
    ) STRICT;
    CREATE TABLE rental_request_events (
      id INTEGER PRIMARY KEY,
      request_id INTEGER NOT NULL REFERENCES rental_requests (id),
      staff_id INTEGER NOT NULL REFERENCES staff_users (id),
      status TEXT NOT NULL,
      note TEXT,
      created_at TEXT NOT NULL
    ) STRICT;
    CREATE INDEX rental_request_events_request_idx ON rental_request_events (request_id, id DESC);
  `,
  `
    ALTER TABLE staff_users ADD COLUMN can_manage_bookings INTEGER NOT NULL DEFAULT 0 CHECK (can_manage_bookings IN (0, 1));
    CREATE TABLE booking_payments (
      id INTEGER PRIMARY KEY,
      enquiry_id INTEGER NOT NULL REFERENCES package_bookings (enquiry_id),
      entry_id TEXT NOT NULL UNIQUE,
      kind TEXT NOT NULL CHECK (kind IN ('payment', 'refund')),
      amount_minor INTEGER NOT NULL CHECK (amount_minor BETWEEN 1 AND 99999999999),
      method TEXT NOT NULL,
      occurred_on TEXT NOT NULL,
      staff_id INTEGER NOT NULL REFERENCES staff_users (id),
      recorded_at TEXT NOT NULL
    ) STRICT;
    CREATE INDEX booking_payments_enquiry_idx ON booking_payments (enquiry_id, occurred_on DESC, id DESC);
  `,
  `
    CREATE TABLE customer_users (
      id INTEGER PRIMARY KEY,
      email TEXT NOT NULL COLLATE NOCASE UNIQUE,
      name TEXT,
      created_at TEXT NOT NULL
    ) STRICT;
    CREATE TABLE customer_sessions (
      token_hash TEXT PRIMARY KEY,
      customer_id INTEGER NOT NULL REFERENCES customer_users (id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL
    ) STRICT;
    CREATE TABLE customer_sign_in_codes (
      email TEXT PRIMARY KEY,
      code_hash TEXT NOT NULL,
      sent_at INTEGER NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0
    ) STRICT;
    CREATE TABLE customer_mail_limits (
      bucket INTEGER PRIMARY KEY,
      sent INTEGER NOT NULL
    ) STRICT;
    CREATE INDEX customer_sessions_expiry_idx ON customer_sessions (expires_at);
    CREATE INDEX package_enquiries_email_idx ON package_enquiries (lower(contact_email));
    CREATE INDEX rental_requests_email_idx ON rental_requests (email);
  `,
  `
    ALTER TABLE package_enquiries ADD COLUMN assigned_staff_id INTEGER REFERENCES staff_users (id);
    CREATE INDEX package_enquiries_assigned_idx ON package_enquiries (assigned_staff_id);
  `,
  `
    CREATE TABLE site_packages (
      slug TEXT PRIMARY KEY,
      content TEXT,
      published INTEGER NOT NULL CHECK (published IN (0, 1)),
      featured INTEGER NOT NULL CHECK (featured IN (0, 1)),
      CHECK (published = 0 OR content IS NOT NULL)
    ) STRICT;
  `,
  `
    CREATE TABLE site_policies (
      slug TEXT PRIMARY KEY CHECK (slug IN ('privacy-policy', 'terms-and-conditions', 'cancellation-and-refund-policy')),
      body TEXT NOT NULL
    ) STRICT;
  `,
  `
    CREATE TABLE demo_bookings (
      id INTEGER PRIMARY KEY,
      submission_id TEXT NOT NULL UNIQUE,
      receipt TEXT NOT NULL UNIQUE,
      reference TEXT NOT NULL UNIQUE,
      browser_hash TEXT NOT NULL,
      service TEXT NOT NULL,
      offer_id TEXT NOT NULL,
      selection TEXT NOT NULL,
      title TEXT NOT NULL,
      provider TEXT NOT NULL,
      route TEXT NOT NULL,
      schedule TEXT NOT NULL,
      details TEXT NOT NULL,
      total_minor INTEGER NOT NULL CHECK (total_minor > 0),
      currency TEXT NOT NULL CHECK (currency IN ('NPR', 'USD')),
      contact_name TEXT NOT NULL,
      contact_email TEXT NOT NULL,
      created_at TEXT NOT NULL
    ) STRICT;
    CREATE INDEX demo_bookings_browser_idx ON demo_bookings (browser_hash, id DESC);
    CREATE TABLE demo_allocations (
      booking_id INTEGER NOT NULL REFERENCES demo_bookings (id) ON DELETE CASCADE,
      inventory TEXT NOT NULL,
      day TEXT NOT NULL,
      units INTEGER NOT NULL CHECK (units > 0),
      PRIMARY KEY (booking_id, inventory, day)
    ) STRICT;
    CREATE INDEX demo_allocations_inventory_idx ON demo_allocations (inventory, day);
  `,
];

let database: DatabaseSync | undefined;

export function getDatabase() {
  if (database) return database;

  const path = resolve(process.env.ROAMLY_DB_PATH || ".data/roamly.sqlite");
  const publicPath = resolve("public");
  if (path === publicPath || path.startsWith(publicPath + sep)) {
    throw new Error("The Roamly database must be outside the public directory.");
  }

  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  closeSync(openSync(path, "a", 0o600));

  const connection = new DatabaseSync(path, { timeout: 1000, enableForeignKeyConstraints: true });
  try {
    migrate(connection);
    database = connection;
    return connection;
  } catch (error) {
    connection.close();
    throw error;
  }
}

export function writeTransaction<T>(work: (connection: DatabaseSync) => T): T {
  const connection = getDatabase();
  connection.exec("BEGIN IMMEDIATE");
  try {
    const result = work(connection);
    connection.exec("COMMIT");
    return result;
  } catch (error) {
    if (connection.isTransaction) connection.exec("ROLLBACK");
    throw error;
  }
}

function migrate(connection: DatabaseSync) {
  connection.exec("BEGIN IMMEDIATE");
  try {
    const version = Number(connection.prepare("PRAGMA user_version").get()?.user_version);
    if (!Number.isInteger(version) || version < 0 || version > migrations.length) {
      throw new Error("Unsupported Roamly database version.");
    }

    for (let index = version; index < migrations.length; index += 1) {
      connection.exec(migrations[index]);
      connection.exec(`PRAGMA user_version = ${index + 1}`);
    }
    connection.exec("COMMIT");
  } catch (error) {
    if (connection.isTransaction) connection.exec("ROLLBACK");
    throw error;
  }
}
