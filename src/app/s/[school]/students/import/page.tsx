import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireSchool } from "@/lib/tenant";
import { createClient } from "@/lib/supabase/server";
import { EmptyState, PageHeader } from "@/components/ui/surface";
import { ButtonLink } from "@/components/ui/button";
import { className, type ClassRow } from "@/lib/types";
import { Importer } from "./importer";

export const metadata: Metadata = { title: "Import students" };

export default async function ImportPage({ params }: PageProps<"/s/[school]/students/import">) {
  const { school } = await params;
  const ctx = await requireSchool(school);
  if (!ctx.isAdmin) notFound();
  const supabase = await createClient();
  const [{ data: classes }, { data: sections }] = await Promise.all([
    supabase.from("classes").select("*").eq("school_id", ctx.school.id),
    supabase.from("sections").select("id, name").eq("school_id", ctx.school.id).order("sort_order"),
  ]);
  return (
    <>
      <PageHeader crumb="Students" title="Import students from a spreadsheet" description="Bring in your whole roll at once, with parents." />
      {(sections ?? []).length === 0 ? (
        <EmptyState title="Add a section first" action={<ButtonLink href={`${ctx.base}/classes`} variant="primary">Go to Classes</ButtonLink>}>
          Classes belong to sections such as Primary or Junior Secondary.
        </EmptyState>
      ) : (
        <Importer slug={school} base={ctx.base} existingClasses={((classes ?? []) as ClassRow[]).map(className)} sections={sections ?? []} />
      )}
    </>
  );
}
