import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { supabaseEnv } from "@/lib/env";

/** Refreshes the auth session cookie on each request so Server Components see a valid session. */
export async function refreshSession(request: NextRequest, response: NextResponse) {
  const { url, key, configured } = supabaseEnv();
  if (!configured) return response;
  const supabase = createServerClient(url!, key!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (toSet, headers) => {
        toSet.forEach(({ name, value }) => request.cookies.set(name, value));
        toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });
  // Validates and, if needed, refreshes the token. Do not remove.
  await supabase.auth.getUser();
  return response;
}
