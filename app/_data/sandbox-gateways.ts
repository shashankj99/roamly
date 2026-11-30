import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { todayInNepal } from "@/app/_components/travel-dates";
import { agencySiteOrigin } from "./site-settings";

export const gatewayNames = { khalti: "Khalti", esewa: "eSewa", fonepay: "Fonepay" } as const;
export type Gateway = keyof typeof gatewayNames;
type RedirectGateway = Exclude<Gateway, "khalti">;
export type RemoteStatus = { state: "open" | "completed" | "closed" | "review"; label: string; transaction?: string };
export const esewaFormUrl = "https://rc-epay.esewa.com.np/api/epay/main/v2/form";
const fonepayHost = "https://dev-clientapi.fonepay.com";
const fonepayVerificationResource = "/merchant/merchantDetailsForThirdParty/txnVerification";
const fonepayVerificationUrl = `https://dev-merchantapi.fonepay.com/convergentmerchantweb/api${fonepayVerificationResource}`;

export function gatewayAvailable(gateway: Gateway) {
  if (!agencySiteOrigin()) return false;
  if (gateway === "khalti") return Boolean(process.env.KHALTI_SANDBOX_SECRET_KEY?.trim());
  return gateway === "esewa" ? Boolean(esewaConfig()) : Boolean(fonepayConfig());
}

export function availableGateways() {
  return (Object.keys(gatewayNames) as Gateway[]).filter(gatewayAvailable);
}

function esewaConfig() {
  const code = process.env.ESEWA_SANDBOX_PRODUCT_CODE?.trim() || "EPAYTEST";
  if (process.env.ESEWA_SANDBOX !== "enabled") return null;
  const secret = process.env.ESEWA_SANDBOX_SECRET_KEY?.trim() || (code === "EPAYTEST" ? "8gBm/:&EnhH.1/q" : "");
  return /^[\w-]{3,40}$/.test(code) && secret ? { code, secret } : null;
}

function fonepayConfig() {
  const code = process.env.FONEPAY_SANDBOX_MERCHANT_CODE?.trim();
  const secret = process.env.FONEPAY_SANDBOX_SECRET_KEY?.trim();
  const user = process.env.FONEPAY_SANDBOX_API_USER?.trim();
  const password = process.env.FONEPAY_SANDBOX_API_PASSWORD;
  const verifyUrl = process.env.FONEPAY_SANDBOX_VERIFY_URL?.trim() || fonepayVerificationUrl;
  try {
    const url = new URL(verifyUrl);
    return code && /^[\w-]{3,15}$/.test(code) && secret && user && password &&
      url.protocol === "https:" && /^(?:dev|uat)[a-z0-9-]*\.fonepay\.com$/.test(url.hostname) &&
      !url.port && !url.username && !url.password && !url.search && !url.hash && url.pathname.endsWith(fonepayVerificationResource)
      ? { code, secret, user, password, verifyUrl: url } : null;
  } catch { return null; }
}

const rupees = (minor: number) => (minor / 100).toFixed(2);
function paisa(value: unknown) {
  if (typeof value !== "number" && typeof value !== "string") return null;
  const amount = String(value);
  if (!/^(?:(?:\d{1,3}(?:,\d{3})+)|\d{1,9})(?:\.\d{1,2})?$/.test(amount)) return null;
  return Math.round(Number(amount.replaceAll(",", "")) * 100);
}

function matchingDigest(expected: Buffer, actual: string, encoding: BufferEncoding) {
  const received = Buffer.from(actual, encoding);
  return received.length === expected.length && timingSafeEqual(expected, received);
}

function queryStatus(url: URL, init?: RequestInit) {
  return fetch(url, { ...init, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(12_000) });
}

export function esewaFields(id: string, amount: number) {
  const config = esewaConfig();
  const origin = agencySiteOrigin();
  if (!config || !origin) return null;
  const returnUrl = `${origin}/account/payment-return/esewa/${id}`;
  const fields = {
    total_amount: rupees(amount), transaction_uuid: id, product_code: config.code,
  };
  const message = Object.entries(fields).map(([key, value]) => `${key}=${value}`).join(",");
  return { ...fields, amount: fields.total_amount, tax_amount: "0", product_service_charge: "0", product_delivery_charge: "0",
    success_url: returnUrl, failure_url: returnUrl, signed_field_names: Object.keys(fields).join(","),
    signature: createHmac("sha256", config.secret).update(message).digest("base64"),
  };
}

