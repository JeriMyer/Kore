"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { assertRole, ADMIN_ROLES, requireSchool } from "@/lib/tenant";
import { createClient } from "@/lib/supabase/server";
import { normalisePhone } from "@/lib/phone";
import { fromZod, friendlyDbError, type ActionState } from "@/lib/action";
import { schoolInitials } from "@/lib/school";

const optionalText = (max: number) =>
  z.string().trim().max(max).optional().transform((v) => (v ? v : null));

const phoneField = z.string().trim().transform((v, ctx) => {
  if (!v) return null;
  const p = normalisePhone(v);
  if (!p) ctx.addIssue({ code: "custom", message: "Enter a valid phone number" });
  return p;
});

const studentSchema = z.object({
  first_name: z.string().trim().min(1, "Enter a first name").max(60),
  last_name: z.string().trim().min(1, "Enter a surname").max(60),
  other_names: optionalText(120),
  class_id: z.string().uuid("Pick a class"),
  admission_no: optionalText(40),
  gender: z.enum(["F", "M", ""]).optional().transform((v) => (v ? v : null)),
  date_of_birth: z.string().optional().transform((v) => (v ? v : null)),
});

const guardianSchema = z.object({
  parent_name: optionalText(120),
  parent_phone: phoneField,
  relationship: z.string().trim().max(40).optional().transform((v) => v || "Parent"),
});

/** Next admission number for the school: ABC/2026/0001. */
async function nextAdmissionNumbers(schoolId: string, schoolName: string, howMany: number) {
  const supabase = await createClient();
  const prefix = `${schoolInitials(schoolName) || "SCH"}/${new Date().getFullYear()}/`;
  const { data } = await supabase.from("students").select("admission_no").eq("school_id", schoolId).like("admission_no", `${prefix}%`);
  let max = 0;
  for (const r of data ?? []) {
    const n = Number(r.admission_no.slice(prefix.length));
    if (Number.isFinite(n) && n > max) max = n;
  }
  return Array.from({ length: howMany }, (_, i) => `${prefix}${String(max + i + 1).padStart(4, "0")}`);
}

/** Finds the guardian with this phone in the school, or creates one. */
async function ensureGuardian(schoolId: string, name: string, phone: string) {
  const supabase = await createClient();
  const { data: existing } = await supabase.from("guardians").select("id").eq("school_id", schoolId).eq("phone", phone).maybeSingle();
  if (existing) return existing.id as string;
  const { data, error } = await supabase.from("guardians").insert({ school_id: schoolId, full_name: name, phone }).select("id").single();
  if (error) throw error;
  return data.id as string;
}

export async function addStudent(slug: string, _: ActionState, form: FormData): Promise<ActionState> {
  const ctx = await assertRole(slug, ADMIN_ROLES);
  const s = studentSchema.safeParse(Object.fromEntries(form));
  const g = guardianSchema.safeParse(Object.fromEntries(form));
  if (!s.success) return fromZod(s.error);
  if (!g.success) return fromZod(g.error);
  if ((g.data.parent_name && !g.data.parent_phone) || (!g.data.parent_name && g.data.parent_phone)) {
    return { error: "Add both the parent’s name and phone, or leave both empty.", fieldErrors: { parent_name: "Needed with phone", parent_phone: "Needed with name" } };
  }
  const supabase = await createClient();
  const admission_no = s.data.admission_no ?? (await nextAdmissionNumbers(ctx.school.id, ctx.school.name, 1))[0];
  const { data: student, error } = await supabase
    .from("students")
    .insert({ ...s.data, admission_no, school_id: ctx.school.id })
    .select("id")
    .single();
  if (error) return { error: friendlyDbError(error) };
  if (g.data.parent_name && g.data.parent_phone) {
    try {
      const gid = await ensureGuardian(ctx.school.id, g.data.parent_name, g.data.parent_phone);
      const { error: le } = await supabase.from("student_guardians").insert({
        school_id: ctx.school.id, student_id: student.id, guardian_id: gid, relationship: g.data.relationship, is_primary: true,
      });
      if (le) throw le;
    } catch (e) {
      return { error: `Student added, but the parent could not be saved: ${friendlyDbError(e as Error)}` };
    }
  }
  revalidatePath(`${ctx.base}`, "layout");
  redirect(`${ctx.base}/students/${student.id}?added=1`);
}

