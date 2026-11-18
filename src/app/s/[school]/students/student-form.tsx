"use client";
import { useActionState } from "react";
import { Field, FormNotice, Input, Select } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { initialState, type ActionState } from "@/lib/action";
import type { Student } from "@/lib/types";

type Opt = { id: string; label: string };

export function StudentForm({
  action,
  classes,
  student,
  withParent,
  submitLabel,
}: {
  action: (s: ActionState, f: FormData) => Promise<ActionState>;
  classes: Opt[];
  student?: Student;
  withParent?: boolean;
  submitLabel: string;
}) {
  const [state, formAction] = useActionState(action, initialState);
  const fe = state.fieldErrors ?? {};
  return (
    <form action={formAction} className="grid gap-4 sm:grid-cols-2">
      <Field label="First name" htmlFor="first_name" error={fe.first_name}>
        <Input id="first_name" name="first_name" required defaultValue={student?.first_name} aria-invalid={Boolean(fe.first_name)} />
      </Field>
      <Field label="Surname" htmlFor="last_name" error={fe.last_name}>
        <Input id="last_name" name="last_name" required defaultValue={student?.last_name} aria-invalid={Boolean(fe.last_name)} />
      </Field>
      <Field label="Other names" htmlFor="other_names" error={fe.other_names}>
        <Input id="other_names" name="other_names" defaultValue={student?.other_names ?? ""} />
      </Field>
      <Field label="Class" htmlFor="class_id" error={fe.class_id}>
        <Select id="class_id" name="class_id" required defaultValue={student?.class_id ?? ""} aria-invalid={Boolean(fe.class_id)}>
          <option value="" disabled>Pick a class</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>{c.label}</option>
          ))}
        </Select>
      </Field>
      <Field label="Admission number" htmlFor="admission_no" error={fe.admission_no} hint={student ? undefined : "Leave empty and we’ll number it for you."}>
        <Input id="admission_no" name="admission_no" defaultValue={student?.admission_no ?? ""} />
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Gender" htmlFor="gender">
          <Select id="gender" name="gender" defaultValue={student?.gender ?? ""}>
            <option value="">—</option>
            <option value="F">Girl</option>
            <option value="M">Boy</option>
          </Select>
        </Field>
        <Field label="Date of birth" htmlFor="date_of_birth">
          <Input id="date_of_birth" name="date_of_birth" type="date" defaultValue={student?.date_of_birth ?? ""} />
        </Field>
      </div>
      {student && (
        <Field label="Status" htmlFor="status">
          <Select id="status" name="status" defaultValue={student.status}>
            <option value="active">On roll</option>
            <option value="withdrawn">Withdrawn</option>
            <option value="graduated">Graduated</option>
          </Select>
        </Field>
      )}
      {withParent && (
        <fieldset className="grid gap-4 border-t border-rule pt-4 sm:col-span-2 sm:grid-cols-3">
          <legend className="mb-1 text-sm font-semibold text-ink">Parent or guardian</legend>
          <Field label="Full name" htmlFor="parent_name" error={fe.parent_name}>
            <Input id="parent_name" name="parent_name" placeholder="e.g. Mrs. Ifeoma Nwankwo" />
          </Field>
          <Field label="Phone" htmlFor="parent_phone" error={fe.parent_phone} hint="They sign in with this number.">
            <Input id="parent_phone" name="parent_phone" type="tel" inputMode="tel" placeholder="0803 123 4567" />
          </Field>
          <Field label="Relationship" htmlFor="relationship">
            <Select id="relationship" name="relationship" defaultValue="Mother">
              {["Mother", "Father", "Guardian", "Grandparent", "Aunt", "Uncle"].map((r) => (
                <option key={r}>{r}</option>
              ))}
            </Select>
          </Field>
        </fieldset>
      )}
      <div className="flex flex-col gap-3 sm:col-span-2">
        <FormNotice state={state} />
        <div>
          <SubmitButton variant="primary" pending="Saving…">{submitLabel}</SubmitButton>
        </div>
      </div>
    </form>
  );
}
