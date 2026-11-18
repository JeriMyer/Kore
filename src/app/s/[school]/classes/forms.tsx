"use client";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { Field, FormNotice, Input, Select } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { initialState, type ActionState } from "@/lib/action";

type Opt = { id: string; label: string };
type FormAction = (s: ActionState, f: FormData) => Promise<ActionState>;

function useReset(state: ActionState) {
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok) ref.current?.reset(); }, [state]);
  return ref;
}

export function AddClassForm({ action, sections, teachers }: { action: FormAction; sections: Opt[]; teachers: Opt[] }) {
  const [state, formAction] = useActionState(action, initialState);
  const ref = useReset(state);
  const fe = state.fieldErrors ?? {};
  return (
    <form ref={ref} action={formAction} className="grid gap-3">
      <Field label="Section" htmlFor="c_section" error={fe.section_id}>
        <Select id="c_section" name="section_id" required defaultValue={sections[0]?.id}>
          {sections.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
        </Select>
      </Field>
      <div className="grid grid-cols-[minmax(0,1fr)_110px] gap-3">
        <Field label="Class name" htmlFor="c_name" error={fe.name}>
          <Input id="c_name" name="name" required placeholder="e.g. JSS 2" />
        </Field>
        <Field label="Arm" htmlFor="c_arm" hint="Optional">
          <Input id="c_arm" name="arm" placeholder="Gold" />
        </Field>
      </div>
      <Field label="Class teacher" htmlFor="c_teacher" hint={teachers.length ? undefined : "Invite teachers on the Staff page to assign them."}>
        <Select id="c_teacher" name="class_teacher_id" defaultValue="">
          <option value="">Not assigned yet</option>
          {teachers.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
        </Select>
      </Field>
      <FormNotice state={state} />
      <div><SubmitButton variant="primary" pending="Creating…">Create class</SubmitButton></div>
    </form>
  );
}

export function AddSectionForm({ action }: { action: FormAction }) {
  const [state, formAction] = useActionState(action, initialState);
  const ref = useReset(state);
  return (
    <form ref={ref} action={formAction} className="flex flex-col gap-2">
      <div className="flex gap-2">
        <Input name="name" required placeholder="e.g. Creche" aria-label="New section name" />
        <SubmitButton variant="ghost" pending="Adding…">Add</SubmitButton>
      </div>
      <FormNotice state={state} />
    </form>
  );
}

export function TeacherSelect({ action, teachers, current }: { action: (f: FormData) => Promise<void>; teachers: Opt[]; current: string | null }) {
  const [pending, start] = useTransition();
  return (
    <Select
      name="class_teacher_id"
      defaultValue={current ?? ""}
      disabled={pending}
      aria-label="Class teacher"
      className="h-8 w-48 text-xs"
      onChange={(e) => {
        const f = new FormData();
        f.set("class_teacher_id", e.target.value);
        start(() => action(f));
      }}
    >
      <option value="">Not assigned</option>
      {teachers.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
    </Select>
  );
}

export function DeleteClassButton({ action, label }: { action: () => Promise<ActionState>; label: string }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState("");
  return (
    <span className="flex items-center gap-2">
      {msg && <span className="text-xs text-danger">{msg}</span>}
      <button
        type="button"
        disabled={pending}
        aria-label={`Remove ${label}`}
        className="rounded-md px-2 py-1 text-xs font-semibold text-mute hover:bg-paper-2 hover:text-danger"
        onClick={() => start(async () => { const r = await action(); setMsg(r.error ?? ""); })}
      >
        {pending ? "Removing…" : "Remove"}
      </button>
    </span>
  );
}
