import { reconcileRedirectGateway } from "@/app/_data/khalti";

export async function GET(request: Request, { params }: RouteContext<"/account/payment-return/esewa/[id]">) {
  const { id } = await params;
  const attempt = await reconcileRedirectGateway("esewa", id, new URL(request.url).searchParams);
  return new Response(null, {
    status: 303,
    headers: {
      Location: attempt ? `/account/${attempt.booking_reference}/checkout` : "/account",
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}
