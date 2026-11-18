import Link from "next/link";
import { EmptyState } from "@/components/ui/surface";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-lg px-4 py-16">
      <EmptyState title="This page isn’t available to you" action={<Link href="/schools" className="text-sm font-semibold text-brand-ink">Go to your schools</Link>}>
        It may not exist, or your role in this school doesn’t include it.
      </EmptyState>
    </main>
  );
}
