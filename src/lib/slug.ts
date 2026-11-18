const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/;
const RESERVED = new Set(["www", "app", "api", "admin", "mail", "help", "status", "docs", "s"]);

/** Turns a school name into a web-address-friendly slug: "St. Martha's College" → "stmarthas-college". */
export function slugify(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/['’.]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
}

export function slugProblem(slug: string): string | null {
  if (slug.length < 3) return "Use at least 3 characters.";
  if (slug.length > 40) return "Use 40 characters or fewer.";
  if (!SLUG_RE.test(slug)) return "Use lowercase letters, numbers and hyphens, starting and ending with a letter or number.";
  if (RESERVED.has(slug)) return "That address is reserved. Try another.";
  return null;
}
