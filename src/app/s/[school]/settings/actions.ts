"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertRole } from "@/lib/tenant";
import { createClient } from "@/lib/supabase/server";
import { fromZod, friendlyDbError, type ActionState } from "@/lib/action";

const time = z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, "Use HH:MM");

export async function saveSettings(slug: string, _: ActionState, form: FormData): Promise<ActionState> {
  const ctx = await assertRole(slug, ["proprietor"]);
  const parsed = z
    .object({
      name: z.string().trim().min(2, "Enter the school name").max(120),
      town: z.string().trim().max(120).transform((v) => v || null),
      brand_color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Pick a colour"),
      sms_sender: z.string().trim().transform((v) => v || null).refine((v) => v === null || /^[A-Za-z0-9 ]{1,11}$/.test(v), "Up to 11 letters or numbers"),
      attendance_cutoff: time,
      quiet_hours_start: time,
      quiet_hours_end: time,
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return fromZod(parsed.error);
  const modules = Object.fromEntries(
    ["finance", "attendance", "students", "staff", "academics", "communication", "reports"].map((k) => [k, form.get(`mod_${k}`) === "on"]),
  );
  const supabase = await createClient();
  const { error } = await supabase.from("schools").update({ ...parsed.data, modules }).eq("id", ctx.school.id);
  if (error) return { error: friendlyDbError(error) };
  revalidatePath(ctx.base, "layout");
  return { ok: true, message: "Settings saved." };
}
