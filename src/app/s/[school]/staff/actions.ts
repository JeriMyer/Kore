"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertRole } from "@/lib/tenant";
import { createClient } from "@/lib/supabase/server";
import { normalisePhone } from "@/lib/phone";
import { fromZod, friendlyDbError, type ActionState } from "@/lib/action";

const ROLES = ["proprietor", "bursar", "head_teacher", "teacher", "gate_officer"] as const;

export async function inviteStaff(slug: string, _: ActionState, form: FormData): Promise<ActionState> {
  const ctx = await assertRole(slug, ["proprietor"]);
  const parsed = z
    .object({
      full_name: z.string().trim().min(2, "Enter their full name").max(120),
      phone: z.string().transform((v, c) => {
        const p = normalisePhone(v);
        if (!p) c.addIssue({ code: "custom", message: "Enter a valid phone number" });
        return p;
      }),
      role: z.enum(ROLES, { message: "Pick a role" }),
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return fromZod(parsed.error);
  const supabase = await createClient();
  const { error } = await supabase.from("school_members").insert({ school_id: ctx.school.id, ...parsed.data, status: "invited" });
  if (error) return { error: friendlyDbError(error) };
  revalidatePath(`${ctx.base}/staff`);
  return { ok: true, message: `${parsed.data.full_name} is invited. They sign in with their phone number to join.` };
}

export async function updateMember(slug: string, id: string, form: FormData): Promise<ActionState> {
  const ctx = await assertRole(slug, ["proprietor"]);
  const role = form.get("role");
  const status = form.get("status");
  const patch: Record<string, string> = {};
  if (typeof role === "string" && (ROLES as readonly string[]).includes(role)) patch.role = role;
  if (status === "active" || status === "suspended") patch.status = status;
  const supabase = await createClient();
  const { error } = await supabase.from("school_members").update(patch).eq("id", id).eq("school_id", ctx.school.id);
  if (error) return { error: friendlyDbError(error) };
  revalidatePath(`${ctx.base}/staff`);
  return { ok: true };
}

export async function removeMember(slug: string, id: string): Promise<ActionState> {
  const ctx = await assertRole(slug, ["proprietor"]);
  const supabase = await createClient();
  const { error } = await supabase.from("school_members").delete().eq("id", id).eq("school_id", ctx.school.id);
  if (error) return { error: friendlyDbError(error) };
  revalidatePath(`${ctx.base}/staff`);
  return { ok: true };
}
