import { apiClient } from "./client";

export type ShareMode = "EQUAL" | "WEIGHTS";
export type SharedRuleKind = "CATEGORY" | "TAG";

export type SharedPerson = {
  id: number;
  name: string;
  createdAt: string;
  updatedAt: string;
};

export type SharedPoolMember = {
  personId: number;
  name: string;
  weight: number;
};

export type SharedPoolRule = {
  id: number;
  kind: SharedRuleKind;
  categoryId: number | null;
  tagId: number | null;
};

export type SharedLedgerLine = {
  transactionId: number;
  accountId: number;
  accountName: string;
  occurredAt: string;
  description: string | null;
  categoryId: number | null;
  categoryName: string | null;
  tagIds: number[];
  sourceAmount: number;
  sourceCurrency: string;
  attributedAmount: number;
  excluded: boolean;
  poolAmount: number | null;
  fxMissing: boolean;
};

export type SharedContribution = {
  id: number;
  personId: number | null;
  personName: string;
  amount: number;
  currency: string;
  occurredAt: string;
  note: string | null;
  poolAmount: number | null;
  fxMissing: boolean;
};

export type SharedSettlement = {
  fromPersonId: number | null;
  fromName: string;
  toPersonId: number | null;
  toName: string;
  amount: number;
};

export type SharedPoolSummary = {
  settlementReady: boolean;
  currency: string;
  total: number | null;
  people: Array<{
    personId: number | null;
    name: string;
    weight: number;
    paid: number | null;
    share: number | null;
    net: number | null;
  }>;
  settlements: SharedSettlement[];
};

export type SharedPoolDetail = {
  id: number;
  name: string;
  currency: string;
  shareMode: ShareMode;
  ownerWeight: number;
  startsOn: string | null;
  endsOn: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  members: SharedPoolMember[];
  rules: SharedPoolRule[];
  ledgerLines: SharedLedgerLine[];
  contributions: SharedContribution[];
  summary: SharedPoolSummary;
};

export type SharedPoolListItem = {
  id: number;
  name: string;
  currency: string;
  shareMode: ShareMode;
  ownerWeight: number;
  startsOn: string | null;
  endsOn: string | null;
  notes: string | null;
  memberCount: number;
  total: number | null;
  yourNet: number | null;
  settlementReady: boolean;
  createdAt: string;
  updatedAt: string;
};

export type SharedPoolMemberInput = {
  personId: number;
  weight?: number;
};

export type SharedPoolRuleInput = {
  kind: SharedRuleKind;
  categoryId?: number;
  tagId?: number;
};

export type SharedPoolWrite = {
  name?: string;
  currency?: string;
  shareMode?: ShareMode;
  ownerWeight?: number;
  startsOn?: string | null;
  endsOn?: string | null;
  notes?: string | null;
  members?: SharedPoolMemberInput[];
  rules?: SharedPoolRuleInput[];
};

export type SharedContributionWrite = {
  personId: number | null;
  amount: number;
  currency?: string;
  occurredAt: string;
  note?: string | null;
};

export async function fetchSharedPeople(): Promise<SharedPerson[]> {
  return apiClient.get<SharedPerson[]>("/api/shared-people");
}

export async function createSharedPerson(input: { name: string }): Promise<SharedPerson> {
  return apiClient.post<SharedPerson>("/api/shared-people", input);
}

export async function updateSharedPerson(
  id: number,
  input: { name: string },
): Promise<SharedPerson> {
  return apiClient.patch<SharedPerson>(`/api/shared-people/${id}`, input);
}

export async function deleteSharedPerson(id: number): Promise<void> {
  await apiClient.delete(`/api/shared-people/${id}`);
}

export async function fetchSharedPools(): Promise<SharedPoolListItem[]> {
  return apiClient.get<SharedPoolListItem[]>("/api/shared-pools");
}

export async function fetchSharedPool(id: number): Promise<SharedPoolDetail> {
  return apiClient.get<SharedPoolDetail>(`/api/shared-pools/${id}`);
}

export async function createSharedPool(input: SharedPoolWrite): Promise<SharedPoolDetail> {
  return apiClient.post<SharedPoolDetail>("/api/shared-pools", input);
}

export async function updateSharedPool(
  id: number,
  input: SharedPoolWrite,
): Promise<SharedPoolDetail> {
  return apiClient.patch<SharedPoolDetail>(`/api/shared-pools/${id}`, input);
}

export async function deleteSharedPool(id: number): Promise<void> {
  await apiClient.delete(`/api/shared-pools/${id}`);
}

export async function createSharedContribution(
  poolId: number,
  input: SharedContributionWrite,
): Promise<SharedContribution> {
  return apiClient.post<SharedContribution>(
    `/api/shared-pools/${poolId}/contributions`,
    input,
  );
}

export async function updateSharedContribution(
  poolId: number,
  contributionId: number,
  input: SharedContributionWrite,
): Promise<SharedContribution> {
  return apiClient.patch<SharedContribution>(
    `/api/shared-pools/${poolId}/contributions/${contributionId}`,
    input,
  );
}

export async function deleteSharedContribution(
  poolId: number,
  contributionId: number,
): Promise<void> {
  await apiClient.delete(`/api/shared-pools/${poolId}/contributions/${contributionId}`);
}

export async function setSharedPoolTransaction(
  poolId: number,
  transactionId: number,
  input: { excluded?: boolean; amount?: number | null },
): Promise<{ transactionId: number; excluded: boolean; amount: number | null }> {
  return apiClient.put(`/api/shared-pools/${poolId}/transactions/${transactionId}`, input);
}

export async function clearSharedPoolTransaction(
  poolId: number,
  transactionId: number,
): Promise<void> {
  await apiClient.delete(`/api/shared-pools/${poolId}/transactions/${transactionId}`);
}
