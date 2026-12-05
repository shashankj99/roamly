import { SabreError, callSabre, certPcc, object, records, string, type JsonObject } from "./sabre-client";

export type SabreService = "flights" | "hotels";
export type Search = { service: SabreService; destination: string; origin: string; start: string; end: string };
type Money = { amount: string; currency: string };
type Flight = {
  departureAirportCode: string; arrivalAirportCode: string; departureDate: string; arrivalDate: string;
  departureTime: string; arrivalTime: string; marketingAirlineCode: string; marketingFlightNumber: number;
  operatingAirlineCode: string; operatingFlightNumber: number; bookingClass: string;
};
type FlightOffer = { service: "flights"; title: string; details: string; total: Money; flight: Flight };
type HotelOffer = { service: "hotels"; title: string; details: string; total: Money; rateKey: string };
export type Offer = FlightOffer | HotelOffer;
export type Priced = { offer: Offer; bookingKey?: string; hotelPolicy?: "LATE" | "GUARANTEE" | "DEPOSIT"; acceptsTestVisa?: boolean; policyText?: string };
export type Receipt = { locator: string; supplierReference?: string; confirmed: boolean };

function money(value: unknown, currencyValue: unknown): Money | undefined {
  const amount = typeof value === "number" ? String(value) : string(value);
  const currency = string(currencyValue);
  if (/^\d{1,12}(\.\d{1,3})?$/.test(amount) && /^[A-Z]{3}$/.test(currency)) return { amount, currency };
}

function checkResult(result: JsonObject) {
  if (records(result.errors).length) throw new SabreError("Sabre CERT reported an error for this request. Check the search or the account permissions.");
}

function hotelResult(result: JsonObject, root: string) {
  const data = object(result[root]);
  const status = object(data.ApplicationResults);
  const codes = [...records(status.Error), ...records(status.Warning)]
    .flatMap(entry => records(entry.SystemSpecificResults))
    .flatMap(entry => records(entry.Message))
    .map(entry => string(entry.code));
  if (codes.includes("WARN.5276")) {
    throw new SabreError("Sabre CERT denied access to this hotel shopping PCC (WARN.5276). Ask Sabre to enable lodging access for the test account.");
  }
  if (codes.includes("WARN.0366") && !Object.keys(object(data.HotelAvailInfos)).length) {
    throw new SabreError("Sabre CERT could not process the hotel request (WARN.0366).");
  }
  if (!Object.keys(data).length || records(status.Error).length || (status.status && status.status !== "Complete")) {
    throw new SabreError("Sabre CERT could not complete the hotel request.");
  }
  return data;
}

function flightOffers(result: JsonObject): FlightOffer[] {
  checkResult(result);
  const flights = records(result.flights);
  const journeys = records(result.journeys);
  return records(result.offers).flatMap((offer) => {
    if (object(offer.source).distributionModel !== "ATPCO") return [];
    const refs = Array.isArray(offer.journeyRefs) ? offer.journeyRefs : [];
    const journey = refs.length === 1 && journeys.find(item => item.id === refs[0]);
    const flightRefs = journey && Array.isArray(journey.flightRefs) ? journey.flightRefs : [];
    const raw = flightRefs.length === 1 ? flights.find(item => item.id === flightRefs[0]) : undefined;
    if (!raw) return [];
    const total = money(object(offer.totalPrice).amount, object(offer.totalPrice).currencyCode);
    const bookingClass = records(offer.items).flatMap(item => records(item.fares))
      .flatMap(fare => records(fare.fareComponents)).flatMap(component => records(component.segmentDetails))
      .find(detail => detail.flightRef === raw.id)?.bookingClassCode;
    const flight: Flight = {
      departureAirportCode: string(raw.departureAirportCode), arrivalAirportCode: string(raw.arrivalAirportCode),
      departureDate: string(raw.departureDate), arrivalDate: string(raw.arrivalDate),
      departureTime: string(raw.departureTime), arrivalTime: string(raw.arrivalTime),
      marketingAirlineCode: string(raw.marketingAirlineCode), marketingFlightNumber: Number(raw.marketingFlightNumber),
      operatingAirlineCode: string(raw.operatingAirlineCode), operatingFlightNumber: Number(raw.operatingFlightNumber),
      bookingClass: string(bookingClass),
    };
    if (!total || !flight.bookingClass || !flight.departureAirportCode || !flight.arrivalAirportCode ||
        !flight.departureDate || !flight.arrivalDate || !flight.departureTime || !flight.arrivalTime ||
        !flight.marketingAirlineCode || !Number.isInteger(flight.marketingFlightNumber) || flight.marketingFlightNumber < 1) return [];
    return [{ service: "flights", title: `${flight.marketingAirlineCode} ${flight.marketingFlightNumber} · ${flight.departureAirportCode} to ${flight.arrivalAirportCode}`,
      details: `${flight.departureDate} ${flight.departureTime} → ${flight.arrivalDate} ${flight.arrivalTime} (local airport times)`,
      total, flight }];
  });
}

