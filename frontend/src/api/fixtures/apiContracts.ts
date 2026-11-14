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
import type { BondPositionsListResponse } from "../bondPositionsApi";
import type { MetalPositionsListResponse } from "../metalPositionsApi";
import type { Pit38Report, TaxOverview } from "../taxApi";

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

export const pit38ReportFixture: Pit38Report = {
  taxYear: 2025,
  rulesetVersion: "pl-tax-2025.13",
  disclaimer: "Informational helper only.",
  mode: "live",
  stale: false,
  frozenAt: null,
  totals: {
    proceedsPln: 1000,
    costBasisPln: 800,
    sellCommissionPln: 5,
    realizedPnlPln: 195,
    taxableGainPln: 195,
    carryforwardAppliedPln: 0,
    taxDuePln: 37.05,
  },
  sells: [
    {
      tradeId: 9,
      accountId: 1,
      accountName: "Broker",
      accountType: "BROKERAGE",
      instrumentId: 2,
      symbol: "AAA",
      name: "Aaa",
      occurredAt: "2025-06-01T12:00:00.000Z",
      settlementDate: null,
      warsawTradeDate: "2025-06-01",
      quantity: 10,
      unitPrice: 120,
      commission: 3,
      currency: "PLN",
      proceeds: 1200,
      costBasis: 1000,
      sellCommission: 3,
      realizedPnl: 195,
      proceedsPln: 1200,
      costBasisPln: 1000,
      sellCommissionPln: 3,
      realizedPnlPln: 195,
      lotCloseCount: 1,
      fxAsOfYmd: null,
      fxMid: null,
    },
  ],
  exclusions: [],
  ratesUsed: [],
  carryforwardApplications: [],
  derivativesNotice: { show: false, instruments: [] },
};

export const bondPositionsListFixture: BondPositionsListResponse = {
  positions: [
    {
      id: 1,
      accountId: 4,
      seriesCode: "COI0328",
      issuer: "SKARB_PANSTWA",
      quantity: 10,
      unitNominal: 100,
      unitPurchasePrice: 100,
      purchasedAt: "2025-01-01T00:00:00.000Z",
      rateKind: "FIXED",
      currentAnnualRatePct: 6.5,
      couponFrequency: "ANNUAL",
      periodStart: "2025-01-01T00:00:00.000Z",
      maturityDate: "2030-01-01T00:00:00.000Z",
      earlyExitFeePerUnit: 1,
      notes: null,
      createdAt: "2025-01-01T00:00:00.000Z",
      updatedAt: "2025-01-01T00:00:00.000Z",
      valuation: {
        nominalValue: 1000,
        accruedInterest: 65,
        grossValue: 1065,
        earlyExitFee: 10,
        costBasis: 1000,
        capitalGainsTaxEstimate: 10.45,
        liquidationNet: 1044.55,
      },
    },
  ],
  totals: {
    nominalValue: 1000,
    grossValue: 1065,
    liquidationNet: 1044.55,
  },
};

export const metalPositionsListFixture: MetalPositionsListResponse = {
  positions: [
    {
      id: 1,
      accountId: 5,
      metal: "GOLD",
      form: "BULLION_BAR",
      quantity: 1,
      unitMassGrams: 31.1034768,
      purity: 0.9999,
      purchasedAt: "2025-06-01T00:00:00.000Z",
      unitCost: 8000,
      costCurrency: "PLN",
      notes: null,
      createdAt: "2025-06-01T00:00:00.000Z",
      updatedAt: "2025-06-01T00:00:00.000Z",
      yahooSymbol: "GC=F",
      valuation: {
        fineMassGrams: 31.1003665,
        fineMassTroyOz: 0.9999,
        priceUsdPerOz: 2000,
        priceAsOf: "2026-01-15",
        priceMissing: false,
        grossValueUsd: 1999.8,
        grossValueAccountCcy: 7999.2,
        costBasisAccountCcy: 8000,
        unrealizedPnlAccountCcy: -0.8,
        fxMissing: false,
      },
    },
  ],
  totals: {
    fineMassGrams: 31.1,
    grossValue: 7999.2,
    costBasis: 8000,
    unrealizedPnl: -0.8,
    priceMissing: false,
    fxMissing: false,
  },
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
        part: "C",
        poz: 22,
        label: "Przychód bez PIT-8C / zagranica (wiersz 2)",
        amountPln: 100,
      },
      {
        part: "C",
        poz: 23,
        label: "Koszty bez PIT-8C / zagranica (wiersz 2)",
        amountPln: 0,
      },
      {
        part: "D",
        poz: 35,
        label: "Podatek należny (papiery)",
        amountPln: 19,
      },
      {
        part: "E",
        poz: 45,
        label: "Podatek należny (krypto)",
        amountPln: 5.7,
      },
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

const PIT38_FORM_PARTS = new Set(["C", "D", "E", "summary"]);

