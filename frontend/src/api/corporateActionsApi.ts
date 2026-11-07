import { apiClient } from "./client";

export type CorporateActionKind = "SPLIT" | "MERGER_AUDIT" | "SPINOFF_AUDIT";

export type CorporateAction = {
  id: number;
  userId: number;
  accountId: number;
  instrumentId: number;
  kind: CorporateActionKind | string;
  effectiveAt: string;
  ratioNum: number | null;
  ratioDen: number | null;
  notes: string | null;
  createdAt: string;
  instrumentSymbol: string | null;
  instrumentName: string | null;
};

export type CreateCorporateActionInput = {
  kind: CorporateActionKind;
  instrumentId: number;
  effectiveAt?: string;
  notes?: string | null;
  ratioNum?: number;
  ratioDen?: number;
};

export async function fetchCorporateActions(
  accountId: number,
): Promise<CorporateAction[]> {
  return apiClient.get<CorporateAction[]>(
    `/api/accounts/${accountId}/corporate-actions`,
  );
}

export async function createCorporateAction(
  accountId: number,
  body: CreateCorporateActionInput,
): Promise<CorporateAction> {
  return apiClient.post<CorporateAction>(
    `/api/accounts/${accountId}/corporate-actions`,
    body,
  );
}
