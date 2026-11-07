import { apiClient } from "./client";

export type Pit38SellRow = {
  tradeId: number;
  accountId: number;
  accountName: string;
  accountType: string;
  instrumentId: number;
  symbol: string;
  name: string;
  occurredAt: string;
  settlementDate: string | null;
  warsawTradeDate: string;
  quantity: number;
  unitPrice: number;
  commission: number;
  currency: string;
  proceeds: number;
  costBasis: number;
  sellCommission: number;
  realizedPnl: number;
  proceedsPln: number;
  costBasisPln: number;
  sellCommissionPln: number;
  realizedPnlPln: number;
  lotCloseCount: number;
  fxAsOfYmd: string | null;
  fxMid: number | null;
};

export type Pit38Exclusion = {
  tradeId: number;
  accountId: number;
  accountName: string;
  accountType: string;
  reason: string;
  warsawTradeDate: string;
  symbol: string;
  realizedPnl: number;
  currency: string;
};

export type Pit38Report = {
  taxYear: number;
  rulesetVersion: string;
  disclaimer: string;
  mode: "live" | "frozen";
  stale: boolean;
  frozenAt: string | null;
  totals: {
    proceedsPln: number;
    costBasisPln: number;
    sellCommissionPln: number;
    realizedPnlPln: number;
    taxableGainPln: number;
    carryforwardAppliedPln: number;
    taxDuePln: number;
  };
  sells: Pit38SellRow[];
  exclusions: Pit38Exclusion[];
  ratesUsed: Array<{ currency: string; rateDate: string; mid: number }>;
};

export async function fetchPit38Report(
  year: number,
  mode: "live" | "frozen" = "live",
): Promise<Pit38Report> {
  return apiClient.get<Pit38Report>(
    `/api/tax/${year}/pit38?mode=${mode}`,
  );
}

export async function freezePit38Report(year: number): Promise<Pit38Report> {
  return apiClient.post<Pit38Report>(`/api/tax/${year}/pit38/freeze`, {});
}

export async function downloadPit38Csv(
  year: number,
  mode: "live" | "frozen" = "live",
): Promise<Blob> {
  return apiClient.getBlob(`/api/tax/${year}/pit38.csv?mode=${mode}`);
}
