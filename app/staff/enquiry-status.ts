export const enquiryStatuses = {
  new_enquiry: "New enquiry",
  contacted: "Contacted",
  quotation_sent: "Quotation sent",
  pending_confirmation: "Pending confirmation",
  confirmed: "Confirmed",
  rejected: "Rejected",
  cancelled: "Cancelled",
} as const;

export type EnquiryStatus = keyof typeof enquiryStatuses;

export function enquiryStatus(value: unknown): EnquiryStatus | null {
  return typeof value === "string" && Object.hasOwn(enquiryStatuses, value) ? value as EnquiryStatus : null;
}

export function readQueueFilters(params: { q?: unknown; status?: unknown; page?: unknown }) {
  const query = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const status = enquiryStatus(params.status);
  const page = typeof params.page === "string" && /^\d{1,9}$/u.test(params.page) ? Math.max(1, Number(params.page)) : 1;
  return { query, status, page };
}

export function queueSearch({ query, status, page }: ReturnType<typeof readQueueFilters>) {
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (status) params.set("status", status);
  if (page > 1) params.set("page", String(page));
  return params.size ? `?${params}` : "";
}

export function normalizeQueueSearch(value: unknown) {
  const params = new URLSearchParams(typeof value === "string" ? value.slice(0, 1250) : "");
  return queueSearch(readQueueFilters({ q: params.get("q"), status: params.get("status"), page: params.get("page") }));
}
