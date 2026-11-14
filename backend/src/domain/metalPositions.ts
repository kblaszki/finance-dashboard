import {
  Prisma,
  type MetalPosition,
  type PrismaClient,
} from "@prisma/client";
import { badRequest } from "../lib/errors";
import { convertMajor, type GetMidFn } from "./fx";
import { INSTRUMENT_PROVIDER_TWELVE_DATA } from "./instruments";
import {
  METAL_FORMS,
  METAL_KINDS,
  METAL_YAHOO_SYMBOL,
  TROY_OUNCE_GRAMS,
  type MetalForm,
  type MetalKind,
  valueMetalPosition,
  type MetalValuationResult,
} from "./metalValuation";
import {
  decimalToNumber,
  normalizeCurrencyCode,
  parseMoneyDecimal,
  parseQuantityDecimal,
} from "./money";
import {
  pickLatestCollapsedClose,
  type ValuationCloseRow,
} from "./portfolioValuation";

type Db = PrismaClient | Prisma.TransactionClient;

export const PRECIOUS_METAL_ACCOUNT_TYPE = "PRECIOUS_METAL";

export function assertPreciousMetalAccount(account: {
  accountType: string;
}): void {
  if (account.accountType !== PRECIOUS_METAL_ACCOUNT_TYPE) {
    throw badRequest("metal positions require accountType PRECIOUS_METAL");
  }
}

function parseEnum<T extends string>(
  value: unknown,
  field: string,
  allowed: readonly T[],
): T {
  const raw = String(value ?? "").trim().toUpperCase();
  if (!(allowed as readonly string[]).includes(raw)) {
    throw badRequest(`${field} must be one of: ${allowed.join(", ")}`);
  }
  return raw as T;
}

function parseRequiredDate(value: unknown, field: string): Date {
  if (value === undefined || value === null || value === "") {
    throw badRequest(`${field} is required`);
  }
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) {
    throw badRequest(`${field} must be a valid date`);
  }
  return date;
}

function parseOptionalNotes(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  const text = String(value).trim();
  if (text.length > 500) throw badRequest("notes must be at most 500 characters");
  return text.length ? text : null;
}

function parsePurity(value: unknown): Prisma.Decimal {
  const decimal = parseQuantityDecimal(value, "purity");
  if (decimal.lte(0) || decimal.gt(1)) {
    throw badRequest("purity must be greater than 0 and at most 1");
  }
  return decimal;
}

function parseCostCurrency(value: unknown): string {
  const code = normalizeCurrencyCode(value, { defaultCode: "PLN" });
  if (!["PLN", "EUR", "USD"].includes(code)) {
    throw badRequest("costCurrency must be PLN, EUR, or USD");
  }
  return code;
}

export type MetalPositionCreateInput = {
  metal: MetalKind;
  form: MetalForm;
  quantity: Prisma.Decimal;
  unitMassGrams: Prisma.Decimal;
  purity: Prisma.Decimal;
  purchasedAt: Date;
  unitCost: Prisma.Decimal;
  costCurrency: string;
  notes: string | null;
};

export type MetalPositionPatchInput = Partial<MetalPositionCreateInput>;

export function parseMetalPositionCreate(
  body: Record<string, unknown>,
): MetalPositionCreateInput {
  return {
    metal: parseEnum(body.metal, "metal", METAL_KINDS),
    form: parseEnum(body.form, "form", METAL_FORMS),
    quantity: parseQuantityDecimal(body.quantity),
    unitMassGrams: parseQuantityDecimal(body.unitMassGrams, "unitMassGrams"),
    purity: parsePurity(body.purity),
    purchasedAt: parseRequiredDate(body.purchasedAt, "purchasedAt"),
    unitCost: parseMoneyDecimal(body.unitCost, "unitCost", { allowZero: true }),
    costCurrency: parseCostCurrency(body.costCurrency),
    notes: parseOptionalNotes(body.notes),
  };
}

