import { describe, expect, it } from "vitest";
import { formatNaira, nairaToKobo } from "./money";
import { formatPhone, normalisePhone } from "./phone";
import { slugify, slugProblem } from "./slug";
import { accessibleBrand, contrast } from "./theme";

describe("money", () => {
  it("stores naira as integer kobo", () => {
    expect(nairaToKobo(184000)).toBe(18_400_000);
    expect(nairaToKobo(0.1 + 0.2)).toBe(30);
  });
  it("formats kobo as naira", () => {
    expect(formatNaira(18_400_000)).toBe("₦184,000");
    expect(formatNaira(6_840_000_000, { compact: true })).toBe("₦68.4M");
    expect(formatNaira(150_050)).toBe("₦1,500.5");
  });
});

describe("phone", () => {
  it("normalises Nigerian numbers in common shapes to E.164", () => {
    for (const n of ["08035412244", "0803 541 2244", "+234 803 541 2244", "2348035412244"]) {
      expect(normalisePhone(n)).toBe("+2348035412244");
    }
  });
  it("rejects numbers that are not valid", () => {
    expect(normalisePhone("12345")).toBeNull();
    expect(normalisePhone("")).toBeNull();
  });
  it("formats for display", () => {
    expect(formatPhone("+2348035412244")).toBe("0803 541 2244");
    expect(formatPhone(null)).toBe("—");
  });
});

describe("slug", () => {
  it("makes web addresses from school names", () => {
    expect(slugify("St. Martha's College")).toBe("st-marthas-college");
    expect(slugify("  Greenfield & Sons Academy ")).toBe("greenfield-and-sons-academy");
  });
  it("explains problems in plain words", () => {
    expect(slugProblem("ab")).toMatch(/at least 3/);
    expect(slugProblem("www")).toMatch(/reserved/);
    expect(slugProblem("Bad Slug")).toMatch(/lowercase/);
    expect(slugProblem("stmarthas")).toBeNull();
  });
});

describe("brand colour", () => {
  it("keeps colours that already carry white text", () => {
    expect(accessibleBrand("#8B2F3A")).toBe("#8B2F3A");
  });
  it("darkens colours that are too light, keeping the hue", () => {
    const fixed = accessibleBrand("#FFE066");
    expect(contrast(fixed, "#FFFFFF")).toBeGreaterThanOrEqual(4.5);
    expect(fixed).not.toBe("#FFE066");
  });
  it("falls back to the default for invalid input", () => {
    expect(contrast(accessibleBrand("not a colour"), "#FFFFFF")).toBeGreaterThanOrEqual(4.5);
  });
});
