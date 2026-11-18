import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSchool } from "@/lib/tenant";
import { createClient } from "@/lib/supabase/server";
import { Avatar, Card, PageHeader, Pill } from "@/components/ui/surface";
import { formatPhone } from "@/lib/phone";
import { className, type ClassRow, type Student } from "@/lib/types";
import { StudentForm } from "../student-form";
import { addGuardianToStudent, addPickupAdult, removeGuardianLink, removePickupAdult, updateStudent } from "../actions";
import { AddGuardianForm, AddPickupForm, RemoveButton } from "./profile-forms";

export const metadata: Metadata = { title: "Student" };

export default async function StudentPage({ params, searchParams }: PageProps<"/s/[school]/students/[id]">) {
  const { school, id } = await params;
  const { added } = await searchParams;
  const ctx = await requireSchool(school);
  const supabase = await createClient();
  const { data: s } = await supabase.from("students").select("*").eq("id", id).eq("school_id", ctx.school.id).maybeSingle();
  if (!s) notFound();
  const student = s as Student;
  const [{ data: classesData }, { data: links }, { data: pickups }] = await Promise.all([
    supabase.from("classes").select("*").eq("school_id", ctx.school.id).order("sort_order").order("name"),
    supabase.from("student_guardians").select("guardian_id, relationship, is_primary, can_pickup, guardians(full_name, phone, user_id)").eq("student_id", id),
    supabase.from("pickup_adults").select("id, full_name, relationship, phone").eq("student_id", id).order("created_at"),
  ]);
  const classes = (classesData ?? []) as ClassRow[];
  const cls = classes.find((c) => c.id === student.class_id);
  type Link_ = { guardian_id: string; relationship: string; is_primary: boolean; can_pickup: boolean; guardians: { full_name: string; phone: string; user_id: string | null } | null };
  const guardians = (links ?? []) as unknown as Link_[];
  const name = `${student.first_name} ${student.last_name}`;

  return (
    <>
      <p className="mb-3 text-sm">
        <Link href={`${ctx.base}/students`} className="font-semibold text-brand-ink">‹ Students</Link>
      </p>
      <PageHeader
        crumb={`${cls ? className(cls) : "No class"} · ${student.admission_no}`}
        title={name}
        description={student.status === "active" ? "On roll" : student.status === "withdrawn" ? "Withdrawn" : "Graduated"}
      />
      {added && <p role="status" className="mb-4 rounded-lg bg-ok-soft px-3 py-2 text-sm text-ok">{name} has been added.</p>}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <section>
          <h2 className="mb-2.5 text-[15px] font-bold">Details</h2>
          <Card className="p-5">
            {ctx.isAdmin ? (
              <StudentForm
                action={updateStudent.bind(null, school, id)}
                classes={classes.map((c) => ({ id: c.id, label: className(c) }))}
                student={student}
                submitLabel="Save changes"
              />
            ) : (
              <dl className="grid grid-cols-2 gap-3 text-sm">
                <dt className="text-mute">Class</dt><dd className="text-ink">{cls ? className(cls) : "—"}</dd>
                <dt className="text-mute">Admission no.</dt><dd className="text-ink">{student.admission_no}</dd>
                <dt className="text-mute">Gender</dt><dd className="text-ink">{student.gender === "F" ? "Girl" : student.gender === "M" ? "Boy" : "—"}</dd>
              </dl>
            )}
          </Card>
        </section>
        <section>
          <h2 className="mb-2.5 text-[15px] font-bold">Parents and guardians</h2>
          <Card className="overflow-hidden">
            {guardians.length === 0 && <p className="px-4 py-3 text-sm text-mute">No parent on file yet.</p>}
            {guardians.map((g) => g.guardians && (
              <div key={g.guardian_id} className="flex items-center gap-3 border-b border-rule px-4 py-3 last:border-0">
                <Avatar name={g.guardians.full_name} size={34} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-ink">{g.guardians.full_name}</p>
                  <p className="tabular text-xs text-mute">{g.relationship} · {formatPhone(g.guardians.phone)}</p>
                </div>
                <Pill tone={g.guardians.user_id ? "ok" : "neutral"}>{g.guardians.user_id ? "Using the app" : "Not signed in yet"}</Pill>
                {ctx.isAdmin && <RemoveButton action={removeGuardianLink.bind(null, school, id, g.guardian_id)} label={`Remove ${g.guardians.full_name}`} />}
              </div>
            ))}
            {ctx.isAdmin && (
              <div className="border-t border-rule bg-paper px-4 py-4">
                <AddGuardianForm action={addGuardianToStudent.bind(null, school, id)} />
              </div>
            )}
          </Card>

          <h2 className="mb-2.5 mt-6 text-[15px] font-bold">Also allowed to collect {student.first_name}</h2>
          <Card className="overflow-hidden">
            {guardians.filter((g) => g.can_pickup).length + (pickups ?? []).length === 0 && (
              <p className="px-4 py-3 text-sm text-mute">No one is authorised to collect {student.first_name} yet.</p>
            )}
            {(pickups ?? []).map((p) => (
              <div key={p.id} className="flex items-center gap-3 border-b border-rule px-4 py-3 last:border-0">
                <Avatar name={p.full_name} size={30} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-ink">{p.full_name}</p>
                  <p className="text-xs text-mute">{p.relationship}{p.phone ? ` · ${formatPhone(p.phone)}` : ""}</p>
                </div>
                {(ctx.isAdmin || ctx.isGuardian) && <RemoveButton action={removePickupAdult.bind(null, school, p.id)} label={`Remove ${p.full_name}`} />}
              </div>
            ))}
            {(ctx.isAdmin || ctx.isGuardian) && (
              <div className="border-t border-rule bg-paper px-4 py-4">
                <AddPickupForm action={addPickupAdult.bind(null, school, id)} />
              </div>
            )}
          </Card>
          <p className="mt-2 text-xs text-mute">Parents marked as allowed to collect also appear on the gate screen.</p>
        </section>
      </div>
    </>
  );
}