export function parseMetalPositionPatch(
  body: Record<string, unknown>,
): MetalPositionPatchInput {
  const out: MetalPositionPatchInput = {};
  if (body.metal !== undefined) {
    out.metal = parseEnum(body.metal, "metal", METAL_KINDS);
  }
  if (body.form !== undefined) {
    out.form = parseEnum(body.form, "form", METAL_FORMS);
  }
  if (body.quantity !== undefined) {
    out.quantity = parseQuantityDecimal(body.quantity);
  }
  if (body.unitMassGrams !== undefined) {
    out.unitMassGrams = parseQuantityDecimal(
      body.unitMassGrams,
      "unitMassGrams",
    );
  }
  if (body.purity !== undefined) {
    out.purity = parsePurity(body.purity);
  }
  if (body.purchasedAt !== undefined) {
    out.purchasedAt = parseRequiredDate(body.purchasedAt, "purchasedAt");
  }
  if (body.unitCost !== undefined) {
    out.unitCost = parseMoneyDecimal(body.unitCost, "unitCost", {
      allowZero: true,
    });
  }
  if (body.costCurrency !== undefined) {
    out.costCurrency = parseCostCurrency(body.costCurrency);
  }
  if (body.notes !== undefined) {
    out.notes = parseOptionalNotes(body.notes);
  }
  if (Object.keys(out).length === 0) {
    throw badRequest("at least one field is required");
  }
  return out;
}

export type MetalSpotPrice = {
  symbol: string;
  closeUsd: number;
  asOfYmd: string;
};

function pricesFromInstrumentCloses(
  instruments: Array<{ id: number; providerSymbol: string }>,
  valuations: ValuationCloseRow[],
  asOfExclusive?: Date,
): Map<MetalKind, MetalSpotPrice> {
  const idToSymbol = new Map(
    instruments.map((i) => [i.id, i.providerSymbol.toUpperCase()]),
  );
  const byInstrument = new Map<number, ValuationCloseRow[]>();
  for (const row of valuations) {
    if (asOfExclusive && row.asOfDate >= asOfExclusive) continue;
    const list = byInstrument.get(row.instrumentId) ?? [];
    list.push(row);
    byInstrument.set(row.instrumentId, list);
  }
  const symbolToPrice = new Map<string, MetalSpotPrice>();
  for (const [instrumentId, list] of byInstrument) {
    const picked = pickLatestCollapsedClose(list);
    if (!picked) continue;
    const symbol = idToSymbol.get(instrumentId);
    if (!symbol) continue;
    symbolToPrice.set(symbol, {
      symbol,
      closeUsd: picked.close,
      asOfYmd: picked.asOf,
    });
  }
  const out = new Map<MetalKind, MetalSpotPrice>();
  for (const metal of METAL_KINDS) {
    const price = symbolToPrice.get(METAL_YAHOO_SYMBOL[metal]);
    if (price) out.set(metal, price);
  }
  return out;
}

/** Resolve Yahoo commodity instruments + latest closes keyed by metal. */
export async function loadMetalSpotPrices(
  db: Db,
  asOfExclusive?: Date,
): Promise<Map<MetalKind, MetalSpotPrice>> {
  const symbols = Object.values(METAL_YAHOO_SYMBOL);
  const instruments = await db.instrument.findMany({
    where: {
      provider: INSTRUMENT_PROVIDER_TWELVE_DATA,
      providerSymbol: { in: symbols },
    },
    select: { id: true, providerSymbol: true },
  });
  if (instruments.length === 0) return new Map();

  const valuations = await db.instrumentValuation.findMany({
    where: {
      instrumentId: { in: instruments.map((i) => i.id) },
      ...(asOfExclusive ? { asOfDate: { lt: asOfExclusive } } : {}),
    },
    select: {
      instrumentId: true,
      asOfDate: true,
      close: true,
      source: true,
    },
  });
  return pricesFromInstrumentCloses(instruments, valuations, asOfExclusive);
}

