"use server";

import { revalidatePath } from "next/cache";
import type { SubmissionState } from "@/app/_components/submission-form";
import { writeTransaction } from "@/app/_data/database";
import { requireStaff } from "@/app/_data/staff-session";

export async function cancelReservation(reference: string, _state: SubmissionState, form: FormData): Promise<SubmissionState> {
  const staff = await requireStaff();
  if (!staff.canManageBookings || form.get("confirm") !== "yes") return { error: "Confirm the cancellation before continuing." };
  const cancelled = writeTransaction((db) => db.prepare(`
    UPDATE direct_bookings SET status = 'cancelled', cancelled_by = ?, cancelled_at = ?
    WHERE reference = ? AND status = 'confirmed' AND EXISTS (
      SELECT 1 FROM staff_users WHERE id = ? AND disabled_at IS NULL AND is_agent = 0 AND can_manage_bookings = 1
    )
  `).run(staff.id, new Date().toISOString(), reference, staff.id).changes);
  if (!cancelled) return { error: "This reservation is no longer available to cancel." };
  revalidatePath("/staff/bookings", "layout");
  return { receipt: "Reservation cancelled. Availability has been released." };
}
