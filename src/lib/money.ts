/** Amounts are stored as integer kobo (1 naira = 100 kobo). */
export function nairaToKobo(naira: number): number {
  if (!Number.isFinite(naira)) throw new Error("Amount must be a number");
  return Math.round(naira * 100);
}

export function formatNaira(kobo: number | bigint, opts: { compact?: boolean } = {}): string {
  const n = Number(kobo) / 100;
  if (opts.compact) {
    const abs = Math.abs(n);
    if (abs >= 1e9) return `₦${(n / 1e9).toFixed(1).replace(/\.0$/, "")}B`;
    if (abs >= 1e6) return `₦${(n / 1e6).toFixed(1).replace(/\.0$/, "")}M`;
    if (abs >= 1e3) return `₦${Math.round(n / 1e3)}k`;
  }
  return `₦${n.toLocaleString("en-NG", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}
