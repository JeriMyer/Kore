import type { ReactNode } from "react";
import Link from "next/link";
import { BRAND } from "@/lib/brand";

export function Wordmark() {
  return (
    <Link href="/" className="inline-flex items-center gap-2 text-[19px] font-bold tracking-tight text-ink">
      <span className="grid size-7 place-items-center rounded-lg bg-ink text-sm text-white">{BRAND.name[0]}</span>
      {BRAND.name}
    </Link>
  );
}

export function AuthShell({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <main className="flex min-h-screen flex-col items-center px-4 py-10">
      <Wordmark />
      <div className="mt-10 w-full max-w-sm rounded-[var(--radius-card)] border border-rule bg-surface p-6 shadow-[0_12px_32px_-16px_rgba(1,27,51,0.14)]">
        <h1 className="text-xl font-bold">{title}</h1>
        {subtitle && <p className="mt-1 mb-5 text-sm text-mute">{subtitle}</p>}
        {children}
      </div>
    </main>
  );
}
