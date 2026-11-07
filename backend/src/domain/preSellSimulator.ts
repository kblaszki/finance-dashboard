import { Prisma, type PrismaClient } from "@prisma/client";
import { badRequest } from "../lib/errors";
import { type GetMidFn } from "./fx";
import { findOwnedAccount } from "./ownedAccount";
import { fxWarsawYmd } from "./pit38";
import { realizedPnl, type CloseAllocation } from "./lots";
import { parseMoneyDecimal, parseQuantityDecimal } from "./money";
import { amountToPlnAtFxYmd, costSlicesToPln } from "./taxFx";
import { resolveTaxRuleset } from "./taxRuleset";

type Db = PrismaClient;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export type SimLotSlice = CloseAllocation & { openedAt: Date };

/** In-memory FIFO allocation against open lots (no DB writes). */
export function allocateFifoFromOpenLots(
  lots: Array<{
    id: number;
    openedAt: Date;
    quantityOpen: Prisma.Decimal | number | string;
    unitCost: Prisma.Decimal | number | string;
    commissionOpen: Prisma.Decimal | number | string;
  }>,
  quantity: Prisma.Decimal,
): SimLotSlice[] {
  let remaining = quantity;
  const allocations: SimLotSlice[] = [];
  for (const lot of lots) {
    if (remaining.lte(0)) break;
    const open = new Prisma.Decimal(lot.quantityOpen);
    if (open.lte(0)) continue;
    const take = remaining.lte(open) ? remaining : open;
    const commissionShare = open.gt(0)
      ? new Prisma.Decimal(lot.commissionOpen).mul(take).div(open)
      : new Prisma.Decimal(0);
    allocations.push({
      lotId: lot.id,
      quantity: take,
      unitCost: new Prisma.Decimal(lot.unitCost),
      commissionOpenShare: commissionShare,
      openedAt: lot.openedAt,
    });
    remaining = remaining.sub(take);
  }
  if (remaining.gt(0)) {
    throw badRequest("insufficient open quantity for simulated SELL");
  }
  return allocations;
}

export type PreSellInput = {
  accountId: number;
  instrumentId: number;
  quantity: Prisma.Decimal;
  unitPrice: Prisma.Decimal;
  commission: Prisma.Decimal;
  occurredAt: Date;
  settlementDate: Date | null;
};

export function parsePreSellBody(body: Record<string, unknown>): PreSellInput {
  const accountId = Number(body.accountId);
  const instrumentId = Number(body.instrumentId);
  if (!Number.isInteger(accountId) || accountId < 1) {
    throw badRequest("accountId must be a valid id");
  }
  if (!Number.isInteger(instrumentId) || instrumentId < 1) {
    throw badRequest("instrumentId must be a valid id");
  }
  const occurredAt =
    body.occurredAt === undefined ||
    body.occurredAt === null ||
    body.occurredAt === ""
      ? new Date()
      : new Date(String(body.occurredAt));
  if (Number.isNaN(occurredAt.getTime())) {
    throw badRequest("occurredAt must be a valid date");
  }
  let settlementDate: Date | null = null;
  if (
    body.settlementDate !== undefined &&
    body.settlementDate !== null &&
    body.settlementDate !== ""
  ) {
    settlementDate = new Date(String(body.settlementDate));
    if (Number.isNaN(settlementDate.getTime())) {
      throw badRequest("settlementDate must be a valid date");
    }
  }
  const commission =
    body.commission === undefined ||
    body.commission === null ||
    body.commission === ""
      ? new Prisma.Decimal(0)
      : parseMoneyDecimal(body.commission, "commission", {
          allowZero: true,
        });
  return {
    accountId,
    instrumentId,
    quantity: parseQuantityDecimal(body.quantity),
    unitPrice: parseMoneyDecimal(body.unitPrice, "unitPrice"),
    commission,
    occurredAt,
    settlementDate,
  };
}

export async function simulatePreSell(input: {
  db: Db;
  userId: number;
  body: PreSellInput;
  getMid: GetMidFn;
}) {
  const account = await findOwnedAccount(
    input.db,
    input.userId,
    input.body.accountId,
  );
  if (account.accountType !== "BROKERAGE") {
    throw badRequest("pre-sell simulator requires BROKERAGE account");
  }

  const holding = await input.db.holding.findUnique({
    where: {
      accountId_instrumentId: {
        accountId: input.body.accountId,
        instrumentId: input.body.instrumentId,
      },
    },
  });
  if (!holding) throw badRequest("no open holding for instrument");

  const lots = await input.db.lot.findMany({
    where: { holdingId: holding.id, quantityOpen: { gt: 0 } },
    orderBy: [{ openedAt: "asc" }, { id: "asc" }],
  });
  const allocations = allocateFifoFromOpenLots(lots, input.body.quantity);
  const proceeds = input.body.quantity.mul(input.body.unitPrice);
  const cost = allocations.reduce(
    (sum, a) => sum.add(a.quantity.mul(a.unitCost)).add(a.commissionOpenShare),
    new Prisma.Decimal(0),
  );
  const pnl = realizedPnl(
    allocations,
    input.body.unitPrice,
    input.body.commission,
  );

  const fxYmd = fxWarsawYmd(
    input.body.occurredAt,
    input.body.settlementDate,
  );
  const currency = account.currency;
  const proceedsConv = await amountToPlnAtFxYmd({
    amount: proceeds.toNumber(),
    currency,
    fxWarsawYmd: fxYmd,
    getMid: input.getMid,
  });
  const costBasisPln = await costSlicesToPln({
    currency,
    slices: allocations.map((a) => ({
      amountMajor: a.quantity.mul(a.unitCost).add(a.commissionOpenShare).toNumber(),
      openedAt: a.openedAt,
    })),
    getMid: input.getMid,
  });
  const feeConv = await amountToPlnAtFxYmd({
    amount: input.body.commission.toNumber(),
    currency,
    fxWarsawYmd: fxYmd,
    getMid: input.getMid,
  });
  const realizedPnlPln = round2(
    proceedsConv.pln - costBasisPln - feeConv.pln,
  );
  const ruleset = resolveTaxRuleset(
    Number(fxWarsawYmd(input.body.occurredAt, null).slice(0, 4)),
  );
  const incrementalTaxPln = round2(
    Math.max(0, realizedPnlPln) * ruleset.pit38Rate,
  );

  return {
    currency,
    quantity: Number(input.body.quantity),
    proceeds: round2(proceeds.toNumber()),
    costBasis: round2(cost.toNumber()),
    sellCommission: round2(input.body.commission.toNumber()),
    realizedPnl: round2(pnl.toNumber()),
    proceedsPln: round2(proceedsConv.pln),
    costBasisPln: round2(costBasisPln),
    sellCommissionPln: round2(feeConv.pln),
    realizedPnlPln,
    incrementalTaxPln,
    fxAsOfYmd: proceedsConv.fxAsOfYmd,
    lotCloseCount: allocations.length,
    rulesetVersion: ruleset.rulesetVersion,
    note: "Marginal 19% on this sell's PLN gain only — not a full-year PIT-38 recompute.",
  };
}
