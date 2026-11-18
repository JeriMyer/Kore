import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireSchool } from "@/lib/tenant";
import { PageHeader } from "@/components/ui/surface";
import { saveSettings } from "./actions";
import { SettingsForm } from "./settings-form";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage({ params }: PageProps<"/s/[school]/settings">) {
  const { school } = await params;
  const ctx = await requireSchool(school);
  if (!ctx.isProprietor) notFound();
  return (
    <>
      <PageHeader crumb="Settings" title="School settings" description="Your brand, your school day, and which modules are switched on." />
      <SettingsForm school={ctx.school} action={saveSettings.bind(null, school)} />
    </>
  );
}
