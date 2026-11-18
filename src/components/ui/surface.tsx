import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

export function Card({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("rounded-[var(--radius-card)] border border-rule bg-surface", className)} {...props} />;
}

type Tone = "neutral" | "ok" | "warn" | "danger" | "info" | "brand";
const tones: Record<Tone, string> = {
  neutral: "bg-paper-2 text-ink-2",
  ok: "bg-ok-soft text-ok",
  warn: "bg-warn-soft text-warn",
  danger: "bg-danger-soft text-danger",
  info: "bg-info-soft text-info",
  brand: "bg-brand-soft text-brand-ink",
};

export function Pill({ tone = "neutral", className, ...props }: ComponentProps<"span"> & { tone?: Tone }) {
  return (
    <span
      className={cn("inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold", tones[tone], className)}
      {...props}
    />
  );
}

export function PageHeader({
  crumb,
  title,
  description,
  actions,
}: {
  crumb?: string;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-rule pb-5">
      <div className="min-w-0">
        {crumb && <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.08em] text-mute">{crumb}</p>}
        <h1 className="text-[22px] font-bold">{title}</h1>
        {description && <p className="mt-1 text-sm text-mute">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export function Kpi({ label, value, sub, href }: { label: string; value: ReactNode; sub?: ReactNode; href?: string }) {
  const body = (
    <>
      <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-mute">{label}</p>
      <p className="tabular mt-1.5 text-[26px] font-bold leading-tight tracking-tight text-ink">{value}</p>
      {sub && <p className="mt-1 text-xs text-mute">{sub}</p>}
    </>
  );
  const cls = "block rounded-[var(--radius-card)] border border-rule bg-surface px-4 py-4";
  return href ? (
    <a href={href} className={cn(cls, "hover:border-brand")}>
      {body}
    </a>
  ) : (
    <div className={cls}>{body}</div>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-[var(--radius-card)] border border-dashed border-rule-2 bg-surface px-6 py-10 text-center">
      <p className="font-semibold text-ink">{title}</p>
      {children && <div className="mx-auto mt-1 max-w-md text-sm text-mute">{children}</div>}
      {action && <div className="mt-4 flex justify-center gap-2">{action}</div>}
    </div>
  );
}

export function Avatar({ name, size = 32 }: { name: string; size?: number }) {
  const initials = name
    .replace(/^(Mr\.?|Mrs\.?|Miss|Ms\.?|Dr\.?|Pastor)\s+/i, "")
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 360;
  return (
    <span
      aria-hidden="true"
      className="inline-grid flex-none place-items-center rounded-full font-bold text-white"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.38), background: `hsl(${h} 42% 40%)` }}
    >
      {initials}
    </span>
  );
}

export function TableWrap({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("overflow-x-auto rounded-[var(--radius-card)] border border-rule bg-surface", className)} {...props} />;
}

export const th = "whitespace-nowrap border-b border-rule bg-paper-2 px-4 py-2.5 text-left text-[10.5px] font-bold uppercase tracking-[0.07em] text-mute";
export const td = "border-b border-rule px-4 py-3 align-middle text-sm";
