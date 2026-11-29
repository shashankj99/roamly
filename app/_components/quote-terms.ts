export const quoteCurrencies = ["USD", "NPR"] as const;
export type QuoteCurrency = (typeof quoteCurrencies)[number];

export type QuoteFields = {
  departure: string;
  returnDate: string;
  validUntil: string;
  travellers: string;
  currency: string;
  total: string;
  inclusions: string;
  terms: string;
};

export type QuoteTerms = {
  departure: string;
  returnDate: string;
  validUntil: string;
  travellers: number;
  currency: QuoteCurrency;
  totalMinor: number;
  inclusions: string;
  terms: string;
};

export type QuoteFormState = {
  attempt?: string;
  message?: string;
  fields?: QuoteFields;
  errors?: Partial<Record<keyof QuoteFields, string>>;
};

export function quoteAmount(minorUnits: number, currency: QuoteCurrency) {
  return new Intl.NumberFormat("en", {
    style: "currency",
    currency,
    currencyDisplay: "code",
    minimumFractionDigits: minorUnits % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(minorUnits / 100);
}

const dateFormatter = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" });

export function quoteDate(value: string) {
  return dateFormatter.format(new Date(`${value}T00:00:00Z`));
}
