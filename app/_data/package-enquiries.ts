import "server-only";

import { randomBytes } from "node:crypto";
import { getDatabase } from "./database";

type PackageEnquiry = {
  submissionId: string;
  packageSlug: string;
  name: string;
  email: string;
  preferredDate: string | null;
  travellers: number;
  message: string | null;
};

export function savePackageEnquiry(enquiry: PackageEnquiry): string | null {
  const database = getDatabase();
  const reference = `ENQ-${randomBytes(8).toString("hex").toUpperCase()}`;
  const fields = [
    enquiry.submissionId,
    enquiry.packageSlug,
    enquiry.name,
    enquiry.email,
    enquiry.preferredDate,
    enquiry.travellers,
    enquiry.message,
  ];

  const inserted = database.prepare(`
    INSERT INTO package_enquiries (
      reference, submission_id, package_slug, contact_name, contact_email,
      preferred_date, traveller_count, message
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (submission_id) DO NOTHING
    RETURNING reference
  `).get(reference, ...fields);
  if (inserted) return reference;

  // Return the original reference for a retry with the same details.
  const existing = database.prepare(`
    SELECT reference FROM package_enquiries
    WHERE submission_id = ? AND package_slug = ? AND contact_name = ? AND contact_email = ?
      AND preferred_date IS ? AND traveller_count = ? AND message IS ?
  `).get(...fields);

  return typeof existing?.reference === "string" ? existing.reference : null;
}

export function hasPackageEnquiry(packageSlug: string, reference: string): boolean {
  return getDatabase().prepare(`
    SELECT 1 FROM package_enquiries WHERE package_slug = ? AND reference = ?
  `).get(packageSlug, reference) !== undefined;
}
