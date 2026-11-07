import type {
  Account,
  AccountBalanceHistory,
} from "../accountsApi";
import type { AppConfig } from "../appConfigApi";
import type { AssetTrade } from "../assetTradesApi";
import type { AuthConfig, AuthUser } from "../authApi";
import type { CategoriesImportPreview } from "../categoriesApi";
import type { CategoryDescriptionRule } from "../categoryDescriptionRulesApi";
import type { AccountHoldingsResponse } from "../holdingsApi";
import type {
  Instrument,
  InstrumentHistory,
} from "../instrumentsApi";
import type { NetWorth, PeriodSummary } from "../statisticsApi";
import type {
  ImportColumnsPreview,
  ImportPreviewResult,
} from "../transactionsApi";
import type {
  CashTransfer,
  TransferImportPreview,
} from "../transfersApi";
import type { WatchlistItem } from "../watchlistApi";
import type { TaxOverview } from "../taxApi";

export const authUserFixture: AuthUser = {
  id: 1,
  email: "user@example.com",
  username: "user",
};

export const authConfigFixture: AuthConfig = {
  allowRegister: true,
};

export const importPreviewFixture: ImportPreviewResult = {
  rowCount: 2,
  categories: [
    {
      path: "Food",
      ledgerType: "EXPENSE",
      rowCount: 1,
      suggestedCategoryId: 2,
    },
  ],
  descriptionSuggestions: [
    {
      description: "Zabka",
      descriptionKey: "zabka",
      ledgerType: "EXPENSE",
      rowCount: 1,
      suggestedCategoryId: 2,
      suggestionSource: "history",
    },
  ],
  skipped: 0,
  skippedTransfers: [],
  duplicateCount: 0,
  skippedDuplicates: [],
};

export const importColumnsPreviewFixture: ImportColumnsPreview = {
  delimiter: ";",
  headers: ["Data", "Kwota", "Opis"],
  sampleRows: [["15.01.2026", "-12,50", "Sklep"]],
  suggestedMapping: {
    occurredAt: 0,
    amount: 1,
    description: 2,
    type: null,
    categoryPath: null,
    amountSignMode: "negativeIsExpense",
  },
  matchingPresetId: null,
};

