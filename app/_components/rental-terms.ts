import { isCalendarDate, todayInNepal } from "./travel-dates";

export const rentalStatuses = {
  requested: "Checking availability",
  quoted: "Quoted",
  confirmed: "Confirmed",
  closed: "Closed",
} as const;

export function rentalDateTime(value: string) {
  const match = /^(\d{4}-\d{2}-\d{2})T(?:[01]\d|2[0-3]):[0-5]\d$/.exec(value);
  return Boolean(match && isCalendarDate(match[1]));
}

export function rentalDateErrors(start: string, end: string, now = nepalNow()) {
  const errors: Record<string, string> = {};
  if (!rentalDateTime(start) || start < now) errors.start = "Enter a pickup date and time that hasn’t passed.";
  if (!rentalDateTime(end) || end <= start) errors.end = "Enter a return time after pickup.";
  return errors;
}

export function nepalNow() {
  const now = new Date();
  const time = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kathmandu", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now);
  return `${todayInNepal(now)}T${time}`;
}

const rentalFormatter = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });

export function rentalTime(value: string) {
  return rentalFormatter.format(new Date(`${value}:00Z`));
}