function hotelRates(value: unknown) {
  const rateInfo = object(object(value).RateInfos);
  return [...records(rateInfo.ConvertedRateInfo), ...records(rateInfo.RateInfo)];
}

function hotelOffers(result: JsonObject, search: Search): HotelOffer[] {
  const data = hotelResult(result, "GetHotelAvailRS");
  return records(object(data.HotelAvailInfos).HotelAvailInfo).flatMap(item => {
    const hotel = object(item.HotelInfo);
    const title = string(hotel.HotelName);
    const details = `${string(object(object(object(hotel.LocationInfo).Address).CityName).value) || search.destination} · ${search.start} to ${search.end}`;
    const seen = new Set<string>();
    return hotelRates(item.HotelRateInfo).flatMap(rate => {
      const rateKey = string(rate.RateKey);
      const total = money(rate.ApproxTotalPrice ?? rate.AmountAfterTax, rate.CurrencyCode);
      if (!title || !rateKey || !total || seen.has(rateKey)) return [];
      seen.add(rateKey);
      return [{ service: "hotels" as const, title, details, total, rateKey }];
    });
  });
}

export async function searchCert(input: Search): Promise<Offer[]> {
  if (input.service === "flights") {
    return flightOffers(await callSabre("flightShop", {
      journeys: [{ departureLocation: { airportCode: input.origin }, arrivalLocation: { airportCode: input.destination }, departureDate: input.start }],
      travelers: [{ passengerTypeCode: "ADT" }], route: { maximumNumberOfStops: 0 },
      sources: { providers: ["Sabre"], distributionModels: ["ATPCO"] },
      fare: { currencyCode: "USD", restrictFaresTo: "Public" },
      processingOptions: { pseudoCityCode: certPcc(), limitNumberOfOffers: 10 },
    })).filter(({ flight }) => flight.departureAirportCode === input.origin && flight.arrivalAirportCode === input.destination && flight.departureDate === input.start);
  }
  const pcc = certPcc();
  const result = await callSabre("hotelAvail", { GetHotelAvailRQ: {
    POS: { Source: { PseudoCityCode: pcc } },
    SearchCriteria: { PageSize: 10, RateDetailsInd: true,
      GeoSearch: { GeoRef: { Radius: 20, UOM: "MI", RefPoint: { Value: input.destination, ValueContext: "CODE", RefPointType: "6" } } },
      RateInfoRef: { CurrencyCode: "USD", BestOnly: "2", ConvertedRateInfoOnly: false,
        StayDateTimeRange: { StartDate: input.start, EndDate: input.end }, Rooms: { Room: [{ Index: 1, Adults: 1 }] } },
    },
  } });
  return hotelOffers(result, input);
}

