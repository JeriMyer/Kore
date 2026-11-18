import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireSchool } from "@/lib/tenant";
import { createClient } from "@/lib/supabase/server";
import { Avatar, Card, PageHeader } from "@/components/ui/surface";
import { formatPhone } from "@/lib/phone";
import { className } from "@/lib/types";
import { addPickupAdult, removePickupAdult } from "../students/actions";
import { AddPickupForm, RemoveButton } from "../students/[id]/profile-forms";

export const metadata: Metadata = { title: "My children" };

export default async function ChildrenPage({ params }: PageProps<"/s/[school]/children">) {
  const { school } = await params;
  const ctx = await requireSchool(school);
  if (!ctx.isGuardian) notFound();
  const supabase = await createClient();
  const sid = ctx.school.id;
  const [{ data: kids }, { data: classes }, { data: pickups }] = await Promise.all([
    supabase.from("students").select("id, first_name, last_name, class_id, admission_no").eq("school_id", sid).order("first_name"),
    supabase.from("classes").select("id, name, arm").eq("school_id", sid),
    supabase.from("pickup_adults").select("id, student_id, full_name, relationship, phone").eq("school_id", sid).order("created_at"),
  ]);
  const cls = new Map((classes ?? []).map((c) => [c.id, className(c)]));
  return (
    <>
      <PageHeader crumb="My children" title={`Your children at ${ctx.school.name}`} description="Who they are on the school’s records, and who may collect them." />
      <div className="grid gap-5 md:grid-cols-2">
        {(kids ?? []).map((k) => {
          const mine = (pickups ?? []).filter((p) => p.student_id === k.id);
          return (
            <Card key={k.id} className="overflow-hidden">
              <div className="flex items-center gap-3 border-b border-rule px-4 py-4">
                <Avatar name={`${k.first_name} ${k.last_name}`} size={44} />
                <div>
                  <p className="text-lg font-bold text-ink">{k.first_name} {k.last_name}</p>
                  <p className="text-sm text-mute">{cls.get(k.class_id)} · {k.admission_no}</p>
                </div>
              </div>
              <div className="px-4 py-3">
                <p className="mb-2 text-xs font-bold uppercase tracking-[0.06em] text-mute">Also allowed to collect {k.first_name}</p>
                {mine.length === 0 && <p className="text-sm text-mute">Only you and other parents on file.</p>}
                {mine.map((p) => (
                  <div key={p.id} className="flex items-center gap-2.5 py-1.5">
                    <Avatar name={p.full_name} size={28} />
                    <span className="flex-1 text-sm"><b className="text-ink">{p.full_name}</b> · {p.relationship}{p.phone ? ` · ${formatPhone(p.phone)}` : ""}</span>
                    <RemoveButton action={removePickupAdult.bind(null, school, p.id)} label={`Remove ${p.full_name}`} />
                  </div>
                ))}
              </div>
              <div className="border-t border-rule bg-paper px-4 py-4">
                <AddPickupForm action={addPickupAdult.bind(null, school, k.id)} />
              </div>
            </Card>
          );
        })}
      </div>
    </>
  );
}
