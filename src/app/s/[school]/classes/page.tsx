import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSchool } from "@/lib/tenant";
import { createClient } from "@/lib/supabase/server";
import { Card, EmptyState, PageHeader } from "@/components/ui/surface";
import { className, type ClassRow, type Member, type Section } from "@/lib/types";
import { addClass, addSection, deleteClass, setClassTeacher } from "./actions";
import { AddClassForm, AddSectionForm, DeleteClassButton, TeacherSelect } from "./forms";

export const metadata: Metadata = { title: "Classes" };

export default async function ClassesPage({ params }: PageProps<"/s/[school]/classes">) {
  const { school } = await params;
  const ctx = await requireSchool(school);
  if (!ctx.isAdmin) notFound();
  const supabase = await createClient();
  const sid = ctx.school.id;
  const [{ data: sec }, { data: cls }, { data: mem }, { data: stu }] = await Promise.all([
    supabase.from("sections").select("*").eq("school_id", sid).order("sort_order"),
    supabase.from("classes").select("*").eq("school_id", sid).order("sort_order").order("name"),
    supabase.from("school_members").select("*").eq("school_id", sid).in("role", ["teacher", "head_teacher"]).neq("status", "suspended"),
    supabase.from("students").select("class_id").eq("school_id", sid).eq("status", "active"),
  ]);
  const sections = (sec ?? []) as Section[];
  const classes = (cls ?? []) as ClassRow[];
  const teachers = ((mem ?? []) as Member[]).map((m) => ({ id: m.id, label: `${m.full_name}${m.status === "invited" ? " (invited)" : ""}` }));
  const counts = new Map<string, number>();
  for (const s of stu ?? []) counts.set(s.class_id, (counts.get(s.class_id) ?? 0) + 1);

  return (
    <>
      <PageHeader crumb="Classes" title="Sections and classes" description={`${classes.length} classes across ${sections.length} sections`} />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-5">
          {sections.length === 0 && <EmptyState title="No sections yet">Add a section such as Primary or Junior Secondary, then create classes inside it.</EmptyState>}
          {sections.map((s) => {
            const list = classes.filter((c) => c.section_id === s.id);
            return (
              <section key={s.id}>
                <h2 className="mb-2 flex items-baseline justify-between text-[15px] font-bold">
                  {s.name}
                  <span className="text-xs font-medium text-mute">{list.reduce((t, c) => t + (counts.get(c.id) ?? 0), 0)} students</span>
                </h2>
                <Card className="overflow-hidden">
                  {list.length === 0 ? (
                    <p className="px-4 py-3 text-sm text-mute">No classes in {s.name} yet.</p>
                  ) : (
                    list.map((c) => (
                      <div key={c.id} className="flex flex-wrap items-center gap-3 border-b border-rule px-4 py-2.5 last:border-0">
                        <Link href={`${ctx.base}/students?class=${c.id}`} className="min-w-28 flex-1 font-semibold text-ink hover:text-brand-ink">{className(c)}</Link>
                        <span className="tabular w-24 text-sm text-mute">{counts.get(c.id) ?? 0} students</span>
                        <TeacherSelect action={setClassTeacher.bind(null, school, c.id)} teachers={teachers} current={c.class_teacher_id} />
                        {!counts.get(c.id) && <DeleteClassButton action={deleteClass.bind(null, school, c.id)} label={className(c)} />}
                      </div>
                    ))
                  )}
                </Card>
              </section>
            );
          })}
        </div>
        <aside className="flex flex-col gap-5">
          {sections.length > 0 && (
            <Card className="p-5">
              <h2 className="mb-3 text-[15px] font-bold">Create a class</h2>
              <AddClassForm action={addClass.bind(null, school)} sections={sections.map((s) => ({ id: s.id, label: s.name }))} teachers={teachers} />
            </Card>
          )}
          <Card className="p-5">
            <h2 className="mb-1 text-[15px] font-bold">Add a section</h2>
            <p className="mb-3 text-sm text-mute">Sections group classes, for example Nursery, Primary, Junior Secondary.</p>
            <AddSectionForm action={addSection.bind(null, school)} />
          </Card>
        </aside>
      </div>
    </>
  );
}
