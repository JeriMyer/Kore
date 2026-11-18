import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { SignInForm } from "./sign-in-form";
import { supabaseEnv } from "@/lib/env";
import { SetupNotice } from "@/components/setup-notice";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  const { next } = await searchParams;
  if (!supabaseEnv().configured) return <SetupNotice />;
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (data.user) redirect(typeof next === "string" && next.startsWith("/") ? next : "/schools");
  return (
    <AuthShell title="Sign in" subtitle="We’ll send a one-time code to your phone. No password needed.">
      <SignInForm next={typeof next === "string" ? next : undefined} />
    </AuthShell>
  );
}