export const categoryDescriptionRuleFixture: CategoryDescriptionRule = {
  id: 1,
  pattern: "zabka",
  ledgerType: "EXPENSE",
  categoryId: 2,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

export const categoriesImportPreviewFixture: CategoriesImportPreview = {
  rowCount: 2,
  existing: 1,
  toCreate: 1,
  rows: [
    { path: "Food", ledgerType: "EXPENSE", status: "exists" },
    { path: "Food/Groceries", ledgerType: "EXPENSE", status: "create" },
  ],
};

export const cashTransferFixture: CashTransfer = {
  id: 1,
  fromAccountId: 1,
  toAccountId: 2,
  fromCurrency: "PLN",
  toCurrency: "PLN",
  amountFrom: 100,
  amountTo: 100,
  fxRate: null,
  occurredAt: "2026-01-01T12:00:00.000Z",
  description: "Move",
  categoryId: null,
  createdAt: "2026-01-01T12:00:00.000Z",
};

export const periodSummaryFixture: PeriodSummary = {
  month: "2026-01",
  period: "month",
  label: "2026-01",
  currency: "PLN",
  income: 1000,
  expense: 400,
  net: 600,
  transfers: 50,
};

export const instrumentFixture: Instrument = {
  id: 1,
  symbol: "AAPL",
  name: "Apple Inc",
  exchange: "NASDAQ",
  micCode: "XNAS",
  country: "United States",
  currency: "USD",
  assetClass: "STOCK",
  provider: "twelve_data",
  providerSymbol: "AAPL",
  allowlisted: true,
};

export const instrumentHistoryFixture: InstrumentHistory = {
  instrument: instrumentFixture,
  currency: "USD",
  months: 12,
  year: null,
  oldestYear: 2020,
  newestYear: 2026,
  from: "2025-11-01",
  to: "2026-11-01",
  series: [
    { asOf: "2025-11-03", close: 180.5 },
    { asOf: "2025-11-04", close: 181.25 },
  ],
  backfilled: false,
};

export const watchlistItemFixture: WatchlistItem = {
  instrumentId: 1,
  createdAt: "2026-10-30T00:00:00.000Z",
  instrument: instrumentFixture,
  lastClose: 181.25,
  asOf: "2026-10-29",
};

export const appConfigFixture: AppConfig = {
  marketLiveApi: false,
};

export const accountEquityFixture: Account = {
  id: 1,
  userId: 1,
  accountType: "BROKERAGE",
  name: "Brokerage Cash",
  currency: "PLN",
  cashBalance: 10_000,
  holdingsValue: 2500,
  totalEquity: 12_500,
  openingBalance: 15_000,
  openingCashAsOf: null,
  description: null,
  rentalTaxMethod: null,
  totalBalance: 10_000,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

export const accountHoldingsFixture: AccountHoldingsResponse = {
  accountId: 1,
  currency: "PLN",
  holdingsValue: 2500,
  holdings: [
    {
      id: 1,
      accountId: 1,
      instrumentId: 1,
      symbol: "XTB",
      name: "XTB",
      quantity: 20,
      lastClose: 125,
      lastCloseAsOf: "2026-10-30",
      marketValue: 2500,
      currency: "PLN",
    },
  ],
};

export const assetTradeFixture: AssetTrade = {
  id: 1,
  accountId: 1,
  instrumentId: 1,
  side: "BUY",
  quantity: 20,
  unitPrice: 100,
  commission: 5,
  currency: "PLN",
  occurredAt: "2026-01-15T12:00:00.000Z",
  settlementDate: null,
  notes: null,
  createdAt: "2026-01-15T12:00:00.000Z",
  instrumentSymbol: "XTB",
  instrumentName: "XTB",
};

export const netWorthFixture: NetWorth = {
  currency: "PLN",
  asOf: "2026-10-30",
  byBucket: {
    cash: 1000,
    stock: 2500,
    crypto: 0,
    metal: 0,
    real_estate: 0,
    other: 0,
  },
  liabilities: 0,
  netWorth: 3500,
  ratesUsed: [],
};

export const accountBalanceHistoryFixture: AccountBalanceHistory = {
  accountId: 1,
  currency: "PLN",
  monthCount: 1,
  series: [
    {
      month: "2026-10",
      balance: 10_000,
      cashBalance: 10_000,
      holdingsValue: 2500,
      totalEquity: 12_500,
    },
  ],
};

export const taxOverviewFixture: TaxOverview = {
  taxYear: 2025,
  rulesetVersion: "pl-tax-2025.13",
  disclaimer: "Informational helper only.",
  mode: "live",
  stale: false,
  frozenAt: null,
  pit38: {
    taxableGainPln: 100,
    taxDuePln: 19,
    realizedPnlPln: 100,
    carryforwardAppliedPln: 0,
    sellCount: 1,
  },
  pitZg: {
    basePln: 20,
    byCountry: [{ country: "US", amountPln: 20, count: 1 }],
    unassignedIncomeCount: 0,
    rowCount: 1,
    stale: false,
    frozenAt: null,
  },
  cryptoPit: {
    basePln: 30,
    taxDuePln: 5.7,
    sellCount: 1,
    stale: false,
    frozenAt: null,
  },
  rental: {
    incomePln: 0,
    expensePln: 0,
    netPln: 0,
    accountCount: 0,
    note: "REAL_ESTATE cash helper",
  },
  pit38Form: {
    taxYear: 2025,
    layoutYear: 2025,
    layoutWarning: null,
    rows: [
      {
        part: "summary",
        poz: null,
        label: "Razem do zapłaty (poz. 35 + poz. 45)",
        amountPln: 24.7,
      },
    ],
    totalTaxDuePln: 24.7,
    notes: ["Informational helper only."],
  },
  wrappers: {
    contributionPln: 0,
    withdrawalPln: 0,
    contributionCount: 0,
    withdrawalCount: 0,
    note: "IKE/IKZE events",
  },
  placeholders: [],
  derivativesNotice: { show: false, instruments: [] },
};

export const transferImportPreviewFixture: TransferImportPreview = {
  rowCount: 1,
  accounts: [
    {
      name: "Checking",
      currency: "PLN",
      rowCount: 1,
      suggestedAccountId: 1,
    },
  ],
  rows: [
    {
      row: 2,
      occurredAt: "2026-01-01T12:00:00.000Z",
      fromAccountId: 1,
      toAccountId: 2,
      amountFrom: 10,
      amountTo: 10,
      description: "Move",
      duplicate: false,
    },
  ],
};

function assertAuthUserShape(value: AuthUser): void {
  if (typeof value.id !== "number") throw new Error("authUser.id");
  if (typeof value.email !== "string") throw new Error("authUser.email");
  if (typeof value.username !== "string") throw new Error("authUser.username");
}

function assertAuthConfigShape(value: AuthConfig): void {
  if (typeof value.allowRegister !== "boolean") {
    throw new Error("authConfig.allowRegister");
  }
}

function assertImportPreviewShape(value: ImportPreviewResult): void {
  if (typeof value.rowCount !== "number") throw new Error("import.rowCount");
  if (!Array.isArray(value.categories)) throw new Error("import.categories");
  if (!Array.isArray(value.descriptionSuggestions)) {
    throw new Error("import.descriptionSuggestions");
  }
  if (!Array.isArray(value.skippedTransfers)) {
    throw new Error("import.skippedTransfers");
  }
  if (typeof value.duplicateCount !== "number") {
    throw new Error("import.duplicateCount");
  }
  if (!Array.isArray(value.skippedDuplicates)) {
    throw new Error("import.skippedDuplicates");
  }
  const suggestion = value.descriptionSuggestions[0];
  if (suggestion) {
    if (typeof suggestion.descriptionKey !== "string") {
      throw new Error("import.descriptionSuggestions.descriptionKey");
    }
    if (
      suggestion.suggestionSource !== "rule" &&
      suggestion.suggestionSource !== "history" &&
      suggestion.suggestionSource !== null
    ) {
      throw new Error("import.descriptionSuggestions.suggestionSource");
    }
  }
}

function assertImportColumnsPreviewShape(value: ImportColumnsPreview): void {
  if (typeof value.delimiter !== "string") {
    throw new Error("columns.delimiter");
  }
  if (!Array.isArray(value.headers)) throw new Error("columns.headers");
  if (!Array.isArray(value.sampleRows)) throw new Error("columns.sampleRows");
  const map = value.suggestedMapping;
  if (typeof map !== "object" || !map) {
    throw new Error("columns.suggestedMapping");
  }
  for (const key of [
    "occurredAt",
    "amount",
    "description",
    "type",
    "categoryPath",
  ] as const) {
    if (map[key] !== null && typeof map[key] !== "number") {
      throw new Error(`columns.suggestedMapping.${key}`);
    }
  }
  if (typeof map.amountSignMode !== "string") {
    throw new Error("columns.suggestedMapping.amountSignMode");
  }
  if (
    value.matchingPresetId !== null &&
    typeof value.matchingPresetId !== "number"
  ) {
    throw new Error("columns.matchingPresetId");
  }
}

function assertDescriptionRuleShape(value: CategoryDescriptionRule): void {
  if (typeof value.id !== "number") throw new Error("rule.id");
  if (typeof value.pattern !== "string") throw new Error("rule.pattern");
  if (value.ledgerType !== "INCOME" && value.ledgerType !== "EXPENSE") {
    throw new Error("rule.ledgerType");
  }
  if (typeof value.categoryId !== "number") throw new Error("rule.categoryId");
}

function assertTransferImportPreviewShape(value: TransferImportPreview): void {
  if (typeof value.rowCount !== "number") throw new Error("transfer.rowCount");
  if (!Array.isArray(value.accounts)) throw new Error("transfer.accounts");
  if (!Array.isArray(value.rows)) throw new Error("transfer.rows");
  const account = value.accounts[0];
  if (account) {
    if (typeof account.name !== "string") {
      throw new Error("transfer.accounts.name");
    }
    if (typeof account.currency !== "string") {
      throw new Error("transfer.accounts.currency");
    }
    if (typeof account.rowCount !== "number") {
      throw new Error("transfer.accounts.rowCount");
    }
    if (
      account.suggestedAccountId !== null &&
      typeof account.suggestedAccountId !== "number"
    ) {
      throw new Error("transfer.accounts.suggestedAccountId");
    }
  }
  const row = value.rows[0];
  if (row) {
    if (typeof row.row !== "number") throw new Error("transfer.rows.row");
    if (typeof row.occurredAt !== "string") {
      throw new Error("transfer.rows.occurredAt");
    }
    if (typeof row.fromAccountId !== "number") {
      throw new Error("transfer.rows.fromAccountId");
    }
    if (typeof row.toAccountId !== "number") {
      throw new Error("transfer.rows.toAccountId");
    }
    if (typeof row.amountFrom !== "number") {
      throw new Error("transfer.rows.amountFrom");
    }
    if (typeof row.amountTo !== "number") {
      throw new Error("transfer.rows.amountTo");
    }
    if (typeof row.duplicate !== "boolean") {
      throw new Error("transfer.rows.duplicate");
    }
  }
}

function assertCategoriesImportPreviewShape(
  value: CategoriesImportPreview,
): void {
  if (typeof value.rowCount !== "number") throw new Error("catImport.rowCount");
  if (typeof value.existing !== "number") throw new Error("catImport.existing");
  if (typeof value.toCreate !== "number") throw new Error("catImport.toCreate");
  if (!Array.isArray(value.rows)) throw new Error("catImport.rows");
}

function assertCashTransferShape(value: CashTransfer): void {
  if (typeof value.id !== "number") throw new Error("transfer.id");
  if (typeof value.fromAccountId !== "number") {
    throw new Error("transfer.fromAccountId");
  }
  if (typeof value.toAccountId !== "number") {
    throw new Error("transfer.toAccountId");
  }
  if (typeof value.fromCurrency !== "string") {
    throw new Error("transfer.fromCurrency");
  }
  if (typeof value.toCurrency !== "string") {
    throw new Error("transfer.toCurrency");
  }
  if (typeof value.amountFrom !== "number") {
    throw new Error("transfer.amountFrom");
  }
  if (typeof value.amountTo !== "number") {
    throw new Error("transfer.amountTo");
  }
  if (value.fxRate !== null && typeof value.fxRate !== "number") {
    throw new Error("transfer.fxRate");
  }
  if (typeof value.occurredAt !== "string") {
    throw new Error("transfer.occurredAt");
  }
  if (value.description !== null && typeof value.description !== "string") {
    throw new Error("transfer.description");
  }
  if (value.categoryId !== null && typeof value.categoryId !== "number") {
    throw new Error("transfer.categoryId");
  }
  if (typeof value.createdAt !== "string") {
    throw new Error("transfer.createdAt");
  }
}

function assertPeriodSummaryShape(value: PeriodSummary): void {
  if (typeof value.month !== "string") throw new Error("period.month");
  if (value.period !== "month" && value.period !== "quarter" && value.period !== "year") {
    throw new Error("period.period");
  }
  if (typeof value.label !== "string") throw new Error("period.label");
  if (typeof value.currency !== "string") throw new Error("period.currency");
  if (typeof value.income !== "number") throw new Error("period.income");
  if (typeof value.expense !== "number") throw new Error("period.expense");
  if (typeof value.net !== "number") throw new Error("period.net");
  if (typeof value.transfers !== "number") throw new Error("period.transfers");
}

function assertInstrumentShape(value: Instrument): void {
  if (typeof value.id !== "number") throw new Error("instrument.id");
  if (typeof value.symbol !== "string") throw new Error("instrument.symbol");
  if (typeof value.name !== "string") throw new Error("instrument.name");
  if (typeof value.exchange !== "string") throw new Error("instrument.exchange");
  if (typeof value.currency !== "string") throw new Error("instrument.currency");
  if (
    value.assetClass !== "STOCK" &&
    value.assetClass !== "ETF" &&
    value.assetClass !== "INDEX"
  ) {
    throw new Error("instrument.assetClass");
  }
  if (typeof value.provider !== "string") throw new Error("instrument.provider");
  if (typeof value.providerSymbol !== "string") {
    throw new Error("instrument.providerSymbol");
  }
  if (typeof value.allowlisted !== "boolean") {
    throw new Error("instrument.allowlisted");
  }
}

function assertInstrumentHistoryShape(value: InstrumentHistory): void {
  assertInstrumentShape(value.instrument);
  if (typeof value.currency !== "string") {
    throw new Error("history.currency");
  }
  if (!Array.isArray(value.series)) throw new Error("history.series");
  const point = value.series[0];
  if (point) {
    if (typeof point.asOf !== "string") throw new Error("history.series.asOf");
    if (typeof point.close !== "number") throw new Error("history.series.close");
  }
  if (typeof value.backfilled !== "boolean") {
    throw new Error("history.backfilled");
  }
  if (typeof value.from !== "string" || typeof value.to !== "string") {
    throw new Error("history.from/to");
  }
}

function assertWatchlistItemShape(value: WatchlistItem): void {
  if (typeof value.instrumentId !== "number") {
    throw new Error("watchlist.instrumentId");
  }
  assertInstrumentShape(value.instrument);
  if (value.lastClose !== null && typeof value.lastClose !== "number") {
    throw new Error("watchlist.lastClose");
  }
  if (value.asOf !== null && typeof value.asOf !== "string") {
    throw new Error("watchlist.asOf");
  }
}

function assertAppConfigShape(value: AppConfig): void {
  if (typeof value.marketLiveApi !== "boolean") {
    throw new Error("appConfig.marketLiveApi");
  }
}

function assertAccountEquityShape(value: Account): void {
  if (typeof value.id !== "number") throw new Error("account.id");
  if (typeof value.name !== "string") throw new Error("account.name");
  if (typeof value.currency !== "string") throw new Error("account.currency");
  if (typeof value.accountType !== "string") {
    throw new Error("account.accountType");
  }
  if (typeof value.cashBalance !== "number") throw new Error("account.cashBalance");
  if (typeof value.holdingsValue !== "number") {
    throw new Error("account.holdingsValue");
  }
  if (typeof value.totalEquity !== "number") {
    throw new Error("account.totalEquity");
  }
}

function assertAccountHoldingsShape(value: AccountHoldingsResponse): void {
  if (typeof value.accountId !== "number") throw new Error("holdings.accountId");
  if (typeof value.currency !== "string") throw new Error("holdings.currency");
  if (typeof value.holdingsValue !== "number") {
    throw new Error("holdings.holdingsValue");
  }
  if (!Array.isArray(value.holdings)) throw new Error("holdings.holdings");
  const row = value.holdings[0];
  if (row) {
    if (typeof row.instrumentId !== "number") {
      throw new Error("holdings.instrumentId");
    }
    if (typeof row.quantity !== "number") throw new Error("holdings.quantity");
    if (typeof row.currency !== "string") throw new Error("holdings.rowCurrency");
    if (row.marketValue !== null && typeof row.marketValue !== "number") {
      throw new Error("holdings.marketValue");
    }
  }
}

function assertAssetTradeShape(value: AssetTrade): void {
  if (typeof value.id !== "number") throw new Error("trade.id");
  if (typeof value.accountId !== "number") throw new Error("trade.accountId");
  if (typeof value.instrumentId !== "number") {
    throw new Error("trade.instrumentId");
  }
  if (value.side !== "BUY" && value.side !== "SELL") {
    throw new Error("trade.side");
  }
  if (typeof value.quantity !== "number") throw new Error("trade.quantity");
  if (typeof value.unitPrice !== "number") throw new Error("trade.unitPrice");
  if (typeof value.commission !== "number") throw new Error("trade.commission");
  if (typeof value.currency !== "string") throw new Error("trade.currency");
  if (typeof value.occurredAt !== "string") throw new Error("trade.occurredAt");
  if (value.settlementDate !== null && typeof value.settlementDate !== "string") {
    throw new Error("trade.settlementDate");
  }
  if (value.notes !== null && typeof value.notes !== "string") {
    throw new Error("trade.notes");
  }
  if (typeof value.createdAt !== "string") throw new Error("trade.createdAt");
  if (value.instrumentSymbol !== null && typeof value.instrumentSymbol !== "string") {
    throw new Error("trade.instrumentSymbol");
  }
  if (value.instrumentName !== null && typeof value.instrumentName !== "string") {
    throw new Error("trade.instrumentName");
  }
}

function assertNetWorthShape(value: NetWorth): void {
  if (typeof value.currency !== "string") throw new Error("netWorth.currency");
  if (typeof value.asOf !== "string") throw new Error("netWorth.asOf");
  if (typeof value.netWorth !== "number") throw new Error("netWorth.netWorth");
  if (typeof value.liabilities !== "number") {
    throw new Error("netWorth.liabilities");
  }
  if (!Array.isArray(value.ratesUsed)) throw new Error("netWorth.ratesUsed");
  const bucket = value.byBucket;
  for (const key of [
    "cash",
    "stock",
    "crypto",
    "metal",
    "real_estate",
    "other",
  ] as const) {
    if (typeof bucket[key] !== "number") {
      throw new Error(`netWorth.byBucket.${key}`);
    }
  }
}

function assertBalanceHistoryShape(value: AccountBalanceHistory): void {
  if (typeof value.accountId !== "number") {
    throw new Error("balanceHistory.accountId");
  }
  if (typeof value.currency !== "string") {
    throw new Error("balanceHistory.currency");
  }
  if (typeof value.monthCount !== "number") {
    throw new Error("balanceHistory.monthCount");
  }
  if (!Array.isArray(value.series)) throw new Error("balanceHistory.series");
  const point = value.series[0];
  if (point) {
    if (typeof point.month !== "string") {
      throw new Error("balanceHistory.month");
    }
    if (typeof point.balance !== "number") {
      throw new Error("balanceHistory.balance");
    }
    if (typeof point.cashBalance !== "number") {
      throw new Error("balanceHistory.cashBalance");
    }
    if (typeof point.holdingsValue !== "number") {
      throw new Error("balanceHistory.holdingsValue");
    }
    if (typeof point.totalEquity !== "number") {
      throw new Error("balanceHistory.totalEquity");
    }
  }
}

function assertTaxOverviewShape(value: TaxOverview): void {
  for (const key of [
    "taxYear",
    "rulesetVersion",
    "disclaimer",
    "mode",
    "stale",
    "frozenAt",
    "pit38",
    "pitZg",
    "cryptoPit",
    "rental",
    "wrappers",
    "placeholders",
    "pit38Form",
  ] as const) {
    if (!(key in value)) throw new Error(`taxOverview.${key}`);
  }
  if (value.mode !== "live" && value.mode !== "frozen") {
    throw new Error("taxOverview.mode");
  }
  if (typeof value.pit38.taxableGainPln !== "number") {
    throw new Error("taxOverview.pit38.taxableGainPln");
  }
  if (!Array.isArray(value.pit38Form.rows)) {
    throw new Error("taxOverview.pit38Form.rows");
  }
  if (typeof value.pit38Form.totalTaxDuePln !== "number") {
    throw new Error("taxOverview.pit38Form.totalTaxDuePln");
  }
  if (!Array.isArray(value.pitZg.byCountry)) {
    throw new Error("taxOverview.pitZg.byCountry");
  }
  if (typeof value.cryptoPit.sellCount !== "number") {
    throw new Error("taxOverview.cryptoPit.sellCount");
  }
  if (typeof value.rental.accountCount !== "number") {
    throw new Error("taxOverview.rental.accountCount");
  }
  if (typeof value.wrappers.contributionCount !== "number") {
    throw new Error("taxOverview.wrappers.contributionCount");
  }
  if (!Array.isArray(value.placeholders)) {
    throw new Error("taxOverview.placeholders");
  }
}

export function validateApiContractFixtures(): void {
  assertAuthUserShape(authUserFixture);
  assertAuthConfigShape(authConfigFixture);
  assertImportPreviewShape(importPreviewFixture);
  assertImportColumnsPreviewShape(importColumnsPreviewFixture);
  assertDescriptionRuleShape(categoryDescriptionRuleFixture);
  assertTransferImportPreviewShape(transferImportPreviewFixture);
  assertCategoriesImportPreviewShape(categoriesImportPreviewFixture);
  assertCashTransferShape(cashTransferFixture);
  assertPeriodSummaryShape(periodSummaryFixture);
  assertInstrumentShape(instrumentFixture);
  assertInstrumentHistoryShape(instrumentHistoryFixture);
  assertWatchlistItemShape(watchlistItemFixture);
  assertAppConfigShape(appConfigFixture);
  assertAccountEquityShape(accountEquityFixture);
  assertAccountHoldingsShape(accountHoldingsFixture);
  assertAssetTradeShape(assetTradeFixture);
  assertNetWorthShape(netWorthFixture);
  assertBalanceHistoryShape(accountBalanceHistoryFixture);
  assertTaxOverviewShape(taxOverviewFixture);
}