function assertPit38FormShape(
  form: TaxOverview["pit38Form"],
  prefix = "taxOverview.pit38Form",
): void {
  for (const key of [
    "taxYear",
    "layoutYear",
    "layoutWarning",
    "rows",
    "totalTaxDuePln",
    "notes",
  ] as const) {
    if (!(key in form)) throw new Error(`${prefix}.${key}`);
  }
  if (typeof form.taxYear !== "number") throw new Error(`${prefix}.taxYear`);
  if (typeof form.layoutYear !== "number") {
    throw new Error(`${prefix}.layoutYear`);
  }
  if (form.layoutWarning != null && typeof form.layoutWarning !== "string") {
    throw new Error(`${prefix}.layoutWarning`);
  }
  if (typeof form.totalTaxDuePln !== "number") {
    throw new Error(`${prefix}.totalTaxDuePln`);
  }
  if (!Array.isArray(form.notes)) throw new Error(`${prefix}.notes`);
  if (!Array.isArray(form.rows) || form.rows.length === 0) {
    throw new Error(`${prefix}.rows`);
  }
  for (const [i, row] of form.rows.entries()) {
    if (!PIT38_FORM_PARTS.has(row.part)) {
      throw new Error(`${prefix}.rows[${i}].part`);
    }
    if (row.poz != null && typeof row.poz !== "number") {
      throw new Error(`${prefix}.rows[${i}].poz`);
    }
    if (typeof row.label !== "string" || row.label.length === 0) {
      throw new Error(`${prefix}.rows[${i}].label`);
    }
    if (typeof row.amountPln !== "number") {
      throw new Error(`${prefix}.rows[${i}].amountPln`);
    }
    if (row.note != null && typeof row.note !== "string") {
      throw new Error(`${prefix}.rows[${i}].note`);
    }
  }
  const hasSummary = form.rows.some((r) => r.part === "summary");
  if (!hasSummary) throw new Error(`${prefix}.rows missing summary`);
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
    "derivativesNotice",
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
  assertPit38FormShape(value.pit38Form);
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
  if (typeof value.derivativesNotice?.show !== "boolean") {
    throw new Error("taxOverview.derivativesNotice.show");
  }
  if (!Array.isArray(value.derivativesNotice.instruments)) {
    throw new Error("taxOverview.derivativesNotice.instruments");
  }
  if ("belka" in value) {
    throw new Error("taxOverview must not include belka");
  }
}

function assertPit38ReportShape(value: Pit38Report): void {
  for (const key of [
    "taxYear",
    "rulesetVersion",
    "disclaimer",
    "mode",
    "stale",
    "frozenAt",
    "totals",
    "sells",
    "exclusions",
    "ratesUsed",
    "carryforwardApplications",
  ] as const) {
    if (!(key in value)) throw new Error(`pit38Report.${key}`);
  }
  if (value.mode !== "live" && value.mode !== "frozen") {
    throw new Error("pit38Report.mode");
  }
  for (const totalKey of [
    "proceedsPln",
    "costBasisPln",
    "sellCommissionPln",
    "realizedPnlPln",
    "taxableGainPln",
    "carryforwardAppliedPln",
    "taxDuePln",
  ] as const) {
    if (typeof value.totals[totalKey] !== "number") {
      throw new Error(`pit38Report.totals.${totalKey}`);
    }
  }
  if (!Array.isArray(value.sells)) throw new Error("pit38Report.sells");
  for (const [i, sell] of value.sells.entries()) {
    if (typeof sell.tradeId !== "number") {
      throw new Error(`pit38Report.sells[${i}].tradeId`);
    }
    if (typeof sell.realizedPnlPln !== "number") {
      throw new Error(`pit38Report.sells[${i}].realizedPnlPln`);
    }
  }
  if ("belka" in value) throw new Error("pit38Report must not include belka");
}

function assertBondPositionsListShape(value: BondPositionsListResponse): void {
  if (!Array.isArray(value.positions)) {
    throw new Error("bondPositions.positions");
  }
  if (typeof value.totals.grossValue !== "number") {
    throw new Error("bondPositions.totals.grossValue");
  }
  for (const [i, pos] of value.positions.entries()) {
    if (typeof pos.seriesCode !== "string") {
      throw new Error(`bondPositions.positions[${i}].seriesCode`);
    }
    if (typeof pos.valuation.capitalGainsTaxEstimate !== "number") {
      throw new Error(
        `bondPositions.positions[${i}].valuation.capitalGainsTaxEstimate`,
      );
    }
    if ("belkaEstimate" in pos.valuation) {
      throw new Error(
        `bondPositions.positions[${i}].valuation must not include belkaEstimate`,
      );
    }
  }
}

function assertMetalPositionsListShape(value: MetalPositionsListResponse): void {
  if (!Array.isArray(value.positions)) {
    throw new Error("metalPositions.positions");
  }
  if (typeof value.totals.grossValue !== "number") {
    throw new Error("metalPositions.totals.grossValue");
  }
  if (typeof value.totals.priceMissing !== "boolean") {
    throw new Error("metalPositions.totals.priceMissing");
  }
  if (typeof value.totals.fxMissing !== "boolean") {
    throw new Error("metalPositions.totals.fxMissing");
  }
  for (const [i, pos] of value.positions.entries()) {
    if (typeof pos.metal !== "string") {
      throw new Error(`metalPositions.positions[${i}].metal`);
    }
    if (typeof pos.valuation.fineMassGrams !== "number") {
      throw new Error(`metalPositions.positions[${i}].valuation.fineMassGrams`);
    }
    if (typeof pos.valuation.priceMissing !== "boolean") {
      throw new Error(`metalPositions.positions[${i}].valuation.priceMissing`);
    }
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
  assertPit38ReportShape(pit38ReportFixture);
  assertBondPositionsListShape(bondPositionsListFixture);
  assertMetalPositionsListShape(metalPositionsListFixture);
}
