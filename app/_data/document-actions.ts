"use server";

import { redirect } from "next/navigation";
import type { SubmissionState } from "@/app/_components/submission-form";
import { isDocumentKind, updateBookingDocument } from "./booking-documents";

export async function changeDocument(
  reference: string, scope: "staff" | "customer", action: "request" | "close-request" | "remove" | "upload", kind: string,
  _previous: SubmissionState, form: FormData,
): Promise<SubmissionState> {
  if (scope !== "staff" && scope !== "customer") return { error: "This document is unavailable." };
  let error: string | null;
  try {
    if (action === "request" || action === "close-request") {
      error = await updateBookingDocument(reference, scope, { action });
    } else if (action === "remove" && isDocumentKind(kind)) {
      error = await updateBookingDocument(reference, scope, { action, kind });
    } else if (action === "upload" && isDocumentKind(kind)) {
      const file = form.get("file");
      if (!(file instanceof File)) return { error: "Choose a PDF to upload." };
      error = await updateBookingDocument(reference, scope, { action, kind, file });
    } else {
      return { error: "This document action is unavailable." };
    }
  } catch {
    return { error: "The document could not be updated. Try again shortly." };
  }
  if (error) return { error };
  redirect(scope === "staff" ? `/staff/documents/${reference}` : `/account/${reference}/documents`);
}
