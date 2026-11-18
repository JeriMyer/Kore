import { parsePhoneNumberFromString } from "libphonenumber-js";

/**
 * Normalises a phone number to E.164 (+2348031234567). Numbers without a country
 * code are read as Nigerian. Returns null when the number is not valid.
 */
export function normalisePhone(input: string, defaultCountry: "NG" = "NG"): string | null {
  const cleaned = input.trim();
  if (!cleaned) return null;
  const parsed = parsePhoneNumberFromString(cleaned, defaultCountry);
  if (!parsed || !parsed.isValid()) return null;
  return parsed.number;
}

/** "+2348031234567" → "0803 123 4567" for Nigerian numbers; international format otherwise. */
export function formatPhone(e164: string | null | undefined): string {
  if (!e164) return "—";
  const parsed = parsePhoneNumberFromString(e164);
  if (!parsed) return e164;
  return parsed.country === "NG" ? parsed.formatNational() : parsed.formatInternational();
}
