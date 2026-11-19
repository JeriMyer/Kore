"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { normalisePhone } from "@/lib/phone";
import type { ActionState } from "@/lib/action";

export type SignInState = ActionState & { phone?: string; step?: "phone" | "code" };

const safeNext = (next: unknown) => {
  const n = typeof next === "string" ? next : "";
  return n.startsWith("/") && !n.startsWith("//") ? n : "/schools";
};

export async function sendCode(_: SignInState, form: FormData): Promise<SignInState> {
  const phone = normalisePhone(String(form.get("phone") ?? ""));
  if (!phone) {
    return { step: "phone", error: "Enter a valid phone number, for example 0803 123 4567.", fieldErrors: { phone: "Not a valid number" } };
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({ phone });
  if (error) {
    return { step: "phone", phone, error: `We couldn’t send a code to that number. ${error.message}` };
  }
  return { step: "code", phone, ok: true, message: "We sent a 6-digit code by SMS." };
}

const codeSchema = z.object({
  phone: z.string().regex(/^\+[1-9][0-9]{7,14}$/),
  code: z.string().trim().regex(/^[0-9]{6}$/, "Enter the 6-digit code"),
});

export async function verifyCode(_: SignInState, form: FormData): Promise<SignInState> {
  const parsed = codeSchema.safeParse({ phone: form.get("phone"), code: form.get("code") });
  const phone = String(form.get("phone") ?? "");
  if (!parsed.success) {
    return { step: "code", phone, error: "Enter the 6-digit code from the SMS.", fieldErrors: { code: "6 digits" } };
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ phone: parsed.data.phone, token: parsed.data.code, type: "sms" });
  if (error) {
    const expired = /expired/i.test(error.message);
    return {
      step: "code",
      phone,
      error: expired
        ? `That code has expired or doesn’t match. Tap “Send a new code” and enter it within a few minutes. (${error.message})`
        : `That code didn’t work. Check it, or send a new one. (${error.message})`,
    };
  }
  // Link any staff invites or guardian records waiting for this number.
  await supabase.rpc("claim_by_phone");
  redirect(safeNext(form.get("next")));
}
