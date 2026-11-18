import { describe, expect, it } from "vitest";
import Papa from "papaparse";
import { parseRoster, ROSTER_TEMPLATE } from "./roster";

const parse = (csv: string) => {
  const r = Papa.parse<Record<string, string>>(csv, { header: true, skipEmptyLines: true });
  return parseRoster(r.data, r.meta.fields ?? []);
};

describe("roster import", () => {
  it("reads the template cleanly", () => {
    const { rows } = parse(ROSTER_TEMPLATE);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ first_name: "Chidera", last_name: "Nwankwo", class_name: "JSS 2", gender: "F", date_of_birth: "2013-03-14", parent_phone: "+2348035412244" });
    expect(rows.every((r) => r.errors.length === 0)).toBe(true);
  });
  it("understands a single name column and common header spellings", () => {
    const { rows } = parse("Student Name,Form,Sex,Phone\n\"Nwankwo, Chidera\",JSS 2,Female,08035412244\nTobi Adebayo,JSS 2,boy,");
    expect(rows[0]).toMatchObject({ first_name: "Chidera", last_name: "Nwankwo", gender: "F" });
    expect(rows[0].errors).toContain("Parent phone given without a parent name");
    expect(rows[1]).toMatchObject({ first_name: "Tobi", last_name: "Adebayo", gender: "M" });
  });
  it("flags problems row by row in plain words", () => {
    const { rows } = parse("First name,Surname,Class,Admission no,Parent phone,Parent name\nAda,,JSS 1,A1,12345,X\nBola,Ade,,A1,,");
    expect(rows[0].errors).toEqual(expect.arrayContaining(["Surname is missing", "Phone “12345” is not a valid number"]));
    expect(rows[1].errors).toEqual(expect.arrayContaining(["Class is missing", "Admission number repeats line 2"]));
  });
});
