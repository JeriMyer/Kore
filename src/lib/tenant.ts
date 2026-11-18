import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { MemberRole, MySchool, School } from "@/lib/types";

export const ADMIN_ROLES: MemberRole[] = ["proprietor", "bursar", "head_teacher"];

/** The signed-in user, or a redirect to sign-in. */
export const requireUser = cache(async (next?: string) => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect(next ? `/sign-in?next=${encodeURIComponent(next)}` : "/sign-in");
  return { supabase, user: data.user };
});

export const mySchools = cache(async (): Promise<MySchool[]> => {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("my_schools");
  if (error) throw error;
  return (data ?? []) as MySchool[];
});

export type SchoolContext = {
  school: School;
  roles: MemberRole[];
  isGuardian: boolean;
  isAdmin: boolean;
  isProprietor: boolean;
  userId: string;
  base: string;
};

/**
 * Resolves the school for a /s/[school] route and the caller's roles in it.
 * The slug alone grants nothing: the user must be a member, and RLS still guards every query.
 */
export const requireSchool = cache(async (slug: string): Promise<SchoolContext> => {
  const { supabase, user } = await requireUser(`/s/${slug}`);
  const mine = (await mySchools()).find((s) => s.slug === slug);
  if (!mine) notFound();
  const { data: school, error } = await supabase.from("schools").select("*").eq("id", mine.school_id).single();
  if (error || !school) notFound();
  const roles = mine.roles;
  return {
    school: school as School,
    roles,
    isGuardian: mine.is_guardian,
    isAdmin: roles.some((r) => ADMIN_ROLES.includes(r)),
    isProprietor: roles.includes("proprietor"),
    userId: user.id,
    base: `/s/${slug}`,
  };
});

/** For Server Actions: re-check the caller's role before doing anything. */
export async function assertRole(slug: string, allowed: MemberRole[]) {
  const ctx = await requireSchool(slug);
  if (!ctx.roles.some((r) => allowed.includes(r))) {
    throw new Error("You don’t have permission to do that in this school.");
  }
  return ctx;
}
