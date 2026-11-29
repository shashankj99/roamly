import { enquiryStatus, enquiryStatuses } from "@/app/staff/enquiry-status";
import { signOutStaff } from "./actions";

const timestampFormatter = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kathmandu",
});

const dayFormatter = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });

export function StaffAccount({ name }: { name: string }) {
  return (
    <form action={signOutStaff} className="staff-account">
      <span>{name}</span>
      <button type="submit" className="button button-outline">Sign out</button>
    </form>
  );
}

export function StatusLabel({ status }: { status: string }) {
  const known = enquiryStatus(status);
  return <span className="staff-status" data-status={known ?? undefined}>{known ? enquiryStatuses[known] : status}</span>;
}

export function QueueTime({ value }: { value: string }) {
  return <time dateTime={value}>{timestampFormatter.format(new Date(value))}</time>;
}

export function PreferredDate({ value }: { value: string | null }) {
  return value
    ? <time dateTime={value}>{dayFormatter.format(new Date(`${value}T00:00:00Z`))}</time>
    : "Flexible";
}
