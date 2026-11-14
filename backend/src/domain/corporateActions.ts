import { Prisma, type CorporateAction, type PrismaClient } from "@prisma/client";
import { badRequest } from "../lib/errors";
import { assertAssetTradeAccountType, syncHoldingQuantity } from "./holdings";
import { findOwnedAccount } from "./ownedAccount";

type Db = PrismaClient;

export const CORPORATE_ACTION_KINDS = [
  "SPLIT",
  "MERGER_AUDIT",
  "SPINOFF_AUDIT",
] as const;

export type CorporateActionKind = (typeof CORPORATE_ACTION_KINDS)[number];

const QTY_SCALE = 8;
const COST_SCALE = 2;

function roundQty(d: Prisma.Decimal): Prisma.Decimal {
  return d.toDecimalPlaces(QTY_SCALE);
}

function roundCost(d: Prisma.Decimal): Prisma.Decimal {
  return d.toDecimalPlaces(COST_SCALE);
}

export function parseCorporateActionKind(value: unknown): CorporateActionKind {
  const kind = String(value ?? "").trim().toUpperCase();
  if (!(CORPORATE_ACTION_KINDS as readonly string[]).includes(kind)) {
    throw badRequest(
      `kind must be one of: ${CORPORATE_ACTION_KINDS.join(", ")}`,
    );
  }
  return kind as CorporateActionKind;
}

