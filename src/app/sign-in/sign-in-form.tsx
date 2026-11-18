"use client";
import { useActionState, useState } from "react";
import { sendCode, verifyCode, type SignInState } from "./actions";
import { Field, FormNotice, Input } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { formatPhone } from "@/lib/phone";

export function SignInForm({ next }: { next?: string }) {
  const [sendState, send] = useActionState<SignInState, FormData>(sendCode, { step: "phone" });
  const [verifyState, verify] = useActionState<SignInState, FormData>(verifyCode, {});
  const [editing, setEditing] = useState(false);
  const onCodeStep = sendState.step === "code" && !editing;
  const phone = sendState.phone ?? "";

  if (!onCodeStep) {
    return (
      <form action={(f) => { setEditing(false); send(f); }} className="flex flex-col gap-4">
        <Field label="Phone number" htmlFor="phone" error={sendState.fieldErrors?.phone} hint="The number your school has for you.">
          <Input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="0803 123 4567"
            defaultValue={phone ? formatPhone(phone) : ""} required aria-invalid={Boolean(sendState.fieldErrors?.phone)} />
        </Field>
        <FormNotice state={sendState.step === "phone" ? sendState : {}} />
        <SubmitButton variant="primary" size="lg" pending="Sending code…">Send me a code</SubmitButton>
      </form>
    );
  }

  return (
    <form action={verify} className="flex flex-col gap-4">
      <input type="hidden" name="phone" value={phone} />
      <input type="hidden" name="next" value={next ?? ""} />
      <p className="text-sm text-body">
        Enter the code we sent to <b className="text-ink">{formatPhone(phone)}</b>.
      </p>
      <Field label="6-digit code" htmlFor="code" error={verifyState.fieldErrors?.code}>
        <Input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="123456"
          className="tabular text-lg tracking-[0.3em]" autoFocus required aria-invalid={Boolean(verifyState.fieldErrors?.code)} />
      </Field>
      <FormNotice state={verifyState} />
      <SubmitButton variant="primary" size="lg" pending="Checking…">Sign in</SubmitButton>
      <div className="flex justify-between text-sm">
        <button type="button" className="font-semibold text-brand-ink" onClick={() => setEditing(true)}>Use a different number</button>
        <button type="submit" formAction={send} name="phone" value={phone} formNoValidate className="font-semibold text-brand-ink">Send a new code</button>
      </div>
    </form>
  );
}
