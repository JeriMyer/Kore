"use client";
import { useActionState, useState } from "react";
import { createSchool } from "./actions";
import { initialState } from "@/lib/action";
import { Field, FormNotice, Input } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { slugify } from "@/lib/slug";
import { BRAND } from "@/lib/brand";

const SECTIONS = ["Creche", "Nursery", "Primary", "Junior Secondary", "Senior Secondary"];

export function NewSchoolForm() {
  const [state, action] = useActionState(createSchool, initialState);
  const [slug, setSlug] = useState("");
  const [touched, setTouched] = useState(false);
  const fe = state.fieldErrors ?? {};
  return (
    <form action={action} className="flex flex-col gap-4">
      <Field label="School name" htmlFor="name" error={fe.name}>
        <Input id="name" name="name" required placeholder="e.g. St. Martha’s College"
          onChange={(e) => { if (!touched) setSlug(slugify(e.target.value)); }} aria-invalid={Boolean(fe.name)} />
      </Field>
      <Field label="Web address" htmlFor="slug" error={fe.slug} hint={`Parents and staff will use ${slug || "yourschool"}.${BRAND.rootDomain}`}>
        <div className="flex items-center gap-2">
          <Input id="slug" name="slug" required value={slug} onChange={(e) => { setTouched(true); setSlug(e.target.value.toLowerCase()); }}
            aria-invalid={Boolean(fe.slug)} />
          <span className="whitespace-nowrap text-sm text-mute">.{BRAND.rootDomain}</span>
        </div>
      </Field>
      <Field label="Town or area" htmlFor="town" error={fe.town}>
        <Input id="town" name="town" placeholder="e.g. Magodo, Lagos" />
      </Field>
      <Field label="Your full name" htmlFor="full_name" error={fe.full_name} hint="You’ll be the school’s proprietor on Kore.">
        <Input id="full_name" name="full_name" required autoComplete="name" aria-invalid={Boolean(fe.full_name)} />
      </Field>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-xs font-semibold text-ink-2">Sections in your school</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          {SECTIONS.map((s) => (
            <label key={s} className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="sections" value={s} defaultChecked={s !== "Creche"} className="size-4 accent-[var(--brand)]" />
              {s}
            </label>
          ))}
        </div>
        {fe.sections && <p className="text-xs text-danger">{fe.sections}</p>}
      </fieldset>
      <FormNotice state={state} />
      <SubmitButton variant="primary" size="lg" pending="Creating your school…">Create school</SubmitButton>
    </form>
  );
}
