import "server-only";

import { randomBytes, randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import type { QuoteCurrency } from "@/app/_components/quote-terms";
import { isBookingReference } from "./booking-documents";
import { getCustomer } from "./customer-account";
import { getDatabase, writeTransaction } from "./database";
import { agencySiteOrigin } from "./site-settings";
import { availableGateways, esewaFields, fonepayUrl, gatewayAvailable, gatewayNames, readGatewayStatus, validGatewayReturn, type Gateway } from "./sandbox-gateways";

const minAmount = 1000;
const attemptGraceMs = 60_000;
const validPidx = /^[A-Za-z0-9_-]{8,128}$/;
const gatewayOrigin = "https://test-pay.khalti.com";

type CheckoutState = "creating" | "open" | "completed" | "closed" | "review";
type Attempt = {
  id: string; booking_reference: string; amount_minor: number; state: CheckoutState;
  pidx: string | null; payment_url: string | null; transaction_id: string | null;
  provider_status: string | null; created_at: number; gateway: Gateway;
};
type Booking = { title: string; status: string; currency: QuoteCurrency; balance: number; is_sample?: number };

function configuration() {
  const secret = process.env.KHALTI_SANDBOX_SECRET_KEY?.trim();
  const origin = agencySiteOrigin();
  return secret && origin ? { secret, origin } : null;
}

function readBooking(db: DatabaseSync, reference: string, email: string) {
  if (!isBookingReference(reference)) return null;
  if (reference.startsWith("BKG-")) {
    return db.prepare(`
      SELECT q.package_title AS title, e.status, q.currency, q.total_minor - COALESCE((
        SELECT SUM(CASE WHEN kind = 'payment' THEN amount_minor ELSE -amount_minor END)
        FROM booking_payments WHERE enquiry_id = e.id
      ), 0) AS balance
      FROM package_bookings b JOIN package_enquiries e ON e.id = b.enquiry_id
      JOIN package_quotes q ON q.enquiry_id = b.enquiry_id
      WHERE b.reference = ? AND lower(e.contact_email) = ?
    `).get(reference, email) as Booking | undefined;
  }

  if (reference.startsWith("DIR-")) return db.prepare(`
    SELECT title, status, 'NPR' AS currency, total_minor AS balance, is_sample FROM direct_bookings WHERE reference = ? AND email = ?
  `).get(reference, email) as Booking | undefined;

  return db.prepare(`
    SELECT vehicle AS title, status, currency, quote_minor AS balance FROM rental_requests
    WHERE booking_reference = ? AND lower(email) = ?
  `).get(reference, email) as Booking | undefined;
}

function activeAttempt(db: DatabaseSync, reference: string) {
  return db.prepare("SELECT * FROM khalti_checkouts WHERE booking_reference = ? AND state != 'closed'")
    .get(reference) as Attempt | undefined;
}

function isPayable(booking: Booking) {
  return booking.status === "confirmed" && booking.currency === "NPR" && booking.balance >= minAmount;
}

export async function readCustomerCheckout(reference: string) {
  const customer = await getCustomer();
  if (!customer) return null;
  const db = getDatabase();
  const booking = readBooking(db, reference, customer.email);
  if (!booking) return null;
  const attempt = activeAttempt(db, reference) ?? db.prepare(`
    SELECT * FROM khalti_checkouts WHERE booking_reference = ? ORDER BY created_at DESC, id DESC LIMIT 1
  `).get(reference) as Attempt | undefined;
  return { booking, attempt, available: availableGateways(), payable: isPayable(booking) };
}

async function callKhalti(path: "initiate" | "lookup", secret: string, body: object) {
  const response = await fetch(`https://dev.khalti.com/api/v2/epayment/${path}/`, {
    method: "POST",
    headers: { Authorization: `Key ${secret}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
  const data: Record<string, unknown> = await response.json();
  return { ok: response.ok, status: response.status, data };
}

export async function beginSandboxCheckout(reference: string, gateway: Gateway): Promise<{ url?: string; message?: string; reload?: boolean }> {
  const customer = await getCustomer();
  const config = configuration();
  if (!customer || !Object.hasOwn(gatewayNames, gateway) || !gatewayAvailable(gateway)) return { message: "Checkout is unavailable. Contact the travel team for payment options." };
  const reservation = writeTransaction((db) => {
    const booking = readBooking(db, reference, customer.email);
    if (!booking || !isPayable(booking)) return null;
    db.prepare(`
      UPDATE khalti_checkouts SET state = 'closed' WHERE booking_reference = ? AND state = 'creating' AND created_at < ?
    `).run(reference, Date.now() - attemptGraceMs);
    const existing = activeAttempt(db, reference);
    if (existing) return { existing };
    const id = gateway === "fonepay" ? randomBytes(12).toString("hex") : randomUUID();
    db.prepare(`
      INSERT INTO khalti_checkouts (id, booking_reference, amount_minor, state, created_at, gateway)
      VALUES (?, ?, ?, 'creating', ?, ?)
    `).run(id, reference, booking.balance, Date.now(), gateway);
    return { id, booking };
  });
  if (!reservation) return { message: "This booking has no balance eligible for this checkout." };
  if ("existing" in reservation) {
    const attempt = reservation.existing;
    if (!attempt) return { reload: true };
    if (attempt.state === "creating") return { message: "Checkout is being prepared. Try again shortly." };
    if (attempt.state !== "open" || !attempt.pidx || !attempt.payment_url || attempt.gateway !== gateway) return { reload: true };
    if (attempt.gateway !== "khalti" && attempt.provider_status === "Initiated") return { url: attempt.payment_url };
    const latest = await reconcileKhalti(attempt.pidx);
    if (latest?.state === "open" && latest.provider_status === "Initiated") return { url: attempt.payment_url };
    return { reload: true };
  }

  const { id, booking } = reservation;
  try {
    if (gateway !== "khalti") {
      const url = gateway === "fonepay" ? fonepayUrl(id, reference, booking.balance)
        : `/account/${reference}/checkout/esewa`;
      if (!url) throw new Error("Payment provider configuration");
      const saved = getDatabase().prepare(`
        UPDATE khalti_checkouts SET state = 'open', pidx = ?, payment_url = ?, provider_status = 'Initiated'
        WHERE id = ? AND state = 'creating'
      `).run(id, url, id);
      return saved.changes ? { url } : { reload: true };
    }
    if (!config) throw new Error("Khalti configuration");
    const { ok, data } = await callKhalti("initiate", config.secret, {
      return_url: `${config.origin}/account/payment-return`,
      website_url: config.origin,
      amount: booking.balance,
      purchase_order_id: id,
      purchase_order_name: `Roamly ${reference}`,
    });
    if (!ok || typeof data.pidx !== "string" || !validPidx.test(data.pidx) || typeof data.payment_url !== "string") {
      throw new Error("Invalid Khalti checkout response");
    }
    const url = new URL(data.payment_url);
    if (url.origin !== gatewayOrigin || url.username || url.password || url.searchParams.get("pidx") !== data.pidx) {
      throw new Error("Invalid Khalti payment URL");
    }
    const saved = getDatabase().prepare(`
      UPDATE khalti_checkouts SET state = 'open', pidx = ?, payment_url = ?, provider_status = 'Initiated'
      WHERE id = ? AND state = 'creating'
    `).run(data.pidx, url.toString(), id);
    return saved.changes ? { url: url.toString() } : { reload: true };
  } catch {
    getDatabase().prepare("UPDATE khalti_checkouts SET state = 'closed' WHERE id = ? AND state = 'creating'").run(id);
    return { message: `${gatewayNames[gateway]} could not open checkout. Try again shortly.` };
  }
}

export async function reconcileKhalti(pidx: string) {
  if (!validPidx.test(pidx)) return null;
  const db = getDatabase();
  const attempt = db.prepare("SELECT * FROM khalti_checkouts WHERE pidx = ? AND gateway = 'khalti'").get(pidx) as Attempt | undefined;
  if (!attempt) return null;
  const config = configuration();
  if (!config || attempt.state !== "open") return attempt;

  try {
    const { ok, status, data } = await callKhalti("lookup", config.secret, { pidx });
    if (data.pidx !== pidx || data.total_amount !== attempt.amount_minor) return attempt;
    const providerStatus = data.status;
    let state: CheckoutState = "open";
    let transactionId: string | null = null;
    if (ok && providerStatus === "Completed" && data.refunded === false) {
      if (typeof data.transaction_id !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(data.transaction_id)) return attempt;
      state = "completed";
      transactionId = data.transaction_id;
    } else if (status === 400 && (providerStatus === "Expired" || providerStatus === "User canceled")) {
      state = "closed";
    } else if (ok && (providerStatus === "Refunded" || providerStatus === "Partially refunded")) {
      state = "review";
    } else if (!ok || (providerStatus !== "Initiated" && providerStatus !== "Pending")) {
      return attempt;
    }

    return writeTransaction((db) => {
      if (transactionId && db.prepare("SELECT 1 FROM khalti_checkouts WHERE transaction_id = ? AND id != ?").get(transactionId, attempt.id)) {
        state = "review";
        transactionId = null;
      }
      db.prepare(`
        UPDATE khalti_checkouts SET state = ?, transaction_id = ?, provider_status = ?
        WHERE id = ? AND state = 'open' AND (provider_status != 'Pending' OR ? != 'Initiated')
      `).run(state, transactionId, String(providerStatus), attempt.id, String(providerStatus));
      return db.prepare("SELECT * FROM khalti_checkouts WHERE id = ?").get(attempt.id) as Attempt;
    });
  } catch {
    return attempt;
  }
}

export async function reconcileRedirectGateway(gateway: "esewa" | "fonepay", id: string, query?: URLSearchParams) {
  if (!/^[\da-f-]{24,36}$/.test(id)) return null;
  const attempt = getDatabase().prepare("SELECT * FROM khalti_checkouts WHERE id = ? AND gateway = ?").get(id, gateway) as Attempt | undefined;
  if (!attempt || (query && !validGatewayReturn(gateway, query, id, attempt.amount_minor))) return null;
  if (attempt.state !== "open") return attempt;
  const result = await readGatewayStatus(gateway, id, attempt.amount_minor);
  if (!result || (result.label === "NOT_FOUND" && !query && Date.now() - attempt.created_at < 15 * 60_000)) return attempt;
  const transaction = typeof result.transaction === "string" && /^[\w-]{1,120}$/.test(result.transaction)
    ? `${gateway}:${result.transaction}` : null;
  if (result.state === "completed" && !transaction) return attempt;
  return writeTransaction((db) => {
    const duplicate = transaction && db.prepare("SELECT 1 FROM khalti_checkouts WHERE transaction_id = ? AND id != ?").get(transaction, id);
    db.prepare(`
      UPDATE khalti_checkouts SET state = ?, transaction_id = ?, provider_status = ? WHERE id = ? AND state = 'open'
    `).run(duplicate ? "review" : result.state, duplicate || result.state !== "completed" ? null : transaction, result.label, id);
    return db.prepare("SELECT * FROM khalti_checkouts WHERE id = ?").get(id) as Attempt;
  });
}

export async function readEsewaForm(reference: string) {
  const checkout = await readCustomerCheckout(reference);
  const attempt = checkout?.attempt;
  if (!checkout?.payable || !attempt || attempt.gateway !== "esewa" || attempt.state !== "open" || attempt.provider_status !== "Initiated") return null;
  return esewaFields(attempt.id, attempt.amount_minor);
}

export async function refreshCustomerSandbox(reference: string) {
  const checkout = await readCustomerCheckout(reference);
  const attempt = checkout?.attempt;
  if (!attempt?.pidx) return;
  if (attempt.gateway === "khalti") await reconcileKhalti(attempt.pidx);
  else await reconcileRedirectGateway(attempt.gateway, attempt.id);
}
