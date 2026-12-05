const certOrigin = "https://api.cert.platform.sabre.com";

const paths = {
  flightShop: "/v1/offers/flightShop",
  flightCheck: "/v1/offers/flightCheck",
  hotelAvail: "/v5/get/hotelavail",
  hotelPriceCheck: "/v5/hotel/pricecheck",
  createBooking: "/v1/trip/orders/createBooking",
  cancelBooking: "/v1/trip/orders/cancelBooking",
} as const;

export type SabreOperation = keyof typeof paths;

export class SabreError extends Error {
  readonly status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.status = status;
  }
}

export function sabreMode() {
  return process.env.ROAMLY_SABRE_MODE === "cert" ? "cert" : "demo";
}

export function certPcc() {
  return process.env.SABRE_CERT_PCC?.trim().toUpperCase() ?? "";
}

export type JsonObject = Record<string, unknown>;

export function object(value: unknown): JsonObject {
  return value && typeof value === "object" && !Array.isArray(value) ? value as JsonObject : {};
}

export function records(value: unknown) {
  return Array.isArray(value) ? value.map(object) : Object.keys(object(value)).length ? [object(value)] : [];
}

export function string(value: unknown) {
  return typeof value === "string" ? value : "";
}

let token: { value: string; validUntil: number } | undefined;
let tokenRequest: Promise<string> | undefined;

async function post(path: string, authorization: string, body: string, contentType: string, conversationId?: string) {
  let response: Response;
  try {
    response = await fetch(new URL(path, certOrigin), {
      method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(25_000),
      headers: { authorization, "content-type": contentType, accept: "application/json",
        ...(conversationId ? { "conversation-id": conversationId } : {}) }, body,
    });
  } catch {
    throw new SabreError("Could not reach Sabre CERT. Check connectivity or try again.");
  }
  if (!response.ok) throw new SabreError(
    response.status === 401 || response.status === 403
      ? "Sabre CERT denied access. Check the credentials and API permissions."
      : `Sabre CERT returned HTTP ${response.status}.`, response.status,
  );
  try {
    return object(await response.json());
  } catch {
    throw new SabreError("Sabre CERT returned an unreadable response.");
  }
}

async function requestToken() {
  const { SABRE_CERT_EPR: epr, SABRE_CERT_PASSWORD: password, SABRE_CERT_DOMAIN: domain,
    SABRE_CERT_CLIENT_ID: clientId, SABRE_CERT_CLIENT_SECRET: clientSecret } = process.env;
  const pcc = certPcc();
  const group = process.env.SABRE_CERT_AUTH_GROUP?.trim() || pcc;
  if (!epr?.trim() || !password || !domain?.trim() || !/^[A-Z0-9]{4}$/.test(pcc) || Boolean(clientId) !== Boolean(clientSecret)) {
    throw new SabreError("Configure the Sabre CERT EPR, password, domain and PCC. For Developer Hub credentials, set the OAuth group from the test user ID.");
  }
  const base64 = (value: string) => Buffer.from(value).toString("base64");
  const v3 = Boolean(clientId && clientSecret);
  const basic = v3 ? `${clientId}:${clientSecret}` : `${base64(`V1:${epr.trim()}:${group}:${domain.trim()}`)}:${base64(password)}`;
  const form = new URLSearchParams(v3
    ? { grant_type: "password", username: `${epr.trim()}-${group}-${domain.trim()}`, password }
    : { grant_type: "client_credentials" });
  const data = await post(v3 ? "/v3/auth/token" : "/v2/auth/token", `Basic ${base64(basic)}`,
    form.toString(), "application/x-www-form-urlencoded");
  const value = string(data.access_token);
  const expires = Number(data.expires_in);
  if (!value || !Number.isFinite(expires) || expires <= 0) throw new SabreError("Sabre CERT returned an invalid token.");
  token = { value, validUntil: Date.now() + Math.max(0, expires - 60) * 1000 };
  return value;
}

export async function callSabre(operation: SabreOperation, body: JsonObject, conversationId?: string) {
  if (sabreMode() !== "cert") throw new SabreError("Sabre CERT is disabled.");
  const access = token && token.validUntil > Date.now() ? token.value
    : await (tokenRequest ??= requestToken().finally(() => { tokenRequest = undefined; }));
  try {
    return await post(paths[operation], `Bearer ${access}`, JSON.stringify(body), "application/json", conversationId);
  } catch (error) {
    if (error instanceof SabreError && error.status === 401 && token?.value === access) token = undefined;
    throw error;
  }
}
