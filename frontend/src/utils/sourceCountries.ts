/** Curated ISO 3166-1 alpha-2 list for ledger PIT/ZG country picker. */
export const SOURCE_COUNTRY_OPTIONS: Array<{ code: string; label: string }> = [
  { code: "AT", label: "Austria" },
  { code: "BE", label: "Belgium" },
  { code: "CH", label: "Switzerland" },
  { code: "CZ", label: "Czechia" },
  { code: "DE", label: "Germany" },
  { code: "DK", label: "Denmark" },
  { code: "ES", label: "Spain" },
  { code: "FI", label: "Finland" },
  { code: "FR", label: "France" },
  { code: "GB", label: "United Kingdom" },
  { code: "IE", label: "Ireland" },
  { code: "IT", label: "Italy" },
  { code: "LU", label: "Luxembourg" },
  { code: "NL", label: "Netherlands" },
  { code: "NO", label: "Norway" },
  { code: "PT", label: "Portugal" },
  { code: "SE", label: "Sweden" },
  { code: "US", label: "United States" },
];

export function sourceCountryLabel(code: string | null | undefined): string {
  if (!code) return "—";
  const hit = SOURCE_COUNTRY_OPTIONS.find((o) => o.code === code);
  return hit ? `${hit.code} · ${hit.label}` : code;
}
