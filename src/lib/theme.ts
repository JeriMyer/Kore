import type { CSSProperties } from "react";

/**
 * School brand colours drive buttons and highlights. A colour that is too light to
 * carry white text (WCAG AA, 4.5:1) is darkened until it does, keeping its hue.
 */
const HEX_RE = /^#([0-9a-f]{6})$/i;
export const DEFAULT_BRAND = "#0BA4DB";

function toRgb(hex: string): [number, number, number] {
  const m = HEX_RE.exec(hex);
  if (!m) throw new Error(`Not a colour: ${hex}`);
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex([r, g, b]: [number, number, number]): string {
  return "#" + [r, g, b].map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("").toUpperCase();
}

function luminance(hex: string): number {
  const [r, g, b] = toRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

/** Returns the colour, darkened if needed so white text on it meets 4.5:1. */
export function accessibleBrand(hex: string | null | undefined): string {
  const base = hex && HEX_RE.test(hex) ? hex.toUpperCase() : DEFAULT_BRAND;
  if (contrast(base, "#FFFFFF") >= 4.5) return base;
  let rgb = toRgb(base);
  for (let i = 0; i < 60; i++) {
    rgb = rgb.map((v) => v * 0.95) as [number, number, number];
    const candidate = toHex(rgb);
    if (contrast(candidate, "#FFFFFF") >= 4.5) return candidate;
  }
  return "#011B33";
}

export function brandStyle(hex: string | null | undefined): CSSProperties {
  return { ["--brand" as string]: accessibleBrand(hex) } as CSSProperties;
}

export const BRAND_PRESETS = [
  { hex: "#0BA4DB", name: "Blue" },
  { hex: "#8B2F3A", name: "Claret" },
  { hex: "#1F7A4D", name: "Green" },
  { hex: "#5B3FD1", name: "Indigo" },
  { hex: "#D9601A", name: "Orange" },
  { hex: "#0F4C81", name: "Navy" },
] as const;
