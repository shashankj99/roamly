import { reconcileKhalti, reconcileRedirectGateway } from "@/app/_data/khalti";

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const gateway = query.get("gateway") ?? (query.has("PRN") ? "fonepay" : "khalti");
  const attempt = gateway === "esewa" ? await reconcileRedirectGateway("esewa", query.get("id") ?? "", query)
    : gateway === "fonepay" ? await reconcileRedirectGateway("fonepay", query.get("PRN") ?? "", query)
    : await reconcileKhalti(query.get("pidx") ?? "");
  const location = attempt ? `/account/${attempt.booking_reference}/checkout` : "/account";
  return new Response(null, { status: 303, headers: { Location: location, "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } });
}
