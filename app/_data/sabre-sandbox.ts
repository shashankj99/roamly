import { randomBytes, randomUUID } from "node:crypto";
import { isCalendarDate, todayInNepal } from "../_components/travel-dates";
import { getDatabase } from "./database";
import { SabreError, sabreMode } from "./sabre-client";
import { bookCert, canBook, cancelCert, priceCert, priceDemo, searchCert, searchDemo, type Offer, type Priced, type Receipt, type SabreService, type Search } from "./sabre-offers";

type State = "searched" | "priced" | "booking" | "booked" | "cancelling" | "cancelled";
export type SabreOwner = { staffId: number; customerId?: never } | { customerId: number; staffId?: never };
type Mode = ReturnType<typeof sabreMode>;
type Summary = Pick<Offer, "title" | "details" | "total">;
type Row = {
  id: string; mode: Mode; service: SabreService; state: State; version: number; updated_at: number; expires_at: number;
  offers: string; quote: string | null; receipt: string | null; summary: string | null;
};
type Run = Omit<Row, "offers" | "quote" | "receipt" | "summary"> & {
  offers: Offer[]; quote: Priced | null; receipt: Receipt | null; summary: Summary | null;
};

function ownerKey(owner: SabreOwner): ["staff_id" | "customer_id", number] {
  return owner.staffId !== undefined ? ["staff_id", owner.staffId] : ["customer_id", owner.customerId];
}

export function readSabreSearch(service: SabreService, form: FormData): Search {
  const field = (name: string) => String(form.get(name) ?? "").trim();
  const origin = service === "flights" ? field("origin").toUpperCase() : "";
  const destination = field("destination").toUpperCase();
  const start = field("start");
  const end = service === "hotels" ? field("end") : "";
  if (!/^[A-Z]{3}$/.test(destination) || (service === "flights" && (!/^[A-Z]{3}$/.test(origin) || origin === destination))) {
    throw new SabreError("Enter three-letter airport codes. Flight airports must be different.");
  }
  if (!isCalendarDate(start) || start < todayInNepal()) throw new SabreError("Enter a valid departure or check-in date from today onward.");
  if (service === "hotels" && (!isCalendarDate(end) || end <= start || Date.parse(end) - Date.parse(start) > 30 * 86_400_000)) {
    throw new SabreError("Choose a checkout date after check-in, for a stay of up to 30 nights.");
  }
  return { service, origin, destination, start, end };
}

export function sabreRunExpired(run: Run) {
  return (run.state === "priced" || run.state === "searched") && (run.mode !== sabreMode() || run.expires_at <= Date.now());
}

export function readSabreRun(owner: SabreOwner, id: string): Run | undefined {
  if (!/^[a-f0-9-]{36}$/.test(id)) return;
  const [column, key] = ownerKey(owner);
  const row = getDatabase().prepare(`SELECT * FROM sabre_sandbox_runs WHERE id = ? AND ${column} = ?`)
    .get(id, key) as Row | undefined;
  if (row) return { ...row, offers: JSON.parse(row.offers), quote: row.quote && JSON.parse(row.quote),
    receipt: row.receipt && JSON.parse(row.receipt), summary: row.summary && JSON.parse(row.summary) };
}

export function recentSabreRuns(owner: SabreOwner, mode?: Mode) {
  const [column, key] = ownerKey(owner);
  const rows = getDatabase().prepare(`SELECT id, mode, service, state, receipt, summary FROM sabre_sandbox_runs
    WHERE ${column} = ? AND (? IS NULL OR mode = ?) AND state IN ('booking', 'booked', 'cancelling', 'cancelled')
    ORDER BY updated_at DESC`).all(key, mode ?? null, mode ?? null) as Pick<Row, "id" | "mode" | "service" | "state" | "receipt" | "summary">[];
  return rows.map((row) => ({ ...row, receipt: row.receipt ? JSON.parse(row.receipt) as Receipt : null,
    summary: row.summary ? JSON.parse(row.summary) as Summary : null }));
}

