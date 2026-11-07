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
  carryforwardApplications: Array<{ originYear: number; amountPln: number }>;
  belka: BelkaSection;
  derivativesNotice?: DerivativesNotice;
};

export type DerivativesNoticeInstrument = {
  instrumentId: number;
  symbol: string;
  name: string;
  assetClass: string;
  reason: string;
};

export type DerivativesNotice = {
  show: boolean;
  instruments: DerivativesNoticeInstrument[];
};

export type BelkaRow = {
  cashTransactionId: number;
  accountId: number;
  accountName: string;
  accountType: string;
  categoryId: number;
  categoryName: string;
  occurredAt: string;
  warsawDate: string;
  amount: number;
  currency: string;
  amountPln: number;
  fxAsOfYmd: string | null;
};

export type BelkaExclusion = {
  cashTransactionId: number;
  accountId: number;
  accountName: string;
  accountType: string;
  reason: string;
  warsawDate: string;
  amount: number;
  currency: string;
};

export type BelkaSection = {
  basePln: number;
  taxDuePln: number;
  rows: BelkaRow[];
  exclusions: BelkaExclusion[];
  ratesUsed: Array<{ currency: string; rateDate: string; mid: number }>;
  categoryIds: number[];
};

export type BelkaCategoryMapping = {
  categoryId: number;
  name: string;
  ledgerType: string;
};

export type TaxLossCarryforward = {
  id: number;
  userId: number;
  originYear: number;
  originalAmountPln: number;
  remainingAmountPln: number;
  lumpSumTaxYear: number | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
};

export type CreateTaxLossCarryforwardInput = {
  originYear: number;
  originalAmountPln: number;
  remainingAmountPln?: number;
  lumpSumTaxYear?: number | null;
  notes?: string | null;
};

export type UpdateTaxLossCarryforwardInput = {
  originalAmountPln?: number;
  remainingAmountPln?: number;
  lumpSumTaxYear?: number | null;
  notes?: string | null;
};

export type PreSellSimulatorInput = {
  accountId: number;
  instrumentId: number;
  quantity: number;
  unitPrice: number;
  commission?: number;
  occurredAt?: string;
  settlementDate?: string | null;
};

export type PreSellSimulatorResult = {
  currency: string;
  quantity: number;
  proceeds: number;
  costBasis: number;
  sellCommission: number;
  realizedPnl: number;
  proceedsPln: number;
  costBasisPln: number;
  sellCommissionPln: number;
  realizedPnlPln: number;
  incrementalTaxPln: number;
  fxAsOfYmd: string | null;
  lotCloseCount: number;
  rulesetVersion: string;
  note: string;
};

export type TaxOverviewPlaceholder = {
  key: "rental" | string;
  title: string;
  status: "coming_soon" | string;
  note: string;
};

export type CryptoPitSection = {
  taxYear: number;
  rulesetVersion: string;
  disclaimer: string;
  basePln: number;
  taxDuePln: number;
  sells: Array<{
    tradeId: number;
    symbol: string;
    realizedPnlPln: number;
  }>;
  mode: "live" | "frozen";
  stale: boolean;
  frozenAt: string | null;
};

export type PitZgByCountry = {
  country: string;
  amountPln: number;
  count: number;
};

export type PitZgSection = {
  taxYear: number;
  rulesetVersion: string;
  basePln: number;
  rows: Array<{
    cashTransactionId: number;
    accountId: number;
    accountName: string;
    accountType: string;
    country: string;
    occurredAt: string;
    warsawDate: string;
    amount: number;
    currency: string;
    amountPln: number;
    fxAsOfYmd: string | null;
    description: string | null;
  }>;
  byCountry: PitZgByCountry[];
  unassignedIncomeCount: number;
  ratesUsed: Array<{ currency: string; rateDate: string; mid: number }>;
  mode: "live" | "frozen";
  stale: boolean;
  frozenAt: string | null;
};

export type TaxOverview = {
  taxYear: number;
  rulesetVersion: string;
  disclaimer: string;
  mode: "live" | "frozen";
  stale: boolean;
  frozenAt: string | null;
  pit38: {
    taxableGainPln: number;
    taxDuePln: number;
    realizedPnlPln: number;
    carryforwardAppliedPln: number;
    sellCount: number;
  };
  belka: {
    basePln: number;
    taxDuePln: number;
    rowCount: number;
  };
  pitZg: {
    basePln: number;
    byCountry: PitZgByCountry[];
    unassignedIncomeCount: number;
    rowCount: number;
    stale: boolean;
    frozenAt: string | null;
  };
  cryptoPit: {
    basePln: number;
    taxDuePln: number;
    sellCount: number;
    stale: boolean;
    frozenAt: string | null;
  };
  rental: {
    incomePln: number;
    expensePln: number;
    netPln: number;
    accountCount: number;
    note: string;
  };
  wrappers: {
    contributionPln: number;
    withdrawalPln: number;
    contributionCount: number;
    withdrawalCount: number;
    note: string;
  };
  placeholders: TaxOverviewPlaceholder[];
  derivativesNotice?: DerivativesNotice;
};

export async function fetchTaxOverview(
  year: number,
  mode: "live" | "frozen" = "live",
): Promise<TaxOverview> {
  return apiClient.get<TaxOverview>(
    `/api/tax/${year}/overview?mode=${mode}`,
  );
}

