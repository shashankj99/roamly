import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { bookingServices, cabins, type BookingService } from "@/app/_components/direct-search";
import { quoteAmount } from "@/app/_components/quote-terms";
import { rentalTime } from "@/app/_components/rental-terms";
import { SubmissionForm } from "@/app/_components/submission-form";
import { getDatabase } from "@/app/_data/database";
import { bookingService, type DirectInventory } from "@/app/_data/direct-booking";
import { requireStaff } from "@/app/_data/staff-session";
import { StaffAccount } from "../queue-ui";
import { saveInventory } from "./actions";

export const metadata: Metadata = { title: "Bookable inventory" };
type Props = Pick<PageProps<"/staff/inventory">, "searchParams">;

export default function Page({ searchParams }: Props) {
  return <main id="main-content" className="staff-main"><Suspense fallback={<p role="status">Loading inventory…</p>}><Inventory searchParams={searchParams} /></Suspense></main>;
}

async function Inventory({ searchParams }: Props) {
  const staff = await requireStaff();
  if (!staff.canManageSite) notFound();
  const { service: selected, item, saved } = await searchParams;
  const service = bookingService(selected) ?? "flights";
  const db = getDatabase();
  const rows = db.prepare("SELECT * FROM direct_inventory WHERE service = ? ORDER BY starts_at DESC, id DESC").all(service) as DirectInventory[];
  const row = typeof item === "string" && /^\d{1,12}$/.test(item) ? rows.find(({ id }) => id === Number(item)) : undefined;
  if (item && item !== "new" && !row) notFound();

  return <>
    <header className="staff-page-heading"><h1>{row ? `Edit ${row.name}` : item ? "Add bookable inventory" : "Bookable inventory"}</h1><StaffAccount name={staff.name} /></header>
    <nav className="staff-tabs cms-tabs" aria-label="Inventory types">
      {Object.entries(bookingServices).map(([key, entry]) => <Link key={key} href={`/staff/inventory?service=${key}`} aria-current={key === service ? "page" : undefined}>{entry.label}</Link>)}
    </nav>
    {saved === "1" && <p className="form-receipt cms-feedback" role="status">Inventory saved.</p>}
    {item ? <InventoryForm key={`${service}/${item}`} service={service} row={row} /> : <section className="staff-panel">
      <div className="staff-table-heading cms-table-heading"><h2>{bookingServices[service].label}</h2><Link className="button button-primary" href={`/staff/inventory?service=${service}&item=new`}>Add inventory</Link></div>
      {rows.length ? <table className="staff-table cms-table inventory-table">
        <thead><tr><th scope="col">Listing</th><th scope="col">Availability starts</th><th scope="col">Rate</th><th scope="col">Status</th></tr></thead>
        <tbody>{rows.map((entry) => <tr key={entry.id}>
          <td><Link className="staff-record-link" href={`/staff/inventory?service=${service}&item=${entry.id}`}>{entry.name}</Link><small className="staff-table-secondary">{entry.starter_key ? "Sample inventory" : entry.provider} · {entry.capacity} available to sell at a time</small></td>
          <td>{rentalTime(entry.starts_at)}</td><td>{quoteAmount(entry.unit_minor, "NPR")}</td>
          <td><span className="staff-status" data-status={entry.published ? "confirmed" : undefined}>{entry.published ? "Published" : "Hidden"}</span></td>
        </tr>)}</tbody>
      </table> : <p className="staff-empty">Add seats, rooms or vehicles the agency can sell directly.</p>}
    </section>}
  </>;
}

function InventoryForm({ service, row }: { service: BookingService; row?: DirectInventory }) {
  const flight = service === "flights", hotel = service === "hotels";
  const field = (name: string, label: string, initial = "", limit = 100) => ({ name, label, initial, limit, required: true });
  return <section className="staff-panel staff-detail-panel cms-inventory-form">
    <h2>{bookingServices[service].label}</h2>
    {hotel && <p>Enter hotel start and end dates at 00:00 Nepal time. The end date is the latest checkout date.</p>}
    {!hotel && <p>Enter all times in Nepal local time.</p>}
    <SubmissionForm id="inventory" action={saveInventory.bind(null, service, row?.id ?? null)} label="Save inventory" fields={[
      field("name", flight ? "Flight number and airline" : hotel ? "Property name" : "Vehicle name", row?.name, 140),
      { ...field("provider", flight ? "Airline or ticket supplier" : hotel ? "Accommodation provider" : "Rental operator", row?.provider, 120), required: !row?.starter_key },
      ...(!hotel ? [field("origin", flight ? "Departure airport code" : "Pickup location", row?.origin, flight ? 3 : 100)] : []),
      field("destination", flight ? "Arrival airport code" : hotel ? "Destination" : "Return location", row?.destination, flight ? 3 : 100),
      { ...field("starts", flight ? "Departure date and time" : "Availability begins", row?.starts_at), kind: "datetime-local" },
      { ...field("ends", flight ? "Arrival date and time" : "Availability ends", row?.ends_at), kind: "datetime-local" },
      flight ? { ...field("variant", "Cabin class", row?.variant ?? "economy"), options: Object.entries(cabins).map(([value, label]) => ({ value, label })) }
        : { ...field("variant", hotel ? "Room type" : "Vehicle class", row?.variant), required: false },
      { ...field("capacity", flight ? "Seats available to sell" : hotel ? "Rooms available to sell each night" : "Vehicles available to rent at a time", row?.capacity.toString(), 4), inputMode: "numeric" },
      ...(!flight ? [{ ...field("occupancy", hotel ? "Maximum guests per room" : "Passenger seats per vehicle", row?.occupancy.toString(), 2), inputMode: "numeric" as const }] : []),
      { ...field("price", flight ? "NPR per traveller, each way" : hotel ? "NPR per room per night" : "NPR per vehicle per day", row ? (row.unit_minor / 100).toFixed(2) : "", 12), inputMode: "decimal" },
      { ...field("terms", "Booking and cancellation terms", row?.terms, 2000), kind: "textarea" },
      { name: "visibility", label: "Visibility", initial: row?.published ? "published" : "hidden", options: [{ label: "Hidden", value: "hidden" }, { label: "Published", value: "published" }] },
      ...(!row?.starter_key ? [{ name: "verified", label: "The agency has verified this inventory and has authority to reserve it", kind: "checkbox" as const }] : []),
    ]} />
    <Link className="text-link" href={`/staff/inventory?service=${service}`}>Back to inventory</Link>
  </section>;
}
