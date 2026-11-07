import { badRequest } from "../lib/errors";

const ISO2 = /^[A-Z]{2}$/;

/**
 * Parse optional ISO 3166-1 alpha-2 country code (uppercase).
 * Empty / null / undefined → null. Rejects invalid shapes.
 */
export function parseSourceCountry(value: unknown): string | null {
  if (value === undefined || value === null || value === "") return null;
  const code = String(value).trim().toUpperCase();
  if (!ISO2.test(code)) {
    throw badRequest("sourceCountry must be a 2-letter ISO country code");
  }
  return code;
}

/** INCOME may carry a country; other types force null. */
export function sourceCountryForTxType(
  type: string,
  sourceCountry: string | null,
): string | null {
  if (String(type).toUpperCase() !== "INCOME") return null;
  return sourceCountry;
}
