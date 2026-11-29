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

export const manualEnquirySources = { phone: "Phone", email: "Email", whatsapp: "WhatsApp" } as const;
export type ManualEnquirySource = keyof typeof manualEnquirySources;

export function isManualEnquirySource(value: string): value is ManualEnquirySource {
  return Object.hasOwn(manualEnquirySources, value);
}

export function enquirySourceLabel(source: string) {
  if (source === "website") return "Website";
  return isManualEnquirySource(source) ? manualEnquirySources[source] : source;
}
