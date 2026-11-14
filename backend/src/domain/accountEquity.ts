import type { BondPosition, MetalPosition, PrismaClient } from "@prisma/client";
import type { Prisma } from "@prisma/client";
import {
  bondGrossByAccountIds,
  bondGrossFromPositions,
  mergeHoldingsWithBondGross,
} from "./bondPositions";
import type { GetMidFn } from "./fx";
import {
  metalGrossByAccountIds,
  metalGrossFromPositionsAsOf,
} from "./metalPositions";
import {
  holdingsValueByAccountIds,
  holdingsValuesAsOf,
  type TradeQtyRow,
  type ValuationCloseRow,
} from "./portfolioValuation";

type Db = PrismaClient | Prisma.TransactionClient;

/**
 * Live equity holdings contribution per account: equity MTM + bond gross + metal gross.
 */
export async function equityHoldingsByAccounts(
  db: Db,
  accounts: Array<{ id: number; currency: string }>,
  getMid: GetMidFn,
  asOf: Date = new Date(),
): Promise<Map<number, number>> {
  const accountIds = accounts.map((a) => a.id);
  return mergeHoldingsWithBondGross(
    mergeHoldingsWithBondGross(
      await holdingsValueByAccountIds(db, accountIds),
      await bondGrossByAccountIds(db, accountIds, asOf),
    ),
    await metalGrossByAccountIds(db, accounts, getMid, asOf),
  );
}

/**
 * Historical equity holdings as of an exclusive bound (month-end replay).
 */
export async function equityHoldingsAsOfExclusive(input: {
  accountIds: number[];
  currencyById: Map<number, string>;
  assetTrades: TradeQtyRow[];
  valuations: ValuationCloseRow[];
  bondPositions: BondPosition[];
  metalPositions: MetalPosition[];
  metalInstruments: Array<{ id: number; providerSymbol: string }>;
  metalValuations: ValuationCloseRow[];
  asOfExclusive: Date;
  getMid: GetMidFn;
}): Promise<Map<number, number>> {
  const withBonds = mergeHoldingsWithBondGross(
    holdingsValuesAsOf(
      input.accountIds,
      input.assetTrades,
      input.valuations,
      input.asOfExclusive,
    ),
    bondGrossFromPositions(input.bondPositions, input.asOfExclusive),
  );
  return mergeHoldingsWithBondGross(
    withBonds,
    await metalGrossFromPositionsAsOf(
      input.metalPositions,
      input.currencyById,
      input.metalInstruments,
      input.metalValuations,
      input.asOfExclusive,
      input.getMid,
    ),
  );
}
