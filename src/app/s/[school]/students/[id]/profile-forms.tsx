"use client";
import { useActionState, useRef, useEffect, useTransition } from "react";
import { Field, FormNotice, Input, Select } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { initialState, type ActionState } from "@/lib/action";

type FormAction = (s: ActionState, f: FormData) => Promise<ActionState>;

function useResetOnSuccess(state: ActionState) {
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state]);
  return ref;
}

export function AddGuardianForm({ action }: { action: FormAction }) {
  const [state, formAction] = useActionState(action, initialState);
  const ref = useResetOnSuccess(state);
  const fe = state.fieldErrors ?? {};
  return (
    <form ref={ref} action={formAction} className="grid gap-3">
      <p className="text-xs font-bold uppercase tracking-[0.06em] text-mute">Add a parent or guardian</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Full name" htmlFor="g_full_name" error={fe.full_name}>
          <Input id="g_full_name" name="full_name" required />
        </Field>
        <Field label="Phone" htmlFor="g_phone" error={fe.phone}>
          <Input id="g_phone" name="phone" type="tel" inputMode="tel" required placeholder="0803 123 4567" />
        </Field>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Relationship" htmlFor="g_relationship" className="w-40">
          <Select id="g_relationship" name="relationship" defaultValue="Mother">
            {["Mother", "Father", "Guardian", "Grandparent", "Aunt", "Uncle"].map((r) => <option key={r}>{r}</option>)}
          </Select>
        </Field>
        <label className="flex h-10 items-center gap-2 text-sm">
          <input type="checkbox" name="can_pickup" defaultChecked className="size-4 accent-[var(--brand)]" /> Can collect the child
        </label>
      </div>
      <FormNotice state={state} />
      <div><SubmitButton size="sm" pending="Adding…">Add parent</SubmitButton></div>
    </form>
  );
}

export function AddPickupForm({ action }: { action: FormAction }) {
  const [state, formAction] = useActionState(action, initialState);
  const ref = useResetOnSuccess(state);
  const fe = state.fieldErrors ?? {};
  return (
    <form ref={ref} action={formAction} className="grid gap-3">
      <p className="text-xs font-bold uppercase tracking-[0.06em] text-mute">Authorise another adult</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Full name" htmlFor="p_full_name" error={fe.full_name}>
          <Input id="p_full_name" name="full_name" required />
        </Field>
        <Field label="Who they are" htmlFor="p_relationship" error={fe.relationship}>
          <Select id="p_relationship" name="relationship" defaultValue="Driver">
            {["Driver", "Aunt", "Uncle", "Grandparent", "Nanny", "Family friend"].map((r) => <option key={r}>{r}</option>)}
          </Select>
        </Field>
        <Field label="Phone (optional)" htmlFor="p_phone" error={fe.phone}>
          <Input id="p_phone" name="phone" type="tel" inputMode="tel" />
        </Field>
      </div>
      <FormNotice state={state} />
      <div><SubmitButton size="sm" pending="Adding…">Add adult</SubmitButton></div>
    </form>
  );
}

/** A small destructive button that asks for confirmation inline. */
export function RemoveButton({ action, label }: { action: () => Promise<void>; label: string }) {
  const [pending, start] = useTransition();
  const confirmRef = useRef<HTMLButtonElement>(null);
  return (
    <span className="flex items-center gap-1">
      <details className="relative">
        <summary className="cursor-pointer list-none rounded-md px-2 py-1 text-xs font-semibold text-mute hover:bg-paper-2 hover:text-danger" aria-label={label}>
          Remove
        </summary>
        <div className="absolute right-0 z-10 mt-1 w-48 rounded-lg border border-rule bg-surface p-3 text-xs shadow-lg">
          <p className="mb-2 text-body">{label}?</p>
          <button ref={confirmRef} disabled={pending} onClick={() => start(() => action())}
            className="rounded-md bg-danger px-2.5 py-1 font-semibold text-white disabled:opacity-60">
            {pending ? "Removing…" : "Yes, remove"}
          </button>
        </div>
      </details>
    </span>
  );
}