/** Prefetch commodity valuations for as-of replay (balance / net-worth history). */
export async function loadMetalValuationsForReplay(
  db: Db,
  windowStart: Date,
  windowEndExclusive: Date,
): Promise<{
  instruments: Array<{ id: number; providerSymbol: string }>;
  valuations: ValuationCloseRow[];
}> {
  const symbols = Object.values(METAL_YAHOO_SYMBOL);
  const instruments = await db.instrument.findMany({
    where: {
      provider: INSTRUMENT_PROVIDER_TWELVE_DATA,
      providerSymbol: { in: symbols },
    },
    select: { id: true, providerSymbol: true },
  });
  if (instruments.length === 0) {
    return { instruments: [], valuations: [] };
  }
  // Include rows before window so as-of months can still resolve a prior close.
  const valuations = await db.instrumentValuation.findMany({
    where: {
      instrumentId: { in: instruments.map((i) => i.id) },
      asOfDate: { lt: windowEndExclusive },
    },
    select: {
      instrumentId: true,
      asOfDate: true,
      close: true,
      source: true,
    },
  });
  void windowStart;
  return { instruments, valuations };
}

export async function valueMetalPositionAsync(input: {
  position: MetalPosition;
  accountCurrency: string;
  prices: Map<MetalKind, MetalSpotPrice>;
  asOf: Date;
  getMid: GetMidFn;
}): Promise<MetalValuationResult> {
  const { position, accountCurrency, prices, asOf, getMid } = input;
  const metal = String(position.metal).trim().toUpperCase() as MetalKind;
  const spot = (METAL_KINDS as readonly string[]).includes(metal)
    ? (prices.get(metal) ?? null)
    : null;

  const convertCached = new Map<string, number | null>();
  const convertOne = async (
    amount: number,
    from: string,
    to: string,
  ): Promise<number | null> => {
    if (from === to) return amount;
    const key = `${from}|${to}|${amount}`;
    if (convertCached.has(key)) return convertCached.get(key)!;
    try {
      const n = await convertMajor({ amount, from, to, asOf, getMid });
      convertCached.set(key, n);
      return n;
    } catch {
      convertCached.set(key, null);
      return null;
    }
  };

  const qty = new Prisma.Decimal(position.quantity);
  const costInCostCcy = qty
    .mul(position.unitCost)
    .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP)
    .toNumber();
  const costBasisAccountCcy = await convertOne(
    costInCostCcy,
    position.costCurrency,
    accountCurrency,
  );

  let grossUsd: number | null = null;
  let grossAccount: number | null = null;
  if (spot && spot.closeUsd > 0) {
    const fineOz = qty
      .mul(position.unitMassGrams)
      .mul(position.purity)
      .div(TROY_OUNCE_GRAMS);
    grossUsd = fineOz
      .mul(spot.closeUsd)
      .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP)
      .toNumber();
    grossAccount = await convertOne(grossUsd, "USD", accountCurrency);
  }

  return valueMetalPosition({
    quantity: position.quantity,
    unitMassGrams: position.unitMassGrams,
    purity: position.purity,
    unitCost: position.unitCost,
    costCurrency: position.costCurrency,
    accountCurrency,
    priceUsdPerOz: spot?.closeUsd ?? null,
    priceAsOfYmd: spot?.asOfYmd ?? null,
    convert: (amount, from, to) => {
      if (from === to) return amount;
      if (
        from === position.costCurrency &&
        to === accountCurrency &&
        Math.abs(amount - costInCostCcy) < 1e-6
      ) {
        return costBasisAccountCcy;
      }
      if (
        from === "USD" &&
        to === accountCurrency &&
        grossUsd != null &&
        Math.abs(amount - grossUsd) < 1e-6
      ) {
        return grossAccount;
      }
      return null;
    },
  });
}

export async function metalPositionPayload(
  position: MetalPosition,
  accountCurrency: string,
  prices: Map<MetalKind, MetalSpotPrice>,
  getMid: GetMidFn,
  asOf: Date = new Date(),
) {
  const valuation = await valueMetalPositionAsync({
    position,
    accountCurrency,
    prices,
    asOf,
    getMid,
  });
  const metal = String(position.metal).trim().toUpperCase() as MetalKind;
  return {
    id: position.id,
    accountId: position.accountId,
    metal: position.metal,
    form: position.form,
    quantity: decimalToNumber(position.quantity),
    unitMassGrams: decimalToNumber(position.unitMassGrams),
    purity: decimalToNumber(position.purity),
    purchasedAt: position.purchasedAt.toISOString(),
    unitCost: decimalToNumber(position.unitCost),
    costCurrency: position.costCurrency,
    notes: position.notes,
    createdAt: position.createdAt.toISOString(),
    updatedAt: position.updatedAt.toISOString(),
    yahooSymbol: METAL_YAHOO_SYMBOL[metal] ?? null,
    valuation,
  };
}

