import { apiClient } from "./client";

export type MetalKind = "GOLD" | "SILVER" | "PLATINUM" | "PALLADIUM";
export type MetalForm = "BULLION_BAR" | "INVESTMENT_COIN";

export type MetalValuation = {
  fineMassGrams: number;
  fineMassTroyOz: number;
  priceUsdPerOz: number | null;
  priceAsOf: string | null;
  priceMissing: boolean;
  grossValueUsd: number | null;
  grossValueAccountCcy: number | null;
  costBasisAccountCcy: number | null;
  unrealizedPnlAccountCcy: number | null;
  fxMissing: boolean;
};

export type MetalPosition = {
  id: number;
  accountId: number;
  metal: MetalKind;
  form: MetalForm;
  quantity: number;
  unitMassGrams: number;
  purity: number;
  purchasedAt: string;
  unitCost: number;
  costCurrency: string;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  yahooSymbol: string | null;
  valuation: MetalValuation;
};

export type MetalPositionsListResponse = {
  positions: MetalPosition[];
  totals: {
    fineMassGrams: number;
    grossValue: number;
    costBasis: number;
    unrealizedPnl: number;
    priceMissing: boolean;
    fxMissing: boolean;
  };
};

export type CreateMetalPositionInput = {
  metal: MetalKind;
  form: MetalForm;
  quantity: number;
  unitMassGrams: number;
  purity: number;
  purchasedAt: string;
  unitCost: number;
  costCurrency: string;
  notes?: string | null;
};

export type UpdateMetalPositionInput = Partial<CreateMetalPositionInput>;

export async function fetchMetalPositions(
  accountId: number,
): Promise<MetalPositionsListResponse> {
  return apiClient.get<MetalPositionsListResponse>(
    `/api/accounts/${accountId}/metal-positions`,
  );
}

export async function createMetalPosition(
  accountId: number,
  body: CreateMetalPositionInput,
): Promise<MetalPosition> {
  return apiClient.post<MetalPosition>(
    `/api/accounts/${accountId}/metal-positions`,
    body,
  );
}

export async function updateMetalPosition(
  accountId: number,
  id: number,
  body: UpdateMetalPositionInput,
): Promise<MetalPosition> {
  return apiClient.patch<MetalPosition>(
    `/api/accounts/${accountId}/metal-positions/${id}`,
    body,
  );
}

export async function deleteMetalPosition(
  accountId: number,
  id: number,
): Promise<void> {
  await apiClient.delete(`/api/accounts/${accountId}/metal-positions/${id}`);
}
