import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireSchool } from "@/lib/tenant";
import { createClient } from "@/lib/supabase/server";
import { Card, EmptyState, PageHeader } from "@/components/ui/surface";
import { ButtonLink } from "@/components/ui/button";
import { StudentForm } from "../student-form";
import { addStudent } from "../actions";
import { className, type ClassRow } from "@/lib/types";

export const metadata: Metadata = { title: "Add student" };

export default async function NewStudentPage({ params }: PageProps<"/s/[school]/students/new">) {
  const { school } = await params;
  const ctx = await requireSchool(school);
  if (!ctx.isAdmin) notFound();
  const supabase = await createClient();
  const { data } = await supabase.from("classes").select("*").eq("school_id", ctx.school.id).order("sort_order").order("name");
  const classes = ((data ?? []) as ClassRow[]).map((c) => ({ id: c.id, label: className(c) }));
  return (
    <>
      <PageHeader crumb="Students" title="Add a student" description="Their parent can sign in straight away with the phone number you add." />
      {classes.length === 0 ? (
        <EmptyState title="Create a class first" action={<ButtonLink href={`${ctx.base}/classes`} variant="primary">Go to Classes</ButtonLink>}>
          Every student belongs to a class.
        </EmptyState>
      ) : (
        <Card className="p-5">
          <StudentForm action={addStudent.bind(null, school)} classes={classes} withParent submitLabel="Add student" />
        </Card>
      )}
    </>
  );
}