export async function priceCert(offer: Offer): Promise<Priced> {
  if (offer.service === "flights") {
    const { bookingClass, operatingAirlineCode, operatingFlightNumber, ...segment } = offer.flight;
    const result = await callSabre("flightCheck", {
      journeys: [{ flights: [{ ...segment, ...(operatingAirlineCode && operatingFlightNumber ? { operatingAirlineCode, operatingFlightNumber } : {}),
        segmentDetails: { bookingClassCode: bookingClass } }] }],
      travelers: [{ passengerTypeCode: "ADT" }], fare: { currencyCode: offer.total.currency },
      processingOptions: { pseudoCityCode: certPcc() },
    });
    const checked = flightOffers(result).find(row => {
      const flight = row.flight;
      return flight.marketingAirlineCode === segment.marketingAirlineCode && flight.marketingFlightNumber === segment.marketingFlightNumber &&
        flight.departureAirportCode === segment.departureAirportCode && flight.arrivalAirportCode === segment.arrivalAirportCode &&
        flight.departureDate === segment.departureDate && flight.departureTime === segment.departureTime &&
        flight.arrivalDate === segment.arrivalDate && flight.arrivalTime === segment.arrivalTime;
    });
    if (!checked) throw new SabreError("The selected flight could not be revalidated. Search for another option.");
    return { offer: checked };
  }
  const response = await callSabre("hotelPriceCheck", { HotelPriceCheckRQ: { RateInfoRef: { RateKey: offer.rateKey } } });
  const info = object(hotelResult(response, "HotelPriceCheckRS").PriceCheckInfo);
  const bookingKey = string(info.BookingKey);
  const rateInfo = info.HotelRateInfo;
  const roomPlan = records(object(object(rateInfo).Rooms).Room).flatMap(room => records(object(room.RatePlans).RatePlan))[0];
  const roomRate = object(roomPlan?.RateInfo);
  const rates = hotelRates(rateInfo);
  const rate = rates.find(row => row.CurrencyCode === offer.total.currency) ?? rates[0] ?? roomRate;
  const total = money(rate.ApproxTotalPrice ?? rate.AmountAfterTax, rate.CurrencyCode);
  if (!bookingKey || !total) throw new SabreError("The selected room rate is no longer available. Search for another option.");
  const guarantee = object(roomRate.Guarantee ?? rate.Guarantee);
  const guaranteeType = string(guarantee.GuaranteeType).toUpperCase();
  const hotelPolicy = guaranteeType === "LATE" ? "LATE" : guaranteeType === "GUAR" ? "GUARANTEE"
    : guaranteeType === "DEP" ? "DEPOSIT" : undefined;
  const acceptsTestVisa = records(object(guarantee.GuaranteesAccepted).GuaranteeAccepted)
    .some(entry => Number(entry.GuaranteeTypeCode) === 5 && records(object(entry.PaymentCards).PaymentCard).some(card => card.CardCode === "VI"));
  const policyText = Array.isArray(object(guarantee.GuaranteeDescription).Text)
    ? (object(guarantee.GuaranteeDescription).Text as unknown[]).map(string).filter(Boolean).join(" ").slice(0, 800)
    : "";
  return { offer: { ...offer, total }, bookingKey, hotelPolicy, acceptsTestVisa, policyText };
}

export function canBook(quote: Priced, mode: "demo" | "cert") {
  return quote.offer.service === "flights" || Boolean(quote.bookingKey && quote.hotelPolicy &&
    (mode === "demo" || agencyAddress()) &&
    (quote.hotelPolicy === "LATE" || (quote.acceptsTestVisa && testHotelCard())));
}

function testHotelCard() {
  const expiryDate = process.env.SABRE_CERT_HOTEL_TEST_VISA_EXPIRY;
  if (expiryDate && /^\d{4}-(0[1-9]|1[0-2])$/.test(expiryDate) && expiryDate >= new Date().toISOString().slice(0, 7)) {
    // Sabre publishes this synthetic card in its CERT hotel-booking example.
    return { type: "PAYMENTCARD", cardTypeCode: "VI", cardNumber: "4487971000000006", cardSecurityCode: "123", expiryDate,
      cardHolder: { givenName: "Roamly", surname: "Test" } };
  }
}

function agencyAddress() {
  const { SABRE_CERT_AGENCY_NAME: name, SABRE_CERT_AGENCY_STREET: street, SABRE_CERT_AGENCY_CITY: city,
    SABRE_CERT_AGENCY_REGION: stateProvince, SABRE_CERT_AGENCY_POSTAL_CODE: postalCode, SABRE_CERT_AGENCY_COUNTRY: countryCode } = process.env;
  if (name?.trim() && street?.trim() && city?.trim() && postalCode?.trim() && /^[A-Z]{2}$/.test(countryCode ?? "")) {
    return { name, street, city, stateProvince, postalCode, countryCode };
  }
}

