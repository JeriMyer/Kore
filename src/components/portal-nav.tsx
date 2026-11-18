"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Building2, GraduationCap, Home, Settings, Users, UserSquare2 } from "lucide-react";
import { cn } from "@/lib/cn";

export type NavKey = "overview" | "students" | "classes" | "staff" | "settings" | "children";
export type NavItem = { key: NavKey; label: string; href: string };

const ICONS = {
  overview: Home,
  students: GraduationCap,
  classes: Building2,
  staff: UserSquare2,
  settings: Settings,
  children: Users,
} as const;

function isActive(pathname: string, href: string, base: string) {
  return href === base ? pathname === base : pathname === href || pathname.startsWith(href + "/");
}

export function PortalNav({ items, base }: { items: NavItem[]; base: string }) {
  const pathname = usePathname();
  return (
    <nav aria-label="School" className="flex flex-col gap-0.5">
      {items.map((it) => {
        const Icon = ICONS[it.key];
        const active = isActive(pathname, it.href, base);
        return (
          <Link
            key={it.key}
            href={it.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium",
              active ? "bg-brand-soft font-semibold text-brand-ink" : "text-body hover:bg-paper-2 hover:text-ink",
            )}
          >
            <Icon size={16} strokeWidth={1.8} aria-hidden />
            {it.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function MobileNav({ items, base }: { items: NavItem[]; base: string }) {
  const pathname = usePathname();
  return (
    <nav aria-label="School" className="-mx-4 flex gap-1 overflow-x-auto border-b border-rule bg-surface px-4 lg:hidden">
      {items.map((it) => {
        const active = isActive(pathname, it.href, base);
        return (
          <Link
            key={it.key}
            href={it.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "-mb-px whitespace-nowrap border-b-2 px-3 py-2.5 text-[13px] font-semibold",
              active ? "border-brand text-brand-ink" : "border-transparent text-mute",
            )}
          >
            {it.label}
          </Link>
        );
      })}
    </nav>
  );
}