export type MetalPositionRow = Awaited<ReturnType<typeof metalPositionPayload>>;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** List response totals for metal positions (major units). */
export function metalPositionsListTotals(rows: MetalPositionRow[]) {
  return {
    fineMassGrams: round2(
      rows.reduce((s, r) => s + r.valuation.fineMassGrams, 0),
    ),
    grossValue: round2(
      rows.reduce((s, r) => s + (r.valuation.grossValueAccountCcy ?? 0), 0),
    ),
    costBasis: round2(
      rows.reduce((s, r) => s + (r.valuation.costBasisAccountCcy ?? 0), 0),
    ),
    unrealizedPnl: round2(
      rows.reduce((s, r) => s + (r.valuation.unrealizedPnlAccountCcy ?? 0), 0),
    ),
    priceMissing: rows.some((r) => r.valuation.priceMissing),
    fxMissing: rows.some((r) => r.valuation.fxMissing),
  };
}

export function metalPositionsListPayload(rows: MetalPositionRow[]) {
  return { positions: rows, totals: metalPositionsListTotals(rows) };
}

export async function loadMetalPositionsForAccounts(
  db: Db,
  accountIds: number[],
): Promise<MetalPosition[]> {
  if (accountIds.length === 0) return [];
  return db.metalPosition.findMany({
    where: { accountId: { in: accountIds } },
  });
}

/**
 * Gross metal MTM per account in each account's currency (major units).
 * Missing prices/FX contribute 0 (soft-fail for equity lists).
 */
export async function metalGrossFromPositions(
  positions: MetalPosition[],
  accountCurrencyById: Map<number, string>,
  prices: Map<MetalKind, MetalSpotPrice>,
  asOf: Date,
  getMid: GetMidFn,
): Promise<Map<number, number>> {
  const out = new Map<number, number>();
  if (positions.length === 0) return out;

  const byAccount = new Map<number, MetalPosition[]>();
  for (const position of positions) {
    const list = byAccount.get(position.accountId) ?? [];
    list.push(position);
    byAccount.set(position.accountId, list);
  }

  for (const [accountId, list] of byAccount) {
    const currency = accountCurrencyById.get(accountId) ?? "PLN";
    let sum = 0;
    for (const position of list) {
      const valuation = await valueMetalPositionAsync({
        position,
        accountCurrency: currency,
        prices,
        asOf,
        getMid,
      });
      if (valuation.grossValueAccountCcy != null) {
        sum += valuation.grossValueAccountCcy;
      }
    }
    out.set(accountId, Math.round(sum * 100) / 100);
  }
  return out;
}

export async function metalGrossByAccountIds(
  db: Db,
  accounts: Array<{ id: number; currency: string }>,
  getMid: GetMidFn,
  asOf: Date = new Date(),
): Promise<Map<number, number>> {
  const accountIds = accounts.map((a) => a.id);
  const currencyById = new Map(accounts.map((a) => [a.id, a.currency]));
  const [positions, prices] = await Promise.all([
    loadMetalPositionsForAccounts(db, accountIds),
    loadMetalSpotPrices(db),
  ]);
  return metalGrossFromPositions(
    positions,
    currencyById,
    prices,
    asOf,
    getMid,
  );
}

export async function metalGrossFromPositionsAsOf(
  positions: MetalPosition[],
  accountCurrencyById: Map<number, string>,
  instruments: Array<{ id: number; providerSymbol: string }>,
  valuations: ValuationCloseRow[],
  asOfExclusive: Date,
  getMid: GetMidFn,
): Promise<Map<number, number>> {
  const prices = pricesFromInstrumentCloses(
    instruments,
    valuations,
    asOfExclusive,
  );
  return metalGrossFromPositions(
    positions,
    accountCurrencyById,
    prices,
    asOfExclusive,
    getMid,
  );
}

export { mergeHoldingsWithBondGross as mergeHoldingsWithMetalGross } from "./bondPositions";
