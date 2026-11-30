"use server";

import { redirect } from "next/navigation";
import { signInStaff } from "@/app/_data/staff-session";

export async function loginStaff(portal: "agency" | "admin", _previous: string, form: FormData): Promise<string> {
  const email = form.get("email");
  const password = form.get("password");
  const rejected = "Couldn’t sign in with those details. Check your email and password or try again in a minute.";

  if ((portal !== "agency" && portal !== "admin") || typeof email !== "string" || email.length > 254 || typeof password !== "string" || !password || password.length > 128) {
    return rejected;
  }

  let role;
  try {
    role = await signInStaff(email.trim().toLowerCase(), password, portal);
  } catch {
    return "Staff sign-in is temporarily unavailable. Try again shortly.";
  }

  if (!role) return rejected;
  redirect(role === "admin" ? "/admin" : role === "agent" ? "/staff/assignments" : "/staff/dashboard");
}