export async function bookCert(quote: Priced, runId: string): Promise<Receipt> {
  const { offer } = quote;
  const travelers = [{ givenName: "Roamly", surname: "Test", birthDate: "1985-04-12", passengerCode: "ADT" }];
  const contactInfo = { emails: ["sandbox@example.com"], phones: ["+12025550101"] };
  const base = { travelers, contactInfo, receivedFrom: "ROAMLY CERT TEST", errorHandlingPolicy: "HALT_ON_ERROR", retrieveBooking: true };
  const address = offer.service === "hotels" ? agencyAddress() : undefined;
  const card = offer.service === "hotels" && quote.hotelPolicy !== "LATE" ? testHotelCard() : undefined;
  const booking = offer.service === "flights" ? {
    agency: { ticketingPolicy: "TODAY" },
    flightDetails: { flights: [{
      flightNumber: offer.flight.marketingFlightNumber, airlineCode: offer.flight.marketingAirlineCode,
      fromAirportCode: offer.flight.departureAirportCode, toAirportCode: offer.flight.arrivalAirportCode,
      departureDate: offer.flight.departureDate, departureTime: offer.flight.departureTime, bookingClass: offer.flight.bookingClass,
      flightStatusCode: "NN", source: "ATPCO",
    }], flightPricing: [{
      qualifiers: { currencyPricing: offer.total.currency },
      priceComparisons: [{ desiredAmount: offer.total.amount, comparisonType: "INCREASE_BY_AMOUNT", amount: "0" }],
    }] },
  } : {
    agency: { address, ticketingPolicy: "TODAY" },
    hotel: { bookingKey: quote.bookingKey, rooms: [{ travelerIndices: [1] }], paymentPolicy: quote.hotelPolicy, useCsl: true,
      ...(card ? { formOfPayment: 1 } : {}) },
    ...(card ? { payment: { billingAddress: address, formsOfPayment: [card] } } : {}),
  };
  const result = await callSabre("createBooking", { ...base, ...booking }, `roamly-book-${runId}`);
  const record = object(result.booking);
  const locator = string(result.confirmationId) || string(record.bookingId);
  if (!locator) {
    checkResult(result);
    throw new SabreError("Sabre CERT returned no reservation locator.");
  }
  const segment = records(offer.service === "flights" ? record.flights : record.hotels)[0];
  const status = offer.service === "flights" ? segment?.flightStatusName : segment?.hotelStatusName;
  const code = offer.service === "flights" ? segment?.flightStatusCode : segment?.hotelStatusCode;
  const supplierReference = string(segment?.confirmationId);
  const confirmed = !records(result.errors).length && (status === "Confirmed" || code === "HK" ||
    (offer.service === "hotels" && Boolean(supplierReference) && !status && !code));
  return { locator, supplierReference, confirmed };
}

export async function cancelCert(locator: string, runId: string) {
  const result = await callSabre("cancelBooking", { confirmationId: locator, cancelAll: true, retrieveBooking: true }, `roamly-cancel-${runId}`);
  checkResult(result);
  if (object(result.request).confirmationId !== locator && object(result.booking).bookingId !== locator) {
    throw new SabreError("Sabre CERT returned no cancellation acknowledgement.");
  }
}

export function searchDemo(search: Search): Offer[] {
  if (search.service === "hotels") {
    const nights = Math.round((Date.parse(search.end) - Date.parse(search.start)) / 86_400_000);
    return hotelOffers({ GetHotelAvailRS: { HotelAvailInfos: { HotelAvailInfo: [{
      HotelInfo: { HotelName: "Roamly Test Hotel" },
      HotelRateInfo: { RateInfos: { ConvertedRateInfo: [{ CurrencyCode: "USD", ApproxTotalPrice: (nights * 125).toFixed(2), RateKey: "demo-hotel-rate" }] } },
    }] } } }, search);
  }
  return flightOffers({
    flights: [{ id: "demo-flight", departureAirportCode: search.origin, arrivalAirportCode: search.destination,
      departureDate: search.start, arrivalDate: search.start, departureTime: "10:15", arrivalTime: "13:40",
      marketingAirlineCode: "ZZ", marketingFlightNumber: 218 }],
    journeys: [{ id: "demo-journey", flightRefs: ["demo-flight"] }],
    offers: [{ journeyRefs: ["demo-journey"], source: { distributionModel: "ATPCO" }, totalPrice: { amount: "189.50", currencyCode: "USD" },
      items: [{ fares: [{ fareComponents: [{ segmentDetails: [{ flightRef: "demo-flight", bookingClassCode: "M" }] }] }] }] }],
  });
}

export function priceDemo(offer: Offer): Priced {
  const pricedOffer = { ...offer, total: { ...offer.total, amount: (Number(offer.total.amount) + 5).toFixed(2) } };
  return offer.service === "flights" ? { offer: pricedOffer }
    : { offer: pricedOffer, bookingKey: "demo-booking-key", hotelPolicy: "LATE", policyText: "No payment due to make this sample reservation." };
}
