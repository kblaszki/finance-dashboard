import { apiClient } from "./client";

export type PositionTransfer = {
  id: number;
  userId: number;
  fromAccountId: number;
  toAccountId: number;
  instrumentId: number;
  quantity: number;
  effectiveAt: string;
  notes: string | null;
  createdAt: string;
  instrumentSymbol: string | null;
  instrumentName: string | null;
};

export type CreatePositionTransferInput = {
  toAccountId: number;
  instrumentId: number;
  quantity: number;
  effectiveAt?: string;
  notes?: string | null;
};

export async function fetchPositionTransfers(
  accountId: number,
): Promise<PositionTransfer[]> {
  return apiClient.get<PositionTransfer[]>(
    `/api/accounts/${accountId}/position-transfers`,
  );
}

export async function createPositionTransfer(
  accountId: number,
  body: CreatePositionTransferInput,
): Promise<PositionTransfer> {
  return apiClient.post<PositionTransfer>(
    `/api/accounts/${accountId}/position-transfers`,
    body,
  );
}
