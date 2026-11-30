import { downloadBookingDocument, isBookingReference, isDocumentKind } from "@/app/_data/booking-documents";
import { readCustomerVoucher } from "@/app/_data/customer-trips";

export async function GET(_request: Request, { params }: RouteContext<"/account/[reference]/[document]">) {
  const { reference, document } = await params;
  if (isDocumentKind(document)) return downloadBookingDocument(reference, document, "customer");
  if (!isBookingReference(reference) || document !== "voucher") return new Response(null, { status: 404 });
  const voucher = await readCustomerVoucher(reference);
  if (!voucher) return new Response(null, { status: 404, headers: { "Cache-Control": "private, no-store" } });
  return new Response(voucher, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Disposition": `attachment; filename="${reference}-voucher.txt"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