export type TaxChecklistItem = {
  itemKey: string;
  label: string;
  done: boolean;
  updatedAt: string | null;
};

export type TaxChecklistResponse = {
  taxYear: number;
  items: TaxChecklistItem[];
};

export async function fetchTaxChecklist(
  year: number,
): Promise<TaxChecklistResponse> {
  return apiClient.get<TaxChecklistResponse>(`/api/tax/${year}/checklist`);
}

export async function setTaxChecklistItem(
  year: number,
  itemKey: string,
  done: boolean,
): Promise<TaxChecklistItem> {
  return apiClient.patch<TaxChecklistItem>(
    `/api/tax/${year}/checklist/${itemKey}`,
    { done },
  );
}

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

export async function fetchLossCarryforwards(): Promise<TaxLossCarryforward[]> {
  return apiClient.get<TaxLossCarryforward[]>("/api/tax/loss-carryforwards");
}

export async function createLossCarryforward(
  body: CreateTaxLossCarryforwardInput,
): Promise<TaxLossCarryforward> {
  return apiClient.post<TaxLossCarryforward>(
    "/api/tax/loss-carryforwards",
    body,
  );
}

export async function updateLossCarryforward(
  id: number,
  body: UpdateTaxLossCarryforwardInput,
): Promise<TaxLossCarryforward> {
  return apiClient.patch<TaxLossCarryforward>(
    `/api/tax/loss-carryforwards/${id}`,
    body,
  );
}

export async function deleteLossCarryforward(id: number): Promise<void> {
  await apiClient.delete(`/api/tax/loss-carryforwards/${id}`);
}

export async function simulatePreSell(
  body: PreSellSimulatorInput,
): Promise<PreSellSimulatorResult> {
  return apiClient.post<PreSellSimulatorResult>(
    "/api/tax/pre-sell-simulator",
    body,
  );
}

export async function fetchBelkaCategories(): Promise<BelkaCategoryMapping[]> {
  return apiClient.get<BelkaCategoryMapping[]>("/api/tax/belka-categories");
}

export async function setBelkaCategories(
  categoryIds: number[],
): Promise<BelkaCategoryMapping[]> {
  return apiClient.put<BelkaCategoryMapping[]>("/api/tax/belka-categories", {
    categoryIds,
  });
}

export async function downloadBelkaCsv(
  year: number,
  mode: "live" | "frozen" = "live",
): Promise<Blob> {
  return apiClient.getBlob(`/api/tax/${year}/belka.csv?mode=${mode}`);
}

export async function fetchPitZg(
  year: number,
  mode: "live" | "frozen" = "live",
): Promise<PitZgSection> {
  return apiClient.get<PitZgSection>(
    `/api/tax/${year}/pit-zg?mode=${mode}`,
  );
}

export async function freezePitZg(year: number): Promise<PitZgSection> {
  return apiClient.post<PitZgSection>(`/api/tax/${year}/pit-zg/freeze`, {});
}

export async function downloadPitZgCsv(
  year: number,
  mode: "live" | "frozen" = "live",
): Promise<Blob> {
  return apiClient.getBlob(`/api/tax/${year}/pit-zg.csv?mode=${mode}`);
}

export async function fetchCryptoPit(
  year: number,
  mode: "live" | "frozen" = "live",
): Promise<CryptoPitSection> {
  return apiClient.get<CryptoPitSection>(
    `/api/tax/${year}/crypto-pit?mode=${mode}`,
  );
}

export async function freezeCryptoPit(
  year: number,
): Promise<CryptoPitSection> {
  return apiClient.post<CryptoPitSection>(
    `/api/tax/${year}/crypto-pit/freeze`,
    {},
  );
}

export async function downloadCryptoPitCsv(
  year: number,
  mode: "live" | "frozen" = "live",
): Promise<Blob> {
  return apiClient.getBlob(`/api/tax/${year}/crypto-pit.csv?mode=${mode}`);
}

export type RentalSection = {
  taxYear: number;
  incomePln: number;
  expensePln: number;
  netPln: number;
  byAccount: Array<{
    accountId: number;
    accountName: string;
    method: "RYCZALT" | "SKALA" | null;
    incomePln: number;
    expensePln: number;
    netPln: number;
  }>;
  note: string;
};

export async function fetchRental(year: number): Promise<RentalSection> {
  return apiClient.get<RentalSection>(`/api/tax/${year}/rental`);
}

export async function downloadRentalCsv(year: number): Promise<Blob> {
  return apiClient.getBlob(`/api/tax/${year}/rental.csv`);
}

export type TaxWrapperEvent = {
  id: number;
  accountId: number;
  accountName: string;
  accountType: string;
  kind: "CONTRIBUTION" | "WITHDRAWAL";
  amount: number;
  occurredAt: string;
  notes: string | null;
};

export async function fetchWrapperEvents(): Promise<TaxWrapperEvent[]> {
  return apiClient.get<TaxWrapperEvent[]>("/api/tax/wrapper-events");
}

export async function createWrapperEvent(body: {
  accountId: number;
  kind: "CONTRIBUTION" | "WITHDRAWAL";
  amount: number;
  occurredAt: string;
  notes?: string | null;
}): Promise<TaxWrapperEvent> {
  return apiClient.post<TaxWrapperEvent>("/api/tax/wrapper-events", body);
}

export async function deleteWrapperEvent(id: number): Promise<void> {
  await apiClient.delete(`/api/tax/wrapper-events/${id}`);
}