export async function startSabreRun(owner: SabreOwner, search: Search) {
  const mode = sabreMode();
  const offers = (mode === "cert" ? await searchCert(search) : searchDemo(search)).slice(0, 10);
  const now = Date.now();
  const id = randomUUID();
  const db = getDatabase();
  const [column, key] = ownerKey(owner);
  db.prepare("DELETE FROM sabre_sandbox_runs WHERE state IN ('searched', 'priced') AND expires_at < ?").run(now);
  db.prepare(`INSERT INTO sabre_sandbox_runs (id, ${column}, service, mode, state, updated_at, expires_at, offers)
    VALUES (?, ?, ?, ?, 'searched', ?, ?, ?)`).run(id, key, search.service, mode, now, now + 15 * 60_000, JSON.stringify(offers));
  return id;
}

export async function priceSabreRun(owner: SabreOwner, id: string, version: number, selection: number) {
  const run = readSabreRun(owner, id);
  const offer = run?.offers[selection];
  if (!run || run.state !== "searched" || run.version !== version || !offer || sabreRunExpired(run)) {
    throw new SabreError("This search is no longer current. Start a new search.");
  }
  const quote = sabreMode() === "cert" ? await priceCert(offer) : priceDemo(offer);
  if (moveRun(owner, run, "priced", quote, null, Math.min(run.expires_at, Date.now() + 2 * 60_000)) !== 1) {
    throw new SabreError("This search was updated. Reload the sandbox to continue.");
  }
}

function moveRun(owner: SabreOwner, run: Run, state: State, quote: Priced | null, receipt: Receipt | null, expiry = run.expires_at) {
  const [column, key] = ownerKey(owner);
  const summary = quote && { title: quote.offer.title, details: quote.offer.details, total: quote.offer.total };
  return Number(getDatabase().prepare(`UPDATE sabre_sandbox_runs SET state = ?, version = version + 1, updated_at = ?,
      expires_at = ?, quote = ?, receipt = ?, summary = COALESCE(?, summary), offers = CASE WHEN ? = 'searched' OR ? = 'priced' THEN offers ELSE '[]' END
    WHERE id = ? AND ${column} = ? AND mode = ? AND version = ? AND state = ?`)
    .run(state, Date.now(), expiry, quote && JSON.stringify(quote), receipt && JSON.stringify(receipt),
      summary && JSON.stringify(summary), state, state, run.id, key, run.mode, run.version, run.state).changes);
}

export async function bookSabreRun(owner: SabreOwner, id: string, version: number) {
  const mode = sabreMode();
  const run = readSabreRun(owner, id);
  if (!run || run.state !== "priced" || run.version !== version || !run.quote || sabreRunExpired(run)) {
    throw new SabreError("This price check is no longer current. Start a new search.");
  }
  if (!canBook(run.quote, mode)) throw new SabreError("This room requires a payment guarantee or a configured CERT agency address.");
  if (moveRun(owner, run, "booking", null, null) !== 1) return;
  const claimed = { ...run, state: "booking" as const, version: version + 1 };
  let receipt: Receipt;
  try {
    receipt = mode === "cert" ? await bookCert(run.quote, run.id) : {
      locator: `DEMO-${randomBytes(6).toString("hex").toUpperCase()}`, confirmed: true,
    };
  } catch (error) {
    if (error instanceof SabreError && (error.status === 401 || error.status === 403)) {
      moveRun(owner, claimed, "priced", run.quote, null);
    }
    throw error;
  }
  moveRun(owner, claimed, "booked", null, receipt);
}

export async function cancelSabreRun(owner: SabreOwner, id: string, version: number) {
  const run = readSabreRun(owner, id);
  if (!run || run.state !== "booked" || run.version !== version || !run.receipt || run.mode !== sabreMode()) {
    throw new SabreError("This reservation has already been updated. Reload the sandbox to continue.");
  }
  if (moveRun(owner, run, "cancelling", null, run.receipt) !== 1) return;
  const claimed = { ...run, state: "cancelling" as const, version: version + 1 };
  try {
    if (sabreMode() === "cert") await cancelCert(run.receipt.locator, run.id);
  } catch (error) {
    if (error instanceof SabreError && (error.status === 401 || error.status === 403)) {
      moveRun(owner, claimed, "booked", null, run.receipt);
    }
    throw error;
  }
  moveRun(owner, claimed, "cancelled", null, run.receipt);
}
