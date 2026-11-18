import type { Metadata } from "next";
import { AuthShell } from "@/components/auth-shell";
import { requireUser } from "@/lib/tenant";
import { NewSchoolForm } from "./new-school-form";

export const metadata: Metadata = { title: "Set up a school" };

export default async function NewSchoolPage() {
  await requireUser("/schools/new");
  return (
    <AuthShell title="Set up your school" subtitle="Takes a minute. You can change all of this later in Settings.">
      <NewSchoolForm />
    </AuthShell>
  );
}
