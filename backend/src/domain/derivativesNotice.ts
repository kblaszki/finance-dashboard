/**
 * Informational FR-025 detector — not a pricing engine and does not change PIT-38 inclusion.
 */

const EQUITY_LIKE = new Set(["STOCK", "ETF"]);

/** Curated keyword fragments matched against symbol + name (case-insensitive). */
export const DERIVATIVE_KEYWORDS = [
  "FUTURE",
  "FUTURES",
  "OPTION",
  "WARRANT",
  "CFD",
  "SWAP",
  "FORWARD",
  "TURBO",
  "KNOCK",
  "CALL SPREAD",
  "PUT SPREAD",
] as const;

export type DerivativeNoticeInstrument = {
  instrumentId: number;
  symbol: string;
  name: string;
  assetClass: string;
  reason: string;
};

export type DerivativesNotice = {
  show: boolean;
  instruments: DerivativeNoticeInstrument[];
};

export function isDerivativeLikeInstrument(inst: {
  assetClass: string;
  symbol: string;
  name: string;
}): { match: boolean; reason: string } {
  const assetClass = String(inst.assetClass ?? "").trim().toUpperCase();
  if (assetClass && !EQUITY_LIKE.has(assetClass)) {
    return {
      match: true,
      reason: `assetClass ${assetClass} is outside STOCK/ETF`,
    };
  }
  const hay = `${inst.symbol} ${inst.name}`.toUpperCase();
  for (const kw of DERIVATIVE_KEYWORDS) {
    if (hay.includes(kw)) {
      return { match: true, reason: `name/symbol matches “${kw}”` };
    }
  }
  return { match: false, reason: "" };
}

export function buildDerivativesNotice(
  instruments: Array<{
    id: number;
    symbol: string;
    name: string;
    assetClass: string;
  }>,
): DerivativesNotice {
  const seen = new Set<number>();
  const matched: DerivativeNoticeInstrument[] = [];
  for (const inst of instruments) {
    if (seen.has(inst.id)) continue;
    seen.add(inst.id);
    const hit = isDerivativeLikeInstrument(inst);
    if (!hit.match) continue;
    matched.push({
      instrumentId: inst.id,
      symbol: inst.symbol,
      name: inst.name,
      assetClass: inst.assetClass,
      reason: hit.reason,
    });
  }
  matched.sort((a, b) => a.symbol.localeCompare(b.symbol));
  return { show: matched.length > 0, instruments: matched };
}
