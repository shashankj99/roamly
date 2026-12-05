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
  `
    ALTER TABLE staff_users ADD COLUMN can_manage_site INTEGER NOT NULL DEFAULT 0 CHECK (can_manage_site IN (0, 1));
    ALTER TABLE staff_users ADD COLUMN is_agent INTEGER NOT NULL DEFAULT 0 CHECK (is_agent IN (0, 1));
  `,
  `
    CREATE TABLE booking_documents (
      booking_reference TEXT NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('invoice', 'traveller-document')),
      contents BLOB NOT NULL CHECK (length(contents) BETWEEN 5 AND 786432),
      updated_at TEXT NOT NULL,
      staff_id INTEGER REFERENCES staff_users (id),
      customer_id INTEGER REFERENCES customer_users (id),
      CHECK ((kind = 'invoice' AND staff_id IS NOT NULL AND customer_id IS NULL)
        OR (kind = 'traveller-document' AND staff_id IS NULL AND customer_id IS NOT NULL)),
      PRIMARY KEY (booking_reference, kind)
    ) STRICT;
    CREATE TABLE booking_document_requests (
      booking_reference TEXT PRIMARY KEY,
      staff_id INTEGER NOT NULL REFERENCES staff_users (id),
      requested_at TEXT NOT NULL
    ) STRICT;
  `,
  `
    CREATE TABLE booking_commissions (
      enquiry_id INTEGER PRIMARY KEY REFERENCES package_bookings (enquiry_id),
      agent_id INTEGER NOT NULL REFERENCES staff_users (id),
      amount_minor INTEGER NOT NULL CHECK (amount_minor BETWEEN 1 AND 99999999999),
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'void')),
      recorded_by INTEGER NOT NULL REFERENCES staff_users (id),
      recorded_at TEXT NOT NULL,
      settled_by INTEGER REFERENCES staff_users (id),
      settled_at TEXT,
      note TEXT NOT NULL,
      settlement_note TEXT
    ) STRICT;
  `,
  `
    ALTER TABLE staff_users ADD COLUMN is_admin INTEGER NOT NULL DEFAULT 0 CHECK (is_admin IN (0, 1));
    UPDATE rental_offers SET published = 0 WHERE slug IN ('preview-valley-compact', 'preview-himalayan-suv');
  `,
  `
    CREATE TABLE khalti_checkouts (
      id TEXT PRIMARY KEY,
      booking_reference TEXT NOT NULL,
      amount_minor INTEGER NOT NULL CHECK (amount_minor BETWEEN 1000 AND 99999999999),
      state TEXT NOT NULL CHECK (state IN ('creating', 'open', 'completed', 'closed', 'review')),
      pidx TEXT UNIQUE,
      payment_url TEXT,
      transaction_id TEXT UNIQUE,
      provider_status TEXT,
      created_at INTEGER NOT NULL,
      CHECK ((pidx IS NULL) = (payment_url IS NULL)),
      CHECK (state != 'completed' OR transaction_id IS NOT NULL)
    ) STRICT;
    CREATE UNIQUE INDEX khalti_checkout_active ON khalti_checkouts (booking_reference)
      WHERE state IN ('creating', 'open', 'completed', 'review');
    CREATE INDEX khalti_checkout_booking ON khalti_checkouts (booking_reference, created_at DESC);
  `,
  `
    ALTER TABLE rental_offers ADD COLUMN rate_on_request INTEGER NOT NULL DEFAULT 0 CHECK (rate_on_request IN (0, 1));
    ALTER TABLE rental_requests ADD COLUMN rate_on_request INTEGER NOT NULL DEFAULT 0 CHECK (rate_on_request IN (0, 1));
  `,
  `
    CREATE TABLE site_photos (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      contents BLOB NOT NULL,
      uploaded_at TEXT NOT NULL
    ) STRICT;
  `,
  `
    ALTER TABLE khalti_checkouts ADD COLUMN gateway TEXT NOT NULL DEFAULT 'khalti' CHECK (gateway IN ('khalti', 'esewa', 'fonepay'));
  `,
  `
    CREATE TABLE direct_inventory (
      id INTEGER PRIMARY KEY,
      service TEXT NOT NULL CHECK (service IN ('flights', 'hotels', 'rentals')),
      name TEXT NOT NULL,
      provider TEXT NOT NULL,
      origin TEXT NOT NULL,
      destination TEXT NOT NULL,
      starts_at TEXT NOT NULL,
      ends_at TEXT NOT NULL CHECK (ends_at > starts_at),
      variant TEXT NOT NULL,
      capacity INTEGER NOT NULL CHECK (capacity BETWEEN 1 AND 1000),
      occupancy INTEGER NOT NULL CHECK (occupancy BETWEEN 1 AND 70),
      unit_minor INTEGER NOT NULL CHECK (unit_minor BETWEEN 1000 AND 99999999999),
      terms TEXT NOT NULL,
      published INTEGER NOT NULL CHECK (published IN (0, 1))
    ) STRICT;
    CREATE INDEX direct_inventory_search ON direct_inventory (service, published, starts_at, ends_at);
    CREATE TABLE direct_bookings (
      reference TEXT PRIMARY KEY,
      email TEXT NOT NULL,
      contact_name TEXT NOT NULL,
      service TEXT NOT NULL,
      title TEXT NOT NULL,
      summary TEXT NOT NULL,
      starts_at TEXT NOT NULL,
      ends_at TEXT NOT NULL,
      travellers INTEGER NOT NULL CHECK (travellers > 0),
      total_minor INTEGER NOT NULL CHECK (total_minor BETWEEN 1000 AND 99999999999),
      status TEXT NOT NULL CHECK (status IN ('confirmed', 'cancelled')),
      created_at TEXT NOT NULL,
      terms TEXT NOT NULL,
      submission_id TEXT NOT NULL UNIQUE,
      cancelled_by INTEGER REFERENCES staff_users (id),
      cancelled_at TEXT
    ) STRICT;
    CREATE INDEX direct_bookings_customer ON direct_bookings (email, starts_at);
    CREATE TABLE direct_allocations (
      booking_reference TEXT NOT NULL REFERENCES direct_bookings (reference),
      inventory_id INTEGER NOT NULL REFERENCES direct_inventory (id),
      starts_at TEXT NOT NULL,
      ends_at TEXT NOT NULL,
      units INTEGER NOT NULL CHECK (units > 0),
      PRIMARY KEY (booking_reference, inventory_id)
    ) STRICT;
    CREATE INDEX direct_allocations_inventory ON direct_allocations (inventory_id, starts_at, ends_at);
  `,
  `
    ALTER TABLE direct_inventory ADD COLUMN starter_key TEXT;
    CREATE UNIQUE INDEX direct_inventory_starter_key ON direct_inventory (starter_key);
    ALTER TABLE direct_bookings ADD COLUMN is_sample INTEGER NOT NULL DEFAULT 0 CHECK (is_sample IN (0, 1));
  `,
  `
    CREATE TABLE sabre_sandbox_runs (
      id TEXT PRIMARY KEY,
      staff_id INTEGER NOT NULL REFERENCES staff_users (id),
      mode TEXT NOT NULL CHECK (mode IN ('demo', 'cert')),
      service TEXT NOT NULL CHECK (service IN ('flights', 'hotels')),
      state TEXT NOT NULL CHECK (state IN ('searched', 'priced', 'booking', 'booked', 'cancelling', 'cancelled')),
      version INTEGER NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL,
      offers TEXT NOT NULL,
      quote TEXT,
      receipt TEXT
    ) STRICT;
    CREATE INDEX sabre_sandbox_runs_staff ON sabre_sandbox_runs (staff_id, mode, updated_at DESC);
  `,
  `
    ALTER TABLE sabre_sandbox_runs RENAME TO sabre_sandbox_staff_runs;
    CREATE TABLE sabre_sandbox_runs (
      id TEXT PRIMARY KEY,
      staff_id INTEGER REFERENCES staff_users (id),
      customer_id INTEGER REFERENCES customer_users (id),
      mode TEXT NOT NULL CHECK (mode IN ('demo', 'cert')),
      service TEXT NOT NULL CHECK (service IN ('flights', 'hotels')),
      state TEXT NOT NULL CHECK (state IN ('searched', 'priced', 'booking', 'booked', 'cancelling', 'cancelled')),
      version INTEGER NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL,
      offers TEXT NOT NULL,
      quote TEXT,
      receipt TEXT,
      summary TEXT,
      CHECK ((staff_id IS NULL) <> (customer_id IS NULL))
    ) STRICT;
    INSERT INTO sabre_sandbox_runs (id, staff_id, mode, service, state, version, updated_at, expires_at, offers, quote, receipt)
      SELECT id, staff_id, mode, service, state, version, updated_at, expires_at, offers, quote, receipt
      FROM sabre_sandbox_staff_runs;
    DROP TABLE sabre_sandbox_staff_runs;
    CREATE INDEX sabre_sandbox_runs_staff ON sabre_sandbox_runs (staff_id, mode, updated_at DESC);
    CREATE INDEX sabre_sandbox_runs_customer ON sabre_sandbox_runs (customer_id, updated_at DESC);
  `,
];

let database: DatabaseSync | undefined;

export function getDatabase() {
  if (database) return database;

  const path = resolve(/* turbopackIgnore: true */ process.env.ROAMLY_DB_PATH || ".data/roamly.sqlite");
  const publicPath = resolve("public");
  if (path === publicPath || path.startsWith(publicPath + sep)) {
    throw new Error("The Roamly database must be outside the public directory.");
  }

  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  closeSync(openSync(/* turbopackIgnore: true */ path, "a", 0o600));

  const connection = new DatabaseSync(path, { timeout: 1000, enableForeignKeyConstraints: true });
  try {
    connection.exec("PRAGMA secure_delete = ON");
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