export function parseSplitRatio(
  numRaw: unknown,
  denRaw: unknown,
): { ratioNum: number; ratioDen: number } {
  const ratioNum = Number(numRaw);
  const ratioDen = Number(denRaw);
  if (!Number.isInteger(ratioNum) || ratioNum < 1) {
    throw badRequest("ratioNum must be a positive integer");
  }
  if (!Number.isInteger(ratioDen) || ratioDen < 1) {
    throw badRequest("ratioDen must be a positive integer");
  }
  return { ratioNum, ratioDen };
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

export function parseCorporateActionBody(body: Record<string, unknown>): {
  kind: CorporateActionKind;
  instrumentId: number;
  effectiveAt: Date;
  notes: string | null;
  ratioNum: number | null;
  ratioDen: number | null;
} {
  const kind = parseCorporateActionKind(body.kind);
  const instrumentId = Number(body.instrumentId);
  if (!Number.isInteger(instrumentId) || instrumentId < 1) {
    throw badRequest("instrumentId must be a positive integer");
  }
  const effectiveAt = parseEffectiveAt(body.effectiveAt);
  const notes = parseNotes(body.notes);

  if (kind === "SPLIT") {
    const { ratioNum, ratioDen } = parseSplitRatio(
      body.ratioNum,
      body.ratioDen,
    );
    return { kind, instrumentId, effectiveAt, notes, ratioNum, ratioDen };
  }
  return {
    kind,
    instrumentId,
    effectiveAt,
    notes,
    ratioNum: null,
    ratioDen: null,
  };
}

/**
 * Scale open lot qty/unitCost for a split (SPLIT-LOT-SCALE).
 * Preserves Σ(qty×unitCost) aside from decimal rounding; no cash / SELL.
 */
export function scaleOpenLotForSplit(
  quantityOpen: Prisma.Decimal,
  unitCost: Prisma.Decimal,
  ratioNum: number,
  ratioDen: number,
): { quantityOpen: Prisma.Decimal; unitCost: Prisma.Decimal } {
  const num = new Prisma.Decimal(ratioNum);
  const den = new Prisma.Decimal(ratioDen);
  const newOpen = roundQty(quantityOpen.mul(num).div(den));
  const newUnit = roundCost(unitCost.mul(den).div(num));
  if (newOpen.lte(0)) {
    throw badRequest("split would reduce open quantity to zero or below");
  }
  if (newUnit.lte(0)) {
    throw badRequest("split would reduce unit cost to zero or below");
  }
  return { quantityOpen: newOpen, unitCost: newUnit };
}

export async function listCorporateActions(
  db: Db,
  userId: number,
  accountId: number,
) {
  await findOwnedAccount(db, userId, accountId);
  return db.corporateAction.findMany({
    where: { accountId, userId },
    orderBy: [{ effectiveAt: "desc" }, { id: "desc" }],
    include: {
      instrument: { select: { symbol: true, name: true } },
    },
  });
}

export async function createCorporateAction(input: {
  db: Db;
  userId: number;
  accountId: number;
  kind: CorporateActionKind;
  instrumentId: number;
  effectiveAt: Date;
  notes: string | null;
  ratioNum: number | null;
  ratioDen: number | null;
}): Promise<CorporateAction> {
  const account = await findOwnedAccount(
    input.db,
    input.userId,
    input.accountId,
  );
  assertAssetTradeAccountType(account.accountType);

  const instrument = await input.db.instrument.findUnique({
    where: { id: input.instrumentId },
  });
  if (!instrument) throw badRequest("instrument not found");

  if (input.kind === "SPLIT") {
    if (input.ratioNum == null || input.ratioDen == null) {
      throw badRequest("SPLIT requires ratioNum and ratioDen");
    }
    return applyStockSplit({
      db: input.db,
      userId: input.userId,
      accountId: input.accountId,
      instrumentId: input.instrumentId,
      ratioNum: input.ratioNum,
      ratioDen: input.ratioDen,
      effectiveAt: input.effectiveAt,
      notes: input.notes,
    });
  }

  return input.db.corporateAction.create({
    data: {
      userId: input.userId,
      accountId: input.accountId,
      instrumentId: input.instrumentId,
      kind: input.kind,
      effectiveAt: input.effectiveAt,
      ratioNum: null,
      ratioDen: null,
      notes: input.notes,
    },
  });
}

export async function applyStockSplit(input: {
  db: Db;
  userId: number;
  accountId: number;
  instrumentId: number;
  ratioNum: number;
  ratioDen: number;
  effectiveAt: Date;
  notes: string | null;
}): Promise<CorporateAction> {
  return input.db.$transaction(async (tx) => {
    const holding = await tx.holding.findUnique({
      where: {
        accountId_instrumentId: {
          accountId: input.accountId,
          instrumentId: input.instrumentId,
        },
      },
    });
    if (!holding) {
      throw badRequest("no holding for this instrument on the account");
    }

    const lots = await tx.lot.findMany({
      where: { holdingId: holding.id, quantityOpen: { gt: 0 } },
      orderBy: [{ openedAt: "asc" }, { id: "asc" }],
    });
    if (lots.length === 0) {
      throw badRequest("no open lots to split");
    }

    for (const lot of lots) {
      const scaled = scaleOpenLotForSplit(
        new Prisma.Decimal(lot.quantityOpen),
        new Prisma.Decimal(lot.unitCost),
        input.ratioNum,
        input.ratioDen,
      );
      await tx.lot.update({
        where: { id: lot.id },
        data: {
          quantityOpen: scaled.quantityOpen,
          unitCost: scaled.unitCost,
        },
      });
    }

    await syncHoldingQuantity(tx, holding.id);

    return tx.corporateAction.create({
      data: {
        userId: input.userId,
        accountId: input.accountId,
        instrumentId: input.instrumentId,
        kind: "SPLIT",
        effectiveAt: input.effectiveAt,
        ratioNum: input.ratioNum,
        ratioDen: input.ratioDen,
        notes: input.notes,
      },
    });
  });
}

export function corporateActionPayload(row: {
  id: number;
  userId: number;
  accountId: number;
  instrumentId: number;
  kind: string;
  effectiveAt: Date;
  ratioNum: number | null;
  ratioDen: number | null;
  notes: string | null;
  createdAt: Date;
  instrument?: { symbol: string; name: string } | null;
}) {
  return {
    id: row.id,
    userId: row.userId,
    accountId: row.accountId,
    instrumentId: row.instrumentId,
    kind: row.kind,
    effectiveAt: row.effectiveAt.toISOString(),
    ratioNum: row.ratioNum,
    ratioDen: row.ratioDen,
    notes: row.notes,
    createdAt: row.createdAt.toISOString(),
    instrumentSymbol: row.instrument?.symbol ?? null,
    instrumentName: row.instrument?.name ?? null,
  };
}
