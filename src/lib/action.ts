import { z } from "zod";

/** The result every form Server Action returns, read by useActionState on the client. */
export type ActionState = {
  ok?: boolean;
  message?: string;
  error?: string;
  fieldErrors?: Record<string, string>;
};

export const initialState: ActionState = {};

export function fromZod(error: z.ZodError): ActionState {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  return { error: "Check the highlighted fields.", fieldErrors };
}

/** Turns Postgres/Supabase errors into sentences a school admin can act on. */
export function friendlyDbError(e: { message?: string; code?: string } | null | undefined): string {
  const msg = e?.message ?? "";
  if (e?.code === "23505" || /duplicate key|already exists|is taken/i.test(msg)) {
    if (/admission_no/.test(msg)) return "Another student already has that admission number.";
    if (/phone/.test(msg)) return "Someone with that phone number is already listed.";
    if (/web address is taken|slug/.test(msg)) return "That web address is taken. Try another.";
    if (/name/.test(msg)) return "That name is already in use.";
    return "That record already exists.";
  }
  if (/at least one active proprietor/.test(msg)) return "A school must keep at least one active proprietor.";
  if (/row-level security|permission denied/.test(msg)) return "You don’t have permission to do that in this school.";
  if (/foreign key/.test(msg)) return "That record is still in use, so it can’t be changed or removed.";
  return msg || "Something went wrong. Try again.";
}
