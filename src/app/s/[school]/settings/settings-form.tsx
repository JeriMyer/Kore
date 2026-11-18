"use client";
import { useActionState, useState } from "react";
import { Field, FormNotice, Input } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { Card } from "@/components/ui/surface";
import { initialState, type ActionState } from "@/lib/action";
import { accessibleBrand, BRAND_PRESETS, contrast } from "@/lib/theme";
import { schoolInitials } from "@/lib/school";
import { BRAND } from "@/lib/brand";
import type { School } from "@/lib/types";

const MODULES: [keyof School["modules"], string, string][] = [
  ["students", "Students", "Directory, profiles, parents"],
  ["staff", "Staff", "Staff list and access"],
  ["finance", "Finance", "Fees, payments and plans"],
  ["attendance", "Attendance", "Gate check-in, registers, absence alerts"],
  ["academics", "Academics", "Timetable, results, calendar"],
  ["communication", "Communication", "Announcements and messages"],
  ["reports", "Reports", "Operational and Ministry reports"],
];

export function SettingsForm({ school, action }: { school: School; action: (s: ActionState, f: FormData) => Promise<ActionState> }) {
  const [state, formAction] = useActionState(action, initialState);
  const [color, setColor] = useState(school.brand_color.toUpperCase());
  const [name, setName] = useState(school.name);
  const fe = state.fieldErrors ?? {};
  const shown = accessibleBrand(color);
  const adjusted = /^#[0-9A-F]{6}$/i.test(color) && shown !== color.toUpperCase();
  const hm = (t: string) => t.slice(0, 5);

  return (
    <form action={formAction} className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <div className="flex flex-col gap-5">
        <Card className="grid gap-4 p-5">
          <h2 className="text-[15px] font-bold">School profile</h2>
          <Field label="School name" htmlFor="name" error={fe.name}>
            <Input id="name" name="name" required value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Town or area" htmlFor="town">
            <Input id="town" name="town" defaultValue={school.town ?? ""} placeholder="e.g. Magodo, Lagos" />
          </Field>
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-ink-2">School colour</span>
            <div className="flex flex-wrap items-center gap-2.5">
              {BRAND_PRESETS.map((p) => (
                <button key={p.hex} type="button" onClick={() => setColor(p.hex)} title={p.name} aria-label={p.name} aria-pressed={color === p.hex}
                  className={`size-9 rounded-[9px] border-2 border-white ${color === p.hex ? "ring-2 ring-ink" : "ring-1 ring-rule-2"}`} style={{ background: p.hex }} />
              ))}
              <label className="flex items-center gap-2 text-sm">
                <input type="color" value={/^#[0-9A-F]{6}$/i.test(color) ? color : "#0BA4DB"} onChange={(e) => setColor(e.target.value.toUpperCase())} className="size-9 cursor-pointer rounded-[9px] border border-rule-2" aria-label="Custom colour" />
                <Input name="brand_color" value={color} onChange={(e) => setColor(e.target.value.toUpperCase())} className="w-28 font-mono" aria-label="Colour code" />
              </label>
            </div>
            {adjusted && <p className="text-xs text-mute">That colour is too light for white text, so buttons use a darker shade ({shown}) to stay readable.</p>}
            {fe.brand_color && <p className="text-xs text-danger">{fe.brand_color}</p>}
          </div>
        </Card>
        <Card className="grid gap-4 p-5">
          <h2 className="text-[15px] font-bold">Day and messages</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Absence check time" htmlFor="attendance_cutoff" error={fe.attendance_cutoff} hint="Parents of children not in by then get asked if all is well.">
              <Input id="attendance_cutoff" name="attendance_cutoff" type="time" defaultValue={hm(school.attendance_cutoff)} />
            </Field>
            <Field label="Quiet hours start" htmlFor="quiet_hours_start" error={fe.quiet_hours_start}>
              <Input id="quiet_hours_start" name="quiet_hours_start" type="time" defaultValue={hm(school.quiet_hours_start)} />
            </Field>
            <Field label="Quiet hours end" htmlFor="quiet_hours_end" error={fe.quiet_hours_end}>
              <Input id="quiet_hours_end" name="quiet_hours_end" type="time" defaultValue={hm(school.quiet_hours_end)} />
            </Field>
          </div>
          <Field label="SMS sender name" htmlFor="sms_sender" error={fe.sms_sender} hint="Up to 11 letters or numbers, e.g. StMarthas.">
            <Input id="sms_sender" name="sms_sender" defaultValue={school.sms_sender ?? ""} maxLength={11} className="max-w-48" />
          </Field>
        </Card>
        <Card className="p-5">
          <h2 className="text-[15px] font-bold">Modules</h2>
          <p className="mb-3 text-sm text-mute">Switch modules on as your school is ready for them. A module that is off disappears from everyone’s menu.</p>
          <div className="divide-y divide-rule">
            {MODULES.map(([k, label, desc]) => (
              <label key={k} className="flex items-center justify-between gap-3 py-2.5">
                <span>
                  <span className="block text-sm font-semibold text-ink">{label}</span>
                  <span className="block text-xs text-mute">{desc}</span>
                </span>
                <input type="checkbox" name={`mod_${k}`} defaultChecked={school.modules[k]} className="size-5 accent-[var(--brand)]" />
              </label>
            ))}
          </div>
        </Card>
        <div className="flex flex-col gap-3">
          <FormNotice state={state} />
          <div><SubmitButton variant="primary" size="lg" pending="Saving…">Save settings</SubmitButton></div>
        </div>
      </div>
      <aside>
        <Card className="sticky top-6 p-5">
          <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-mute">How parents and staff see you</p>
          <div className="mt-4 flex items-center gap-3">
            <span className="grid size-12 place-items-center rounded-xl text-base font-bold text-white" style={{ background: shown }}>{schoolInitials(name) || "?"}</span>
            <span>
              <span className="block font-semibold text-ink">{name || "Your school"}</span>
              <span className="block text-xs text-mute">{school.slug}.{BRAND.rootDomain}</span>
            </span>
          </div>
          <span className="mt-4 inline-flex h-10 items-center rounded-lg px-4 text-sm font-semibold text-white" style={{ background: shown }}>Pay fees</span>
          <p className="mt-4 text-xs text-mute">Contrast with white text: {contrast(shown, "#FFFFFF").toFixed(1)} : 1. Your name, initials and colour carry through every screen, receipt and message.</p>
        </Card>
      </aside>
    </form>
  );
}
