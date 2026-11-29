export const enquiryLimits = {
  name: 120,
  email: 254,
  message: 1000,
  travellers: 99,
};

export type EnquiryFields = {
  name: string;
  email: string;
  preferredDate: string;
  travellers: string;
  message: string;
};

export type EnquiryState = {
  submissionId: string;
  revision?: string;
  fields: EnquiryFields;
  errors?: Partial<Record<keyof EnquiryFields, string>>;
  message?: string;
};

export function todayInNepal() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kathmandu" }).format(new Date());
}
