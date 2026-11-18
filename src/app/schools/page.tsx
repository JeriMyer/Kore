import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Wordmark } from "@/components/auth-shell";
import { ButtonLink } from "@/components/ui/button";
import { Card, EmptyState } from "@/components/ui/surface";
import { mySchools, requireUser } from "@/lib/tenant";
import { accessibleBrand } from "@/lib/theme";
import { ROLE_LABEL } from "@/lib/types";
import { formatPhone } from "@/lib/phone";

export const metadata: Metadata = { title: "Your schools" };

export default async function SchoolsPage() {
  const { user } = await requireUser("/schools");
  const schools = await mySchools();
  if (schools.length === 1) redirect(`/s/${schools[0].slug}`);

  return (
    <main className="mx-auto min-h-screen max-w-2xl px-4 py-6">
      <header className="flex items-center justify-between">
        <Wordmark />
        <form action="/sign-out" method="post">
          <button className="text-sm font-semibold text-mute hover:text-ink">Sign out</button>
        </form>
      </header>
      <h1 className="mt-10 text-2xl font-bold">Your schools</h1>
      <p className="mt-1 text-sm text-mute">Signed in as {formatPhone(user.phone ? `+${user.phone.replace(/^\+/, "")}` : null)}</p>

      {schools.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title="No school is linked to this number yet"
            action={<ButtonLink href="/schools/new" variant="primary">Set up a new school</ButtonLink>}
          >
            If you work at or have a child in a school that uses Kore, ask the school office to add this phone number. You’ll see the school here as soon as they do.
          </EmptyState>
        </div>
      ) : (
        <Card className="mt-6 overflow-hidden">
          {schools.map((s) => (
            <Link key={s.school_id} href={`/s/${s.slug}`} className="flex items-center gap-3 border-b border-rule px-4 py-3.5 last:border-0 hover:bg-paper-2">
              <span className="grid size-10 flex-none place-items-center rounded-lg text-sm font-bold text-white" style={{ background: accessibleBrand(s.brand_color) }}>
                {s.name.replace(/[^A-Za-z ]/g, "").split(" ").slice(0, 2).map((w) => w[0]).join("")}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-ink">{s.name}</span>
                <span className="block text-xs text-mute">
                  {[...s.roles.map((r) => ROLE_LABEL[r]), s.is_guardian ? "Parent" : null].filter(Boolean).join(" · ")}
                  {s.town ? ` · ${s.town}` : ""}
                </span>
              </span>
              <span className="text-mute" aria-hidden>›</span>
            </Link>
          ))}
        </Card>
      )}
      {schools.length > 0 && (
        <p className="mt-6 text-sm text-mute">
          Opening a new school? <Link href="/schools/new" className="font-semibold text-brand-ink">Set it up here</Link>.
        </p>
      )}
    </main>
  );
}
