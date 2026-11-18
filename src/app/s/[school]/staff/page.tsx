import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireSchool } from "@/lib/tenant";
import { createClient } from "@/lib/supabase/server";
import { Avatar, Card, PageHeader, Pill, TableWrap, td, th } from "@/components/ui/surface";
import { formatPhone } from "@/lib/phone";
import { ROLE_LABEL, type Member } from "@/lib/types";
import { inviteStaff, removeMember, updateMember } from "./actions";
import { InviteForm, MemberControls } from "./forms";

export const metadata: Metadata = { title: "Staff" };

export default async function StaffPage({ params }: PageProps<"/s/[school]/staff">) {
  const { school } = await params;
  const ctx = await requireSchool(school);
  if (!ctx.isAdmin) notFound();
  const supabase = await createClient();
  const { data } = await supabase.from("school_members").select("*").eq("school_id", ctx.school.id).order("status").order("full_name");
  const members = (data ?? []) as Member[];
  const active = members.filter((m) => m.status === "active").length;
  const invited = members.filter((m) => m.status === "invited").length;

  return (
    <>
      <PageHeader crumb="Staff" title="Staff and access" description={`${active} active · ${invited} invited`} />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <TableWrap>
          <table className="w-full border-collapse">
            <thead>
              <tr><th className={th}>Name</th><th className={th}>Role</th><th className={th}>Status</th>{ctx.isProprietor && <th className={th}><span className="sr-only">Actions</span></th>}</tr>
            </thead>
            <tbody>
              {members.map((m) => {
                const self = m.user_id === ctx.userId;
                return (
                  <tr key={m.id}>
                    <td className={td}>
                      <span className="flex items-center gap-2.5">
                        <Avatar name={m.full_name} size={30} />
                        <span>
                          <span className="block font-semibold text-ink">{m.full_name}{self && <span className="font-normal text-mute"> (you)</span>}</span>
                          <span className="tabular block text-xs text-mute">{formatPhone(m.phone)}</span>
                        </span>
                      </span>
                    </td>
                    <td className={td}>{ROLE_LABEL[m.role]}</td>
                    <td className={td}>
                      <Pill tone={m.status === "active" ? "ok" : m.status === "invited" ? "info" : "neutral"}>
                        {m.status === "active" ? "Active" : m.status === "invited" ? "Invited" : "Suspended"}
                      </Pill>
                    </td>
                    {ctx.isProprietor && (
                      <td className={td}>
                        {!self && (
                          <MemberControls role={m.role} status={m.status} name={m.full_name}
                            update={updateMember.bind(null, school, m.id)} remove={removeMember.bind(null, school, m.id)} />
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </TableWrap>
        <aside>
          {ctx.isProprietor ? (
            <Card className="p-5">
              <h2 className="mb-1 text-[15px] font-bold">Invite a staff member</h2>
              <p className="mb-4 text-sm text-mute">Each role sees only what it needs. Teachers see their own class; gate officers see no fees or grades.</p>
              <InviteForm action={inviteStaff.bind(null, school)} />
            </Card>
          ) : (
            <Card className="p-5 text-sm text-mute">Only the proprietor can invite or change staff.</Card>
          )}
        </aside>
      </div>
    </>
  );
}
