import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { requireSchool } from "@/lib/tenant";
import { createClient } from "@/lib/supabase/server";
import { ButtonLink } from "@/components/ui/button";
import { Avatar, EmptyState, PageHeader, Pill, TableWrap, td, th } from "@/components/ui/surface";
import { Input, Select } from "@/components/ui/form";
import { formatPhone } from "@/lib/phone";
import { className, type ClassRow, type Student } from "@/lib/types";

export const metadata: Metadata = { title: "Students" };

const PAGE = 50;

export default async function StudentsPage({ params, searchParams }: PageProps<"/s/[school]/students">) {
  const { school } = await params;
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const cls = typeof sp.class === "string" ? sp.class : "";
  const missing = sp.missing === "parent";
  const page = Math.max(1, Number(sp.page) || 1);
  const ctx = await requireSchool(school);
  // Staff only. Parents see their own children under My children.
  if (ctx.roles.length === 0) notFound();
  const supabase = await createClient();
  const sid = ctx.school.id;

  const { data: classesData } = await supabase.from("classes").select("*").eq("school_id", sid).order("sort_order").order("name");
  const classes = (classesData ?? []) as ClassRow[];
  const classById = new Map(classes.map((c) => [c.id, className(c)]));

  let linkedIds: string[] | null = null;
  if (missing) {
    const { data } = await supabase.from("student_guardians").select("student_id").eq("school_id", sid);
    linkedIds = [...new Set((data ?? []).map((r) => r.student_id as string))];
  }

  let query = supabase.from("students").select("*", { count: "exact" }).eq("school_id", sid).eq("status", "active");
  if (cls) query = query.eq("class_id", cls);
  if (q) {
    const term = q.replace(/[%,()]/g, " ");
    query = query.or(`first_name.ilike.%${term}%,last_name.ilike.%${term}%,admission_no.ilike.%${term}%`);
  }
  if (linkedIds && linkedIds.length) query = query.not("id", "in", `(${linkedIds.join(",")})`);
  const { data, count } = await query.order("last_name").order("first_name").range((page - 1) * PAGE, page * PAGE - 1);
  const students = (data ?? []) as Student[];

  // Primary parent per student (only returned where the caller may see parents).
  const { data: links } = students.length
    ? await supabase
        .from("student_guardians")
        .select("student_id, is_primary, guardians(full_name, phone)")
        .in("student_id", students.map((s) => s.id))
    : { data: [] };
  const parentOf = new Map<string, { full_name: string; phone: string }>();
  for (const l of (links ?? []) as unknown as { student_id: string; is_primary: boolean; guardians: { full_name: string; phone: string } | null }[]) {
    if (l.guardians && (l.is_primary || !parentOf.has(l.student_id))) parentOf.set(l.student_id, l.guardians);
  }

  const total = count ?? 0;
  const teacherOnly = !ctx.isAdmin && ctx.roles.includes("teacher");
  const gateOnly = !ctx.isAdmin && !ctx.roles.includes("teacher");
  const qs = (p: number) => {
    const u = new URLSearchParams();
    if (q) u.set("q", q);
    if (cls) u.set("class", cls);
    if (missing) u.set("missing", "parent");
    if (p > 1) u.set("page", String(p));
    return `?${u.toString()}`;
  };

  return (
    <>
      <PageHeader
        crumb={teacherOnly ? "My class" : "Students"}
        title={teacherOnly ? "Students in my class" : missing ? "Students without a parent on file" : "Student directory"}
        description={`${total} ${total === 1 ? "student" : "students"}${cls ? ` in ${classById.get(cls)}` : ""}`}
        actions={
          ctx.isAdmin && (
            <>
              <ButtonLink href={`${ctx.base}/students/import`} variant="ghost">Import from spreadsheet</ButtonLink>
              <ButtonLink href={`${ctx.base}/students/new`} variant="primary">Add student</ButtonLink>
            </>
          )
        }
      />
      <form className="mb-3 flex flex-wrap items-center gap-2" role="search">
        <Input name="q" defaultValue={q} placeholder="Search by name or admission number" className="min-w-56 flex-1" aria-label="Search students" />
        {!teacherOnly && (
          <Select name="class" defaultValue={cls} className="w-auto" aria-label="Class">
            <option value="">All classes</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>{className(c)}</option>
            ))}
          </Select>
        )}
        {missing && <input type="hidden" name="missing" value="parent" />}
        <button className="h-10 rounded-lg bg-ink px-4 text-sm font-semibold text-white">Search</button>
        {ctx.isAdmin && (
          <Link href={missing ? "?" : "?missing=parent"} className="rounded-full border border-rule-2 bg-surface px-3 py-1.5 text-xs font-semibold text-body">
            {missing ? "Show all students" : "Only those without a parent"}
          </Link>
        )}
      </form>

      {students.length === 0 ? (
        <EmptyState
          title={q || cls || missing ? "No students match" : "No students yet"}
          action={ctx.isAdmin && !q && !cls && !missing ? <ButtonLink href={`${ctx.base}/students/import`} variant="primary">Import your roster</ButtonLink> : undefined}
        >
          {q || cls || missing ? "Try a different name, or clear the filters." : ctx.isAdmin ? "Import your class lists from a spreadsheet, or add students one at a time." : "Students appear here once the school office adds them."}
        </EmptyState>
      ) : (
        <TableWrap>
          <table className="w-full border-collapse">
            <thead>
              <tr>
                <th className={th}>Student</th>
                <th className={th}>Class</th>
                {!gateOnly && <th className={th}>Parent</th>}
              </tr>
            </thead>
            <tbody>
              {students.map((s) => {
                const p = parentOf.get(s.id);
                return (
                  <tr key={s.id} className="hover:bg-paper-2">
                    <td className={td}>
                      <Link href={`${ctx.base}/students/${s.id}`} className="flex items-center gap-2.5">
                        <Avatar name={`${s.first_name} ${s.last_name}`} size={30} />
                        <span>
                          <span className="block font-semibold text-ink">{s.first_name} {s.last_name}</span>
                          <span className="block text-xs text-mute">{s.admission_no}</span>
                        </span>
                      </Link>
                    </td>
                    <td className={td}>{classById.get(s.class_id) ?? "—"}</td>
                    {!gateOnly && (
                      <td className={td}>
                        {p ? (
                          <>
                            <span className="block">{p.full_name}</span>
                            <span className="tabular block text-xs text-mute">{formatPhone(p.phone)}</span>
                          </>
                        ) : (
                          <Pill tone="warn">No parent yet</Pill>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="flex items-center justify-between px-4 py-3 text-xs text-mute">
            <span>
              Showing {(page - 1) * PAGE + 1}–{Math.min(page * PAGE, total)} of {total}
            </span>
            <span className="flex gap-3">
              {page > 1 && <Link className="font-semibold text-brand-ink" href={qs(page - 1)}>Previous</Link>}
              {page * PAGE < total && <Link className="font-semibold text-brand-ink" href={qs(page + 1)}>Next</Link>}
            </span>
          </div>
        </TableWrap>
      )}
    </>
  );
}
