"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/tenant";
import { slugProblem } from "@/lib/slug";
import { fromZod, friendlyDbError, type ActionState } from "@/lib/action";

const schema = z.object({
  name: z.string().trim().min(2, "Enter the school’s name").max(120),
  slug: z.string().trim().toLowerCase().superRefine((v, ctx) => {
    const p = slugProblem(v);
    if (p) ctx.addIssue({ code: "custom", message: p });
  }),
  town: z.string().trim().max(120).optional(),
  full_name: z.string().trim().min(2, "Enter your full name").max(120),
  sections: z.array(z.string()).min(1, "Pick at least one section"),
});

export async function createSchool(_: ActionState, form: FormData): Promise<ActionState> {
  const { supabase } = await requireUser("/schools/new");
  const parsed = schema.safeParse({
    name: form.get("name"),
    slug: form.get("slug"),
    town: form.get("town") || undefined,
    full_name: form.get("full_name"),
    sections: form.getAll("sections").map(String),
  });
  if (!parsed.success) return fromZod(parsed.error);
  const d = parsed.data;
  const { error } = await supabase.rpc("create_school", {
    p_name: d.name,
    p_slug: d.slug,
    p_full_name: d.full_name,
    p_town: d.town ?? null,
    p_sections: d.sections,
  });
  if (error) return { error: friendlyDbError(error), fieldErrors: /taken|slug/.test(error.message) ? { slug: "Taken" } : undefined };
  redirect(`/s/${d.slug}`);
}
