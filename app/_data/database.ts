import "server-only";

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

  const connection = new DatabaseSync(path, { timeout: 1000 });
  try {
    migrate(connection);
    database = connection;
    return connection;
  } catch (error) {
    connection.close();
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
