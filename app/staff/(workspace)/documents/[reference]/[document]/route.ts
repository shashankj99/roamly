import { downloadBookingDocument, isDocumentKind } from "@/app/_data/booking-documents";

export async function GET(_request: Request, { params }: RouteContext<"/staff/documents/[reference]/[document]">) {
  const { reference, document } = await params;
  if (!isDocumentKind(document)) return new Response(null, { status: 404 });
  return downloadBookingDocument(reference, document, "staff");
}
