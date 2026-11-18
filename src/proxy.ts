import { NextResponse, type NextRequest } from "next/server";
import { refreshSession } from "@/lib/supabase/proxy";
import { BRAND } from "@/lib/brand";

/**
 * 1. School subdomains: stmarthas.getkore.co/students → /s/stmarthas/students.
 * 2. Keeps the Supabase session fresh.
 */
const NON_SCHOOL = new Set(["www", "app"]);

export function schoolFromHost(host: string | null, root = BRAND.rootDomain): string | null {
  if (!host) return null;
  const h = host.split(":")[0].toLowerCase();
  if (!h.endsWith(`.${root}`)) return null;
  const sub = h.slice(0, -(root.length + 1));
  if (!sub || sub.includes(".") || NON_SCHOOL.has(sub)) return null;
  return sub;
}

export async function proxy(request: NextRequest) {
  const slug = schoolFromHost(request.headers.get("host"));
  const { pathname } = request.nextUrl;
  let response: NextResponse;
  const sharedPaths = ["/s/", "/sign-in", "/sign-out", "/schools", "/auth"];
  if (slug && !sharedPaths.some((p) => pathname === p.replace(/\/$/, "") || pathname.startsWith(p))) {
    const url = request.nextUrl.clone();
    url.pathname = `/s/${slug}${pathname === "/" ? "" : pathname}`;
    response = NextResponse.rewrite(url);
  } else {
    response = NextResponse.next({ request });
  }
  return refreshSession(request, response);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
