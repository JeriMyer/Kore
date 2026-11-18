import { redirect } from "next/navigation";
import { Wordmark } from "@/components/auth-shell";
import { ButtonLink } from "@/components/ui/button";
import { BRAND } from "@/lib/brand";
import { supabaseEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

export default async function Home() {
  if (supabaseEnv().configured) {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    if (data.user) redirect("/schools");
  }
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col px-4 py-6 sm:px-6">
      <header className="flex items-center justify-between">
        <Wordmark />
        <ButtonLink href="/sign-in" variant="ghost" size="sm">Sign in</ButtonLink>
      </header>
      <section className="flex flex-1 flex-col justify-center py-16">
        <p className="text-xs font-bold uppercase tracking-[0.1em] text-brand-ink">For Nigerian private schools</p>
        <h1 className="mt-3 max-w-2xl text-4xl font-bold leading-tight sm:text-5xl">
          Run your whole school from one place.
        </h1>
        <p className="mt-4 max-w-xl text-lg text-body">
          Fees, attendance, staff and parents, on one system your proprietor, bursar, teachers and parents all use.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <ButtonLink href="/sign-in" variant="primary" size="lg">Sign in with your phone</ButtonLink>
          <ButtonLink href="/sign-in?next=/schools/new" variant="ghost" size="lg">Set up a school</ButtonLink>
        </div>
      </section>
      <footer className="border-t border-rule pt-4 text-xs text-mute">{BRAND.name} · {BRAND.tagline}</footer>
    </main>
  );
}
