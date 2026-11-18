"use client";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { Field, FormNotice, Input, Select } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { initialState, type ActionState } from "@/lib/action";
import { ROLE_LABEL, type MemberRole } from "@/lib/types";

export function InviteForm({ action }: { action: (s: ActionState, f: FormData) => Promise<ActionState> }) {
  const [state, formAction] = useActionState(action, initialState);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok) ref.current?.reset(); }, [state]);
  const fe = state.fieldErrors ?? {};
  return (
    <form ref={ref} action={formAction} className="grid gap-3">
      <Field label="Full name" htmlFor="s_name" error={fe.full_name}>
        <Input id="s_name" name="full_name" required placeholder="e.g. Mr. Yusuf Bello" />
      </Field>
      <Field label="Phone" htmlFor="s_phone" error={fe.phone} hint="They sign in with this number. No password needed.">
        <Input id="s_phone" name="phone" type="tel" inputMode="tel" required placeholder="0803 123 4567" />
      </Field>
      <Field label="Role" htmlFor="s_role" error={fe.role}>
        <Select id="s_role" name="role" defaultValue="teacher">
          {(["teacher", "bursar", "head_teacher", "gate_officer", "proprietor"] as MemberRole[]).map((r) => (
            <option key={r} value={r}>{ROLE_LABEL[r]}</option>
          ))}
        </Select>
      </Field>
      <FormNotice state={state} />
      <div><SubmitButton variant="primary" pending="Inviting…">Invite</SubmitButton></div>
    </form>
  );
}

export function MemberControls({
  role,
  status,
  update,
  remove,
  name,
}: {
  role: MemberRole;
  status: string;
  update: (f: FormData) => Promise<ActionState>;
  remove: () => Promise<ActionState>;
  name: string;
}) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState("");
  const run = (fn: () => Promise<ActionState>) => start(async () => { const r = await fn(); setErr(r.error ?? ""); });
  const send = (k: string, v: string) => { const f = new FormData(); f.set(k, v); run(() => update(f)); };
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {err && <span className="text-xs text-danger">{err}</span>}
      <Select aria-label={`Role for ${name}`} defaultValue={role} disabled={pending} className="h-8 w-36 text-xs" onChange={(e) => send("role", e.target.value)}>
        {(Object.keys(ROLE_LABEL) as MemberRole[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
      </Select>
      {status === "invited" ? (
        <button disabled={pending} onClick={() => run(remove)} className="rounded-md px-2 py-1 text-xs font-semibold text-mute hover:bg-paper-2 hover:text-danger">Cancel invite</button>
      ) : (
        <button disabled={pending} onClick={() => send("status", status === "active" ? "suspended" : "active")}
          className="rounded-md px-2 py-1 text-xs font-semibold text-mute hover:bg-paper-2 hover:text-ink">
          {status === "active" ? "Suspend" : "Reactivate"}
        </button>
      )}
    </div>
  );
}
