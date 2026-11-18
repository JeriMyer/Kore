import { normalisePhone } from "./phone";

/** Columns the roster importer understands, with the header names schools commonly use. */
export const ROSTER_COLUMNS = {
  first_name: ["first name", "firstname", "first", "given name"],
  last_name: ["last name", "surname", "lastname", "family name"],
  full_name: ["name", "full name", "student name", "pupil name", "student"],
  class_name: ["class", "class name", "form", "grade", "arm"],
  admission_no: ["admission no", "admission number", "admission", "reg no", "student id", "adm no"],
  gender: ["gender", "sex"],
  date_of_birth: ["date of birth", "dob", "birthday", "birth date"],
  parent_name: ["parent name", "parent", "guardian", "guardian name", "father/mother", "parent/guardian"],
  parent_phone: ["parent phone", "phone", "parent number", "guardian phone", "phone number", "mobile"],
  relationship: ["relationship", "relation"],
} as const;

export type RosterField = keyof typeof ROSTER_COLUMNS;

export type ParsedRow = {
  line: number;
  first_name: string;
  last_name: string;
  class_name: string;
  admission_no?: string;
  gender?: "F" | "M";
  date_of_birth?: string;
  parent_name?: string;
  parent_phone?: string;
  relationship?: string;
  errors: string[];
};

const norm = (s: string) => s.toLowerCase().replace(/[_\-.]/g, " ").replace(/\s+/g, " ").trim();

export function mapHeaders(headers: string[]): Partial<Record<RosterField, string>> {
  const out: Partial<Record<RosterField, string>> = {};
  for (const h of headers) {
    const n = norm(h);
    for (const [field, names] of Object.entries(ROSTER_COLUMNS) as [RosterField, readonly string[]][]) {
      if (!out[field] && (names as readonly string[]).includes(n)) out[field] = h;
    }
  }
  return out;
}

function parseDate(v: string): string | undefined | null {
  const t = v.trim();
  if (!t) return undefined;
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(t); // Nigerian order: day/month/year
  if (m) {
    const [d, mo, y] = [Number(m[1]), Number(m[2]), m[3]];
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) return `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  }
  return null;
}

export function parseRoster(records: Record<string, string>[], headers: string[]): { rows: ParsedRow[]; mapping: Partial<Record<RosterField, string>> } {
  const mapping = mapHeaders(headers);
  const get = (r: Record<string, string>, f: RosterField) => (mapping[f] ? String(r[mapping[f]!] ?? "").trim() : "");
  const rows: ParsedRow[] = [];
  records.forEach((r, i) => {
    if (Object.values(r).every((v) => !String(v ?? "").trim())) return;
    const errors: string[] = [];
    let first = get(r, "first_name");
    let last = get(r, "last_name");
    const full = get(r, "full_name");
    if ((!first || !last) && full) {
      const parts = full.split(/\s+/);
      if (full.includes(",")) {
        const [l, f] = full.split(",").map((x) => x.trim());
        last = last || l;
        first = first || f;
      } else {
        first = first || parts.slice(0, -1).join(" ") || parts[0];
        last = last || (parts.length > 1 ? parts[parts.length - 1] : "");
      }
    }
    if (!first) errors.push("First name is missing");
    if (!last) errors.push("Surname is missing");
    const class_name = get(r, "class_name");
    if (!class_name) errors.push("Class is missing");
    const g = get(r, "gender").toLowerCase();
    const gender = ["f", "female", "girl"].includes(g) ? "F" : ["m", "male", "boy"].includes(g) ? "M" : undefined;
    if (g && !gender) errors.push(`Gender “${get(r, "gender")}” not recognised`);
    const dobRaw = get(r, "date_of_birth");
    const dob = parseDate(dobRaw);
    if (dob === null) errors.push(`Date of birth “${dobRaw}” not recognised (use DD/MM/YYYY)`);
    const phoneRaw = get(r, "parent_phone");
    const phone = phoneRaw ? normalisePhone(phoneRaw) : undefined;
    if (phoneRaw && !phone) errors.push(`Phone “${phoneRaw}” is not a valid number`);
    const parent_name = get(r, "parent_name") || undefined;
    if (phone && !parent_name) errors.push("Parent phone given without a parent name");
    rows.push({
      line: i + 2,
      first_name: first,
      last_name: last,
      class_name,
      admission_no: get(r, "admission_no") || undefined,
      gender,
      date_of_birth: dob ?? undefined,
      parent_name,
      parent_phone: phone ?? undefined,
      relationship: get(r, "relationship") || undefined,
      errors,
    });
  });
  // Duplicate admission numbers inside the file.
  const seen = new Map<string, number>();
  for (const row of rows) {
    if (!row.admission_no) continue;
    const prev = seen.get(row.admission_no);
    if (prev) row.errors.push(`Admission number repeats line ${prev}`);
    else seen.set(row.admission_no, row.line);
  }
  return { rows, mapping };
}

export const ROSTER_TEMPLATE =
  "First name,Surname,Class,Admission no,Gender,Date of birth,Parent name,Parent phone,Relationship\n" +
  "Chidera,Nwankwo,JSS 2,,F,14/03/2013,Ifeoma Nwankwo,0803 541 2244,Mother\n" +
  "David,Nwankwo,Primary 2,,M,02/09/2018,Ifeoma Nwankwo,0803 541 2244,Mother\n";