export function fonepayUrl(id: string, reference: string, amount: number) {
  const config = fonepayConfig();
  const origin = agencySiteOrigin();
  if (!config || !origin) return null;
  const [year, month, day] = todayInNepal().split("-");
  const fields = {
    PID: config.code, MD: "P", PRN: id, AMT: rupees(amount), CRN: "NPR", DT: `${month}/${day}/${year}`,
    R1: `Roamly ${reference}`, R2: "Travel booking", RU: `${origin}/account/payment-return`,
  };
  if (fields.RU.length > 150 || fields.AMT.length > 10) return null;
  const signature = createHmac("sha512", config.secret).update(Object.values(fields).join(",")).digest("hex");
  return `${fonepayHost}/api/merchantRequest?${new URLSearchParams({ ...fields, DV: signature })}`;
}

export function validGatewayReturn(gateway: RedirectGateway, query: URLSearchParams, id: string, amount: number) {
  if (gateway === "fonepay") {
    const config = fonepayConfig();
    const values = ["PRN", "PID", "PS", "RC", "UID", "BC", "INI", "P_AMT", "R_AMT"].map((field) => query.get(field) ?? "");
    const signature = query.get("DV") ?? "";
    return Boolean(config && /^[\da-f]{128}$/i.test(signature) && values[0] === id && values[1] === config.code &&
      paisa(values[8]) === amount && matchingDigest(createHmac("sha512", config.secret).update(values.join(",")).digest(), signature, "hex"));
  }
  const encoded = query.get("data");
  if (!encoded) return !query.has("data");
  const config = esewaConfig();
  if (!config || !/^[a-z\d+/]{1,3072}={0,2}$/i.test(encoded)) return false;
  try {
    const data = JSON.parse(Buffer.from(encoded, "base64").toString("utf8"));
    const keys = ["transaction_code", "status", "total_amount", "transaction_uuid", "product_code", "signed_field_names"];
    if (data?.signed_field_names !== keys.join(",") || data.transaction_uuid !== id || data.product_code !== config.code ||
      data.status !== "COMPLETE" || paisa(data.total_amount) !== amount || typeof data.signature !== "string") return false;
    const message = keys.map((key) => `${key}=${String(data[key])}`).join(",");
    return matchingDigest(createHmac("sha256", config.secret).update(message).digest(), data.signature, "base64");
  } catch { return false; }
}

export async function readGatewayStatus(gateway: RedirectGateway, id: string, amount: number): Promise<RemoteStatus | null> {
  try {
    if (gateway === "esewa") {
      const config = esewaConfig();
      if (!config) return null;
      const url = new URL("https://rc.esewa.com.np/api/epay/transaction/status/");
      url.search = new URLSearchParams({ product_code: config.code, total_amount: rupees(amount), transaction_uuid: id }).toString();
      const response = await queryStatus(url);
      if (!response.ok) return null;
      const data = await response.json();
      if (data.product_code !== config.code || data.transaction_uuid !== id || paisa(data.total_amount) !== amount) return null;
      const states = { COMPLETE: "completed", PENDING: "open", CANCELED: "closed", NOT_FOUND: "closed",
        FULL_REFUND: "review", PARTIAL_REFUND: "review", AMBIGUOUS: "review" } as const;
      if (!Object.hasOwn(states, data.status)) return null;
      const label = data.status as keyof typeof states;
      return { state: states[label], label, transaction: data.ref_id };
    }

    const config = fonepayConfig();
    if (!config) return null;
    const body = JSON.stringify({ prn: id, merchantCode: config.code, amount: rupees(amount) });
    const credentials = Buffer.from(`${config.user}:${config.password}`).toString("base64");
    const auth = createHmac("sha512", config.secret)
      .update([config.user, config.password, "POST", "application/json", fonepayVerificationResource, body].join(",")).digest("hex");
    const response = await queryStatus(config.verifyUrl, {
      method: "POST", headers: { Authorization: `Basic ${credentials}`, auth, "Content-Type": "application/json", Accept: "application/json" }, body,
    });
    if (!response.ok) return null;
    const data = await response.json();
    if (data.prn !== id || data.merchantCode !== config.code || paisa(data.requestedAmount) !== amount) return null;
    const label = typeof data.paymentStatus === "string" ? data.paymentStatus.toLowerCase() : "";
    if (label === "successful" || label === "success") {
      if (!paisa(data.totalTransactionAmount)) return null;
      return { state: "completed", label, transaction: String(data.fonepayTraceId ?? "") };
    }
    if (label === "pending") return { state: "open", label };
    if (["failed", "cancel", "cancelled", "canceled", "expired"].includes(label)) return { state: "closed", label };
    return null;
  } catch { return null; }
}
