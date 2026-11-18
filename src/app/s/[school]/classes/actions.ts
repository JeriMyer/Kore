"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertRole, ADMIN_ROLES } from "@/lib/tenant";
import { createClient } from "@/lib/supabase/server";
import { fromZod, friendlyDbError, type ActionState } from "@/lib/action";

export async function addSection(slug: string, _: ActionState, form: FormData): Promise<ActionState> {
  const ctx = await assertRole(slug, ADMIN_ROLES);
  const parsed = z.object({ name: z.string().trim().min(1, "Name the section").max(60) }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return fromZod(parsed.error);
  const supabase = await createClient();
  const { count } = await supabase.from("sections").select("id", { count: "exact", head: true }).eq("school_id", ctx.school.id);
  const { error } = await supabase.from("sections").insert({ school_id: ctx.school.id, name: parsed.data.name, sort_order: (count ?? 0) + 1 });
  if (error) return { error: friendlyDbError(error) };
  revalidatePath(`${ctx.base}/classes`);
  return { ok: true, message: `${parsed.data.name} added.` };
}

export async function addClass(slug: string, _: ActionState, form: FormData): Promise<ActionState> {
  const ctx = await assertRole(slug, ADMIN_ROLES);
  const parsed = z
    .object({
      section_id: z.string().uuid("Pick a section"),
      name: z.string().trim().min(1, "Name the class").max(60),
      arm: z.string().trim().max(30).default(""),
      class_teacher_id: z.string().optional().transform((v) => (v ? v : null)),
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return fromZod(parsed.error);
  const supabase = await createClient();
  const { count } = await supabase.from("classes").select("id", { count: "exact", head: true }).eq("school_id", ctx.school.id);
  const { error } = await supabase.from("classes").insert({ ...parsed.data, school_id: ctx.school.id, sort_order: (count ?? 0) + 1 });
  if (error) return { error: friendlyDbError(error) };
  revalidatePath(`${ctx.base}/classes`);
  return { ok: true, message: `${parsed.data.name}${parsed.data.arm ? ` ${parsed.data.arm}` : ""} created.` };
}

export async function setClassTeacher(slug: string, classId: string, form: FormData) {
  const ctx = await assertRole(slug, ADMIN_ROLES);
  const teacher = String(form.get("class_teacher_id") ?? "");
  const supabase = await createClient();
  await supabase.from("classes").update({ class_teacher_id: teacher || null }).eq("id", classId).eq("school_id", ctx.school.id);
  revalidatePath(`${ctx.base}/classes`);
}

export async function deleteClass(slug: string, classId: string): Promise<ActionState> {
  const ctx = await assertRole(slug, ADMIN_ROLES);
  const supabase = await createClient();
  const { error } = await supabase.from("classes").delete().eq("id", classId).eq("school_id", ctx.school.id);
  if (error) return { error: /foreign key/.test(error.message) ? "Move the students out of this class before removing it." : friendlyDbError(error) };
  revalidatePath(`${ctx.base}/classes`);
  return { ok: true };
}
