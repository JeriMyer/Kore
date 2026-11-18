import type { Metadata } from "next";
import Link from "next/link";
import { requireSchool } from "@/lib/tenant";
import { brandStyle } from "@/lib/theme";
import { ROLE_LABEL } from "@/lib/types";
import { BRAND } from "@/lib/brand";
import { Avatar } from "@/components/ui/surface";
import { MobileNav, PortalNav, type NavItem } from "@/components/portal-nav";
import { createClient } from "@/lib/supabase/server";
import { schoolInitials } from "@/lib/school";

export async function generateMetadata({ params }: LayoutProps<"/s/[school]">): Promise<Metadata> {
  const { school } = await params;
  const ctx = await requireSchool(school);
  return { title: { default: ctx.school.name, template: `%s · ${ctx.school.name}` } };
}

export default async function SchoolLayout({ children, params }: LayoutProps<"/s/[school]">) {
  const { school: slug } = await params;
  const ctx = await requireSchool(slug);
  const { school, base, roles, isAdmin, isProprietor, isGuardian } = ctx;
  const m = school.modules;

  const items: NavItem[] = [{ key: "overview", label: "Overview", href: base }];
  const sees = isAdmin || roles.includes("gate_officer") || roles.includes("teacher");
  if (m.students && sees) items.push({ key: "students", label: roles.includes("teacher") && !isAdmin ? "My class" : "Students", href: `${base}/students` });
  if (isAdmin) items.push({ key: "classes", label: "Classes", href: `${base}/classes` });
  if (m.staff && isAdmin) items.push({ key: "staff", label: "Staff", href: `${base}/staff` });
  if (isGuardian) items.push({ key: "children", label: "My children", href: `${base}/children` });
  if (isProprietor) items.push({ key: "settings", label: "Settings", href: `${base}/settings` });

  const supabase = await createClient();
  const { data: me } = await supabase.from("school_members").select("full_name").eq("school_id", school.id).eq("user_id", ctx.userId).limit(1).maybeSingle();
  let myName = me?.full_name as string | undefined;
  if (!myName && isGuardian) {
    const { data: g } = await supabase.from("guardians").select("full_name").eq("school_id", school.id).eq("user_id", ctx.userId).limit(1).maybeSingle();
    myName = g?.full_name;
  }
  myName ??= "You";
  const roleText = [...roles.map((r) => ROLE_LABEL[r]), isGuardian ? "Parent" : null].filter(Boolean).join(" · ");

  return (
    <div style={brandStyle(school.brand_color)} className="min-h-screen lg:grid lg:grid-cols-[232px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-screen flex-col gap-1 border-r border-rule bg-surface px-3 py-4 lg:flex">
        <Link href={base} className="mb-3 flex items-center gap-2.5 border-b border-rule px-1.5 pb-4">
          <span className="grid size-9 flex-none place-items-center rounded-[9px] bg-brand text-[13px] font-bold text-white">{schoolInitials(school.name)}</span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold leading-tight text-ink">{school.name}</span>
            {school.town && <span className="block truncate text-[11px] text-mute">{school.town}</span>}
          </span>
        </Link>
        <PortalNav items={items} base={base} />
        <div className="mt-auto flex items-center gap-2.5 border-t border-rule px-1.5 pt-3">
          <Avatar name={myName} size={32} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12.5px] font-semibold text-ink">{myName}</p>
            <p className="truncate text-[11px] text-mute">{roleText}</p>
          </div>
          <form action="/sign-out" method="post">
            <button className="text-[11px] font-semibold text-mute hover:text-ink">Sign out</button>
          </form>
        </div>
        <p className="px-1.5 pt-2 text-[10px] text-mute">Powered by {BRAND.name}</p>
      </aside>
      <div className="min-w-0">
        <header className="flex items-center justify-between gap-3 border-b border-rule bg-surface px-4 py-3 lg:hidden">
          <Link href={base} className="flex min-w-0 items-center gap-2">
            <span className="grid size-8 flex-none place-items-center rounded-lg bg-brand text-xs font-bold text-white">{schoolInitials(school.name)}</span>
            <span className="truncate text-sm font-semibold text-ink">{school.name}</span>
          </Link>
          <form action="/sign-out" method="post">
            <button className="text-xs font-semibold text-mute">Sign out</button>
          </form>
        </header>
        <div className="px-4">
          <MobileNav items={items} base={base} />
        </div>
        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
