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
