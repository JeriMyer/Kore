import { AuthShell } from "./auth-shell";

/** Shown in development when Supabase keys are missing, instead of a crash. */
export function SetupNotice() {
  return (
    <AuthShell title="Connect Supabase" subtitle="This copy of the app isn’t connected to a database yet.">
      <ol className="list-decimal space-y-2 pl-5 text-sm text-body">
        <li>Create a Supabase project and run the migrations in <code>supabase/migrations</code>.</li>
        <li>Copy <code>.env.example</code> to <code>.env.local</code> and fill in the project URL and publishable key.</li>
        <li>Restart the dev server.</li>
      </ol>
    </AuthShell>
  );
}