export async function updateStudent(slug: string, id: string, _: ActionState, form: FormData): Promise<ActionState> {
  const ctx = await assertRole(slug, ADMIN_ROLES);
  const parsed = studentSchema.extend({ status: z.enum(["active", "withdrawn", "graduated"]) }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return fromZod(parsed.error);
  const { admission_no, ...rest } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase
    .from("students")
    .update({ ...rest, ...(admission_no ? { admission_no } : {}) })
    .eq("id", id)
    .eq("school_id", ctx.school.id);
  if (error) return { error: friendlyDbError(error) };
  revalidatePath(`${ctx.base}/students`, "layout");
  return { ok: true, message: "Saved." };
}

export async function addGuardianToStudent(slug: string, studentId: string, _: ActionState, form: FormData): Promise<ActionState> {
  const ctx = await assertRole(slug, ADMIN_ROLES);
  const parsed = z
    .object({
      full_name: z.string().trim().min(2, "Enter the parent’s name").max(120),
      phone: phoneField.refine((v) => v !== null, "Enter a phone number"),
      relationship: z.string().trim().min(1).max(40),
      can_pickup: z.string().optional(),
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return fromZod(parsed.error);
  const supabase = await createClient();
  try {
    const gid = await ensureGuardian(ctx.school.id, parsed.data.full_name, parsed.data.phone!);
    const { count } = await supabase.from("student_guardians").select("guardian_id", { count: "exact", head: true }).eq("student_id", studentId);
    const { error } = await supabase.from("student_guardians").insert({
      school_id: ctx.school.id, student_id: studentId, guardian_id: gid,
      relationship: parsed.data.relationship, can_pickup: parsed.data.can_pickup === "on", is_primary: (count ?? 0) === 0,
    });
    if (error) throw error;
  } catch (e) {
    return { error: friendlyDbError(e as Error) };
  }
  revalidatePath(`${ctx.base}/students/${studentId}`);
  return { ok: true, message: "Parent added. They can sign in with that phone number." };
}

export async function removeGuardianLink(slug: string, studentId: string, guardianId: string) {
  const ctx = await assertRole(slug, ADMIN_ROLES);
  const supabase = await createClient();
  await supabase.from("student_guardians").delete().eq("student_id", studentId).eq("guardian_id", guardianId).eq("school_id", ctx.school.id);
  revalidatePath(`${ctx.base}/students/${studentId}`);
}

export async function addPickupAdult(slug: string, studentId: string, _: ActionState, form: FormData): Promise<ActionState> {
  const ctx = await requireSchool(slug);
  const parsed = z
    .object({
      full_name: z.string().trim().min(2, "Enter the adult’s full name").max(120),
      relationship: z.string().trim().min(1, "Say who they are").max(40),
      phone: phoneField,
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return fromZod(parsed.error);
  const supabase = await createClient();
  const { error } = await supabase.from("pickup_adults").insert({ school_id: ctx.school.id, student_id: studentId, ...parsed.data });
  if (error) return { error: friendlyDbError(error) };
  revalidatePath(`${ctx.base}`, "layout");
  return { ok: true, message: `${parsed.data.full_name} can now collect this child.` };
}

export async function removePickupAdult(slug: string, id: string) {
  const ctx = await requireSchool(slug);
  const supabase = await createClient();
  await supabase.from("pickup_adults").delete().eq("id", id).eq("school_id", ctx.school.id);
  revalidatePath(`${ctx.base}`, "layout");
}

// ---------------------------------------------------------------------------
// Roster import

const importRow = z.object({
  first_name: z.string().trim().min(1).max(60),
  last_name: z.string().trim().min(1).max(60),
  class_name: z.string().trim().min(1).max(90),
  admission_no: z.string().trim().max(40).optional(),
  gender: z.enum(["F", "M"]).optional(),
  date_of_birth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  parent_name: z.string().trim().max(120).optional(),
  parent_phone: z.string().regex(/^\+[1-9][0-9]{7,14}$/).optional(),
  relationship: z.string().trim().max(40).optional(),
});
export type ImportRow = z.infer<typeof importRow>;

export type ImportResult = ActionState & { created?: number; parents?: number; classesCreated?: number };

export async function importStudents(
  slug: string,
  rows: ImportRow[],
  opts: { createMissingClasses: boolean; sectionId: string | null },
): Promise<ImportResult> {
  const ctx = await assertRole(slug, ADMIN_ROLES);
  if (rows.length === 0) return { error: "There are no rows to import." };
  if (rows.length > 2000) return { error: "Import up to 2,000 students at a time." };
  const parsed = z.array(importRow).safeParse(rows);
  if (!parsed.success) return { error: "Some rows are invalid. Fix the highlighted rows and try again." };
  const supabase = await createClient();
  const sid = ctx.school.id;

  const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
  const { data: classes } = await supabase.from("classes").select("id, name, arm").eq("school_id", sid);
  const classMap = new Map((classes ?? []).map((c) => [norm(c.arm ? `${c.name} ${c.arm}` : c.name), c.id as string]));
  const missing = [...new Set(parsed.data.map((r) => norm(r.class_name)).filter((n) => !classMap.has(n)))];
  let classesCreated = 0;
  if (missing.length) {
    if (!opts.createMissingClasses || !opts.sectionId) {
      return { error: `These classes don’t exist yet: ${missing.join(", ")}. Create them first, or tick “Create missing classes”.` };
    }
    const original = new Map(parsed.data.map((r) => [norm(r.class_name), r.class_name.trim()]));
    const { data: made, error } = await supabase
      .from("classes")
      .insert(missing.map((n, i) => ({ school_id: sid, section_id: opts.sectionId, name: original.get(n)!, sort_order: 100 + i })))
      .select("id, name, arm");
    if (error) return { error: friendlyDbError(error) };
    for (const c of made ?? []) classMap.set(norm(c.name), c.id);
    classesCreated = made?.length ?? 0;
  }

  const needNumbers = parsed.data.filter((r) => !r.admission_no).length;
  const numbers = await nextAdmissionNumbers(sid, ctx.school.name, needNumbers);
  let n = 0;
  const studentRows = parsed.data.map((r) => ({
    school_id: sid,
    class_id: classMap.get(norm(r.class_name))!,
    first_name: r.first_name,
    last_name: r.last_name,
    admission_no: r.admission_no || numbers[n++],
    gender: r.gender ?? null,
    date_of_birth: r.date_of_birth ?? null,
  }));
  const { data: created, error: se } = await supabase.from("students").insert(studentRows).select("id, admission_no");
  if (se) return { error: friendlyDbError(se) };
  const idByAdm = new Map((created ?? []).map((c) => [c.admission_no, c.id as string]));

  // Parents: one guardian per phone, shared by siblings.
  const withParent = parsed.data.map((r, i) => ({ r, adm: studentRows[i].admission_no })).filter((x) => x.r.parent_phone && x.r.parent_name);
  const phones = [...new Set(withParent.map((x) => x.r.parent_phone!))];
  let parents = 0;
  if (phones.length) {
    const { data: existing } = await supabase.from("guardians").select("id, phone").eq("school_id", sid).in("phone", phones);
    const gByPhone = new Map((existing ?? []).map((g) => [g.phone, g.id as string]));
    const toCreate = phones.filter((p) => !gByPhone.has(p)).map((p) => ({ school_id: sid, phone: p, full_name: withParent.find((x) => x.r.parent_phone === p)!.r.parent_name! }));
    if (toCreate.length) {
      const { data: g, error: ge } = await supabase.from("guardians").insert(toCreate).select("id, phone");
      if (ge) return { error: `Students imported, but parents could not be saved: ${friendlyDbError(ge)}`, created: created?.length };
      for (const x of g ?? []) gByPhone.set(x.phone, x.id);
      parents = g?.length ?? 0;
    }
    const links = withParent.map((x) => ({
      school_id: sid, student_id: idByAdm.get(x.adm)!, guardian_id: gByPhone.get(x.r.parent_phone!)!,
      relationship: x.r.relationship || "Parent", is_primary: true,
    }));
    const { error: le } = await supabase.from("student_guardians").insert(links);
    if (le) return { error: `Students imported, but some parent links failed: ${friendlyDbError(le)}`, created: created?.length };
  }

  revalidatePath(ctx.base, "layout");
  return { ok: true, created: created?.length ?? 0, parents, classesCreated, message: "Import complete." };
}
