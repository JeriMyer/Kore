import Link from "next/link";
import { requireSchool, type SchoolContext } from "@/lib/tenant";
import { createClient } from "@/lib/supabase/server";
import { ButtonLink } from "@/components/ui/button";
import { Card, EmptyState, Kpi, PageHeader } from "@/components/ui/surface";
import { className as clsName, type ClassRow, type Section } from "@/lib/types";
import { describeAudit } from "@/lib/school";
import { Check } from "lucide-react";

export default async function Overview({ params }: PageProps<"/s/[school]">) {
  const { school } = await params;
  const ctx = await requireSchool(school);
  if (ctx.isAdmin) return <AdminOverview ctx={ctx} />;
  if (ctx.roles.includes("teacher")) return <TeacherOverview ctx={ctx} />;
  if (ctx.roles.includes("gate_officer")) return <GateOverview ctx={ctx} />;
  return <ParentOverview ctx={ctx} />;
}

const today = () =>
  new Date().toLocaleDateString("en-NG", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" });

async function AdminOverview({ ctx }: { ctx: SchoolContext }) {
  const supabase = await createClient();
  const sid = ctx.school.id;
  const count = (q: PromiseLike<{ count: number | null }>) => Promise.resolve(q).then((r) => r.count ?? 0);
  const [students, classes, staffActive, staffInvited, guardians, guardiansLinked, sections, classRows, studentRows, linkedStudents, audit] =
    await Promise.all([
      count(supabase.from("students").select("id", { count: "exact", head: true }).eq("school_id", sid).eq("status", "active")),
      count(supabase.from("classes").select("id", { count: "exact", head: true }).eq("school_id", sid)),
      count(supabase.from("school_members").select("id", { count: "exact", head: true }).eq("school_id", sid).eq("status", "active")),
      count(supabase.from("school_members").select("id", { count: "exact", head: true }).eq("school_id", sid).eq("status", "invited")),
      count(supabase.from("guardians").select("id", { count: "exact", head: true }).eq("school_id", sid)),
      count(supabase.from("guardians").select("id", { count: "exact", head: true }).eq("school_id", sid).not("user_id", "is", null)),
      supabase.from("sections").select("*").eq("school_id", sid).order("sort_order").then((r) => (r.data ?? []) as Section[]),
      supabase.from("classes").select("*").eq("school_id", sid).then((r) => (r.data ?? []) as ClassRow[]),
      supabase.from("students").select("id, class_id").eq("school_id", sid).eq("status", "active").then((r) => r.data ?? []),
      supabase.from("student_guardians").select("student_id").eq("school_id", sid).then((r) => new Set((r.data ?? []).map((x) => x.student_id))),
      ctx.isProprietor
        ? supabase.from("audit_log").select("id, action, table_name, new_data, old_data, at").eq("school_id", sid).order("at", { ascending: false }).limit(8).then((r) => r.data ?? [])
        : Promise.resolve([]),
    ]);

  const withoutParent = studentRows.filter((s) => !linkedStudents.has(s.id)).length;
  const bySection = sections.map((sec) => {
    const ids = new Set(classRows.filter((c) => c.section_id === sec.id).map((c) => c.id));
    return { name: sec.name, n: studentRows.filter((s) => ids.has(s.class_id)).length, classes: ids.size };
  });
  const checklist = [
    { done: Boolean(ctx.school.town) && ctx.school.brand_color.toUpperCase() !== "#0BA4DB", label: "Add your school’s colour and location", href: `${ctx.base}/settings`, only: ctx.isProprietor },
    { done: classes > 0, label: "Create your classes", href: `${ctx.base}/classes` },
    { done: students > 0, label: "Add or import your students", href: `${ctx.base}/students/import` },
    { done: students > 0 && withoutParent === 0, label: withoutParent ? `Add a parent for ${withoutParent} student${withoutParent === 1 ? "" : "s"}` : "Add a parent for every student", href: `${ctx.base}/students?missing=parent` },
    { done: staffActive + staffInvited > 1, label: "Invite your bursar and teachers", href: `${ctx.base}/staff`, only: ctx.isProprietor },
  ].filter((c) => c.only !== false);
  const setupDone = checklist.every((c) => c.done);
  const firstName = (await supabase.from("school_members").select("full_name").eq("school_id", sid).eq("user_id", ctx.userId).limit(1).maybeSingle()).data?.full_name?.split(" ")[0];

  return (
    <>
      <PageHeader
        crumb={`Overview · ${today()}`}
        title={`Welcome${firstName ? `, ${firstName}` : ""}.`}
        description={`${students} students on roll · ${classes} classes · ${staffActive} staff`}
        actions={
          <>
            <ButtonLink href={`${ctx.base}/students/new`} variant="ghost">Add student</ButtonLink>
            <ButtonLink href={`${ctx.base}/students/import`} variant="primary">Import students</ButtonLink>
          </>
        }
      />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Students on roll" value={students} sub={`${classes} classes`} href={`${ctx.base}/students`} />
        <Kpi label="Parents on file" value={guardians} sub={withoutParent ? <span className="text-warn">{withoutParent} students have no parent yet</span> : "Every student has a parent"} href={`${ctx.base}/students?missing=parent`} />
        <Kpi label="Parents using the app" value={guardians ? `${Math.round((guardiansLinked / guardians) * 100)}%` : "—"} sub={`${guardiansLinked} of ${guardians} signed in`} />
        <Kpi label="Staff" value={staffActive} sub={staffInvited ? `${staffInvited} invite${staffInvited === 1 ? "" : "s"} waiting` : "No invites waiting"} href={`${ctx.base}/staff`} />
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <section>
          <h2 className="mb-2.5 text-[15px] font-bold">{setupDone ? "Your school is set up" : "Get your school ready"}</h2>
          <Card className="overflow-hidden">
            {checklist.map((c) => (
              <Link key={c.label} href={c.href} className="flex items-center gap-3 border-b border-rule px-4 py-3 last:border-0 hover:bg-paper-2">
                <span className={`grid size-6 flex-none place-items-center rounded-full ${c.done ? "bg-ok text-white" : "border border-rule-2 text-transparent"}`}>
                  <Check size={14} strokeWidth={3} aria-hidden />
                </span>
                <span className={`flex-1 text-sm ${c.done ? "text-mute line-through" : "font-semibold text-ink"}`}>{c.label}</span>
                {!c.done && <span className="text-mute" aria-hidden>›</span>}
              </Link>
            ))}
          </Card>
          <h2 className="mb-2.5 mt-6 text-[15px] font-bold">Students by section</h2>
          <Card className="p-4">
            {bySection.length === 0 ? (
              <p className="text-sm text-mute">No sections yet. Add them on the Classes page.</p>
            ) : (
              bySection.map((s) => (
                <div key={s.name} className="grid grid-cols-[130px_minmax(0,1fr)_56px] items-center gap-3 py-1.5 text-sm">
                  <span className="truncate">{s.name}</span>
                  <span className="h-1.5 overflow-hidden rounded bg-paper-2">
                    <span className="block h-full rounded bg-brand" style={{ width: `${students ? Math.round((s.n / students) * 100) : 0}%` }} />
                  </span>
                  <b className="tabular text-right text-ink">{s.n}</b>
                </div>
              ))
            )}
          </Card>
        </section>
        <section>
          <h2 className="mb-2.5 text-[15px] font-bold">Recent changes</h2>
          {ctx.isProprietor ? (
            <Card className="overflow-hidden">
              {audit.length === 0 ? (
                <p className="p-4 text-sm text-mute">Changes to students, staff and settings will appear here.</p>
              ) : (
                audit.map((a) => (
                  <div key={a.id} className="flex items-start justify-between gap-3 border-b border-rule px-4 py-2.5 text-sm last:border-0">
                    <span className="min-w-0 text-body">{describeAudit(a)}</span>
                    <time className="tabular flex-none text-xs text-mute">
                      {new Date(a.at).toLocaleString("en-NG", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" })}
                    </time>
                  </div>
                ))
              )}
            </Card>
          ) : (
            <Card className="p-4 text-sm text-mute">The proprietor sees the full change log.</Card>
          )}
        </section>
      </div>
    </>
  );
}

async function TeacherOverview({ ctx }: { ctx: SchoolContext }) {
  const supabase = await createClient();
  const { data: me } = await supabase.from("school_members").select("id, full_name").eq("school_id", ctx.school.id).eq("user_id", ctx.userId).eq("role", "teacher").maybeSingle();
  const { data: classes } = await supabase.from("classes").select("*").eq("school_id", ctx.school.id).eq("class_teacher_id", me?.id ?? "00000000-0000-0000-0000-000000000000");
  const { data: kids } = await supabase.from("students").select("id, class_id").eq("school_id", ctx.school.id).eq("status", "active");
  return (
    <>
      <PageHeader crumb={today()} title={`Good day${me ? `, ${me.full_name.split(" ")[0]}` : ""}.`} description="Your classes at a glance." />
      {(classes ?? []).length === 0 ? (
        <EmptyState title="No class assigned to you yet">The school office assigns class teachers on the Classes page. Once they do, your class appears here.</EmptyState>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {(classes as ClassRow[]).map((c) => (
            <Kpi key={c.id} label={clsName(c)} value={(kids ?? []).filter((k) => k.class_id === c.id).length} sub="students" href={`${ctx.base}/students?class=${c.id}`} />
          ))}
        </div>
      )}
    </>
  );
}

async function GateOverview({ ctx }: { ctx: SchoolContext }) {
  const supabase = await createClient();
  const { count } = await supabase.from("students").select("id", { count: "exact", head: true }).eq("school_id", ctx.school.id).eq("status", "active");
  return (
    <>
      <PageHeader crumb={today()} title="Main gate" description={`${count ?? 0} students on roll`} />
      <Card className="p-5">
        <p className="text-sm text-body">Look up any child by name to confirm who they are.</p>
        <ButtonLink href={`${ctx.base}/students`} variant="primary" className="mt-4">Find a student</ButtonLink>
      </Card>
    </>
  );
}

async function ParentOverview({ ctx }: { ctx: SchoolContext }) {
  const supabase = await createClient();
  const { data: kids } = await supabase.from("students").select("id, first_name, last_name, class_id").eq("school_id", ctx.school.id);
  const { data: classes } = await supabase.from("classes").select("id, name, arm").eq("school_id", ctx.school.id);
  const cls = new Map((classes ?? []).map((c) => [c.id, clsName(c)]));
  return (
    <>
      <PageHeader crumb={today()} title="Hello." description={`Your children at ${ctx.school.name}.`} />
      <div className="grid gap-3 sm:grid-cols-2">
        {(kids ?? []).map((k) => (
          <Link key={k.id} href={`${ctx.base}/children`} className="rounded-[var(--radius-card)] border border-rule bg-surface p-4 hover:border-brand">
            <p className="font-semibold text-ink">{k.first_name} {k.last_name}</p>
            <p className="text-sm text-mute">{cls.get(k.class_id)}</p>
          </Link>
        ))}
      </div>
    </>
  );
}
