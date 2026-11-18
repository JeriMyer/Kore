"use client";
import { useFormStatus } from "react-dom";
import type { ComponentProps } from "react";
import { Button } from "./button";

export function SubmitButton({
  children,
  pending,
  ...props
}: ComponentProps<typeof Button> & { pending?: string }) {
  const status = useFormStatus();
  return (
    <Button type="submit" disabled={status.pending || props.disabled} aria-busy={status.pending} {...props}>
      {status.pending && pending ? pending : children}
    </Button>
  );
}
