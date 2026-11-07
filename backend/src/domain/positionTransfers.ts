import { Prisma, type PositionTransfer, type PrismaClient } from "@prisma/client";
import { badRequest } from "../lib/errors";
import { resolveHolding, syncHoldingQuantity } from "./holdings";
import { findOwnedAccount } from "./ownedAccount";
import { parseQuantityDecimal } from "./money";
import { allocateFifoFromOpenLots } from "./preSellSimulator";

type Db = PrismaClient;

const COST_SCALE = 8;

function roundCommission(d: Prisma.Decimal): Prisma.Decimal {
  return d.toDecimalPlaces(COST_SCALE);
}

function parseEffectiveAt(value: unknown): Date {
  if (value == null || value === "") return new Date();
  const d = new Date(String(value));
  if (Number.isNaN(d.getTime())) {
    throw badRequest("effectiveAt must be a valid ISO date");
  }
  return d;
}

function parseNotes(value: unknown): string | null {
  if (value == null || value === "") return null;
  const notes = String(value).trim();
  return notes.length > 0 ? notes : null;
}

export function parsePositionTransferBody(body: Record<string, unknown>): {
  toAccountId: number;
  instrumentId: number;
  quantity: Prisma.Decimal;
  effectiveAt: Date;
  notes: string | null;
} {
  const toAccountId = Number(body.toAccountId);
  if (!Number.isInteger(toAccountId) || toAccountId < 1) {
    throw badRequest("toAccountId must be a positive integer");
  }
  const instrumentId = Number(body.instrumentId);
  if (!Number.isInteger(instrumentId) || instrumentId < 1) {
    throw badRequest("instrumentId must be a positive integer");
  }
  return {
    toAccountId,
    instrumentId,
    quantity: parseQuantityDecimal(body.quantity),
    effectiveAt: parseEffectiveAt(body.effectiveAt),
    notes: parseNotes(body.notes),
  };
}

function assertBrokerageOnly(accountType: string, label: string): void {
  if (String(accountType).trim().toUpperCase() !== "BROKERAGE") {
    throw badRequest(`${label} must be a BROKERAGE account`);
  }
}

export async function listPositionTransfers(
  db: Db,
  userId: number,
  accountId: number,
) {
  await findOwnedAccount(db, userId, accountId);
  return db.positionTransfer.findMany({
    where: {
      userId,
      OR: [{ fromAccountId: accountId }, { toAccountId: accountId }],
    },
    orderBy: [{ effectiveAt: "desc" }, { id: "desc" }],
    include: {
      instrument: { select: { symbol: true, name: true } },
    },
  });
}

/**
 * Move open qty between owned BROKERAGE accounts (POS-XFER-NO-SELL / POS-XFER-FIFO-COST).
 * No AssetTrade, no cash legs; destination lots inherit FIFO unitCost / openedAt / commission share.
 */
export async function createPositionTransfer(input: {
  db: Db;
  userId: number;
  fromAccountId: number;
  toAccountId: number;
  instrumentId: number;
  quantity: Prisma.Decimal;
  effectiveAt: Date;
  notes: string | null;
}): Promise<PositionTransfer> {
  if (input.fromAccountId === input.toAccountId) {
    throw badRequest("from and to accounts must differ");
  }

  const fromAccount = await findOwnedAccount(
    input.db,
    input.userId,
    input.fromAccountId,
  );
  const toAccount = await findOwnedAccount(
    input.db,
    input.userId,
    input.toAccountId,
  );
  assertBrokerageOnly(fromAccount.accountType, "from account");
  assertBrokerageOnly(toAccount.accountType, "to account");
  if (fromAccount.currency !== toAccount.currency) {
    throw badRequest("accounts must share the same currency");
  }

  const instrument = await input.db.instrument.findUnique({
    where: { id: input.instrumentId },
  });
  if (!instrument) throw badRequest("instrument not found");

  return input.db.$transaction(async (tx) => {
    const sourceHolding = await tx.holding.findUnique({
      where: {
        accountId_instrumentId: {
          accountId: input.fromAccountId,
          instrumentId: input.instrumentId,
        },
      },
    });
    if (!sourceHolding) {
      throw badRequest("no holding for this instrument on the source account");
    }

    const openLots = await tx.lot.findMany({
      where: { holdingId: sourceHolding.id, quantityOpen: { gt: 0 } },
      orderBy: [{ openedAt: "asc" }, { id: "asc" }],
    });
    if (openLots.length === 0) {
      throw badRequest("no open lots to transfer");
    }

    const allocations = allocateFifoFromOpenLots(openLots, input.quantity);

    for (const alloc of allocations) {
      const lot = openLots.find((l) => l.id === alloc.lotId);
      if (!lot) throw badRequest("lot allocation mismatch");
      const open = new Prisma.Decimal(lot.quantityOpen);
      const nextOpen = open.sub(alloc.quantity);
      await tx.lot.update({
        where: { id: lot.id },
        data: {
          quantityOpen: nextOpen,
          commissionOpen: new Prisma.Decimal(lot.commissionOpen).sub(
            alloc.commissionOpenShare,
          ),
        },
      });
    }

    await syncHoldingQuantity(tx, sourceHolding.id);

    const destHolding = await resolveHolding(
      tx,
      input.toAccountId,
      input.instrumentId,
    );

    for (const alloc of allocations) {
      const lot = openLots.find((l) => l.id === alloc.lotId);
      if (!lot) throw badRequest("lot allocation mismatch");
      await tx.lot.create({
        data: {
          holdingId: destHolding.id,
          openTradeId: null,
          openedAt: lot.openedAt,
          quantityOpen: alloc.quantity,
          quantityClosed: 0,
          unitCost: alloc.unitCost,
          commissionOpen: roundCommission(alloc.commissionOpenShare),
        },
      });
    }

    await syncHoldingQuantity(tx, destHolding.id);

    return tx.positionTransfer.create({
      data: {
        userId: input.userId,
        fromAccountId: input.fromAccountId,
        toAccountId: input.toAccountId,
        instrumentId: input.instrumentId,
        quantity: input.quantity,
        effectiveAt: input.effectiveAt,
        notes: input.notes,
      },
    });
  });
}

export function positionTransferPayload(row: {
  id: number;
  userId: number;
  fromAccountId: number;
  toAccountId: number;
  instrumentId: number;
  quantity: Prisma.Decimal | number | string;
  effectiveAt: Date;
  notes: string | null;
  createdAt: Date;
  instrument?: { symbol: string; name: string } | null;
}) {
  return {
    id: row.id,
    userId: row.userId,
    fromAccountId: row.fromAccountId,
    toAccountId: row.toAccountId,
    instrumentId: row.instrumentId,
    quantity: Number(row.quantity),
    effectiveAt: row.effectiveAt.toISOString(),
    notes: row.notes,
    createdAt: row.createdAt.toISOString(),
    instrumentSymbol: row.instrument?.symbol ?? null,
    instrumentName: row.instrument?.name ?? null,
  };
}
