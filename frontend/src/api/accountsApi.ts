import { apiClient } from "./client";

export const ACCOUNT_TYPES = [
  "BANK",
  "BROKERAGE",
  "CRYPTO",
  "PRECIOUS_METAL",
  "REAL_ESTATE",
  "CREDIT_CARD",
  "IKE",
  "IKZE",
  "TREASURY_BONDS",
  "OTHER",
  "MANUAL",
] as const;

export type AccountType = (typeof ACCOUNT_TYPES)[number];

/** Account currencies allowed by NBP FX whitelist (same as backend). */
export const ACCOUNT_CURRENCIES = ["PLN", "EUR", "USD"] as const;
export type AccountCurrency = (typeof ACCOUNT_CURRENCIES)[number];

const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  BANK: "Bank",
  BROKERAGE: "Brokerage",
  CRYPTO: "Crypto",
  PRECIOUS_METAL: "Precious metal",
  REAL_ESTATE: "Real estate",
  CREDIT_CARD: "Credit card",
  IKE: "IKE",
  IKZE: "IKZE",
  TREASURY_BONDS: "Treasury bonds",
  OTHER: "Other",
  MANUAL: "Manual",
};

export function accountTypeLabel(type: string): string {
  const key = String(type).trim().toUpperCase() as AccountType;
  return ACCOUNT_TYPE_LABELS[key] ?? type;
}

export type Account = {
  id: number;
  userId: number;
  accountType: AccountType;
  name: string;
  currency: string;
  cashBalance: number;
  holdingsValue: number;
  totalEquity: number;
  openingBalance: number;
  openingCashAsOf: string | null;
  description: string | null;
  rentalTaxMethod: "RYCZALT" | "SKALA" | null;
  totalBalance: number;
  createdAt: string;
  updatedAt: string;
};

export const ASSET_TRADE_ACCOUNT_TYPES = [
  "BROKERAGE",
  "IKE",
  "IKZE",
  "CRYPTO",
] as const;

export function supportsAssetTrades(accountType: string): boolean {
  return (ASSET_TRADE_ACCOUNT_TYPES as readonly string[]).includes(
    String(accountType).trim().toUpperCase(),
  );
}

export function supportsTreasuryBonds(accountType: string): boolean {
  return String(accountType).trim().toUpperCase() === "TREASURY_BONDS";
}

export function supportsPreciousMetals(accountType: string): boolean {
  return String(accountType).trim().toUpperCase() === "PRECIOUS_METAL";
}

export type CreateAccountInput = {
  name: string;
  currency?: string;
  openingBalance?: number;
  openingCashAsOf?: string | null;
  description?: string | null;
  accountType?: AccountType;
};

export type UpdateAccountInput = {
  name?: string;
  currency?: string;
  description?: string | null;
  rentalTaxMethod?: "RYCZALT" | "SKALA" | null;
};

export async function fetchAccounts(): Promise<Account[]> {
  return apiClient.get<Account[]>("/api/accounts");
}

export async function createAccount(input: CreateAccountInput): Promise<Account> {
  return apiClient.post<Account>("/api/accounts", input);
}

export async function fetchAccount(id: number): Promise<Account> {
  return apiClient.get<Account>(`/api/accounts/${id}`);
}

export type AccountBalanceHistoryPoint = {
  month: string;
  /** Cash end-of-month (legacy alias of cashBalance). */
  balance: number;
  cashBalance: number;
  holdingsValue: number;
  totalEquity: number;
};

export type AccountBalanceHistory = {
  accountId: number;
  currency: string;
  monthCount: number;
  series: AccountBalanceHistoryPoint[];
};

export async function fetchAccountBalanceHistory(
  id: number,
  options: { month?: string; months?: number } = {},
): Promise<AccountBalanceHistory> {
  const params = new URLSearchParams();
  if (options.month) params.set("month", options.month);
  if (options.months != null) params.set("months", String(options.months));
  const query = params.toString();
  return apiClient.get<AccountBalanceHistory>(
    `/api/accounts/${id}/balance-history${query ? `?${query}` : ""}`,
  );
}

export async function updateAccount(id: number, input: UpdateAccountInput): Promise<Account> {
  return apiClient.patch<Account>(`/api/accounts/${id}`, input);
}

export async function deleteAccount(id: number): Promise<void> {
  await apiClient.delete(`/api/accounts/${id}`);
}
