import type { PrismaClient } from "@prisma/client";
import { badRequest, notFound } from "../lib/errors";
import { decimalToMinor, minorToMajor, parsePositiveAmount } from "./money";
import { utcDateFromYmd } from "./fx";

type Db = PrismaClient;

const WRAPPER_TYPES = new Set(["IKE", "IKZE"]);
const WARSAW_TZ = "Europe/Warsaw";

function warsawYmd(instant: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: WARSAW_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instant);
}

function taxYearBounds(taxYear: number): { startYmd: string; endYmd: string } {
  return { startYmd: `${taxYear}-01-01`, endYmd: `${taxYear}-12-31` };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export type WrapperEventKind = "CONTRIBUTION" | "WITHDRAWAL";

export type TaxWrapperEventDto = {
  id: number;
  userId: number;
  accountId: number;
  accountName: string;
  accountType: string;
  kind: WrapperEventKind;
  amount: number;
  occurredAt: string;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
};

export type WrapperYearSummary = {
  taxYear: number;
  contributionPln: number;
  withdrawalPln: number;
  contributionCount: number;
  withdrawalCount: number;
  note: string;
};

function parseKind(value: unknown): WrapperEventKind {
  const v = String(value ?? "")
    .trim()
    .toUpperCase();
  if (v === "CONTRIBUTION" || v === "WITHDRAWAL") return v;
  throw badRequest("kind must be CONTRIBUTION or WITHDRAWAL");
}

function parseOccurredAt(value: unknown): Date {
  if (typeof value !== "string" || !value.trim()) {
    throw badRequest("occurredAt is required (ISO or YYYY-MM-DD)");
  }
  const raw = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return utcDateFromYmd(raw);
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) throw badRequest("occurredAt is invalid");
  return d;
}

function toDto(row: {
  id: number;
  userId: number;
  accountId: number;
  kind: string;
  amount: number;
  occurredAt: Date;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
  account: { name: string; accountType: string };
}): TaxWrapperEventDto {
  return {
    id: row.id,
    userId: row.userId,
    accountId: row.accountId,
    accountName: row.account.name,
    accountType: row.account.accountType,
    kind: row.kind as WrapperEventKind,
    amount: minorToMajor(row.amount),
    occurredAt: row.occurredAt.toISOString(),
    notes: row.notes,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listWrapperEvents(
  db: Db,
  userId: number,
): Promise<TaxWrapperEventDto[]> {
  const rows = await db.taxWrapperEvent.findMany({
    where: { userId },
    include: { account: { select: { name: true, accountType: true } } },
    orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
  });
  return rows.map(toDto);
}

export async function createWrapperEvent(
  db: Db,
  userId: number,
  body: unknown,
): Promise<TaxWrapperEventDto> {
  if (body == null || typeof body !== "object") {
    throw badRequest("body must be an object");
  }
  const b = body as Record<string, unknown>;
  const accountId = Number(b.accountId);
  if (!Number.isInteger(accountId) || accountId < 1) {
    throw badRequest("accountId must be a positive integer");
  }
  const account = await db.account.findFirst({
    where: { id: accountId, userId },
  });
  if (!account) throw notFound("Account not found");
  if (!WRAPPER_TYPES.has(account.accountType)) {
    throw badRequest("wrapper events require an IKE or IKZE account");
  }
  const kind = parseKind(b.kind);
  const amountMajor = parsePositiveAmount(b.amount);
  const amount = decimalToMinor(amountMajor);
  const occurredAt = parseOccurredAt(b.occurredAt);
  const notes =
    b.notes === undefined || b.notes === null
      ? null
      : String(b.notes).trim() || null;

  const row = await db.taxWrapperEvent.create({
    data: {
      userId,
      accountId,
      kind,
      amount,
      occurredAt,
      notes,
    },
    include: { account: { select: { name: true, accountType: true } } },
  });
  return toDto(row);
}

export async function deleteWrapperEvent(
  db: Db,
  userId: number,
  id: number,
): Promise<void> {
  const existing = await db.taxWrapperEvent.findFirst({
    where: { id, userId },
  });
  if (!existing) throw notFound("Wrapper event not found");
  await db.taxWrapperEvent.delete({ where: { id } });
}

export async function buildWrapperYearSummary(input: {
  db: Db;
  userId: number;
  taxYear: number;
}): Promise<WrapperYearSummary> {
  const { startYmd, endYmd } = taxYearBounds(input.taxYear);
  const rows = await input.db.taxWrapperEvent.findMany({
    where: { userId: input.userId },
    select: { kind: true, amount: true, occurredAt: true },
  });
  let contributionPln = 0;
  let withdrawalPln = 0;
  let contributionCount = 0;
  let withdrawalCount = 0;
  for (const row of rows) {
    const w = warsawYmd(row.occurredAt);
    if (w < startYmd || w > endYmd) continue;
    const major = minorToMajor(row.amount);
    if (row.kind === "CONTRIBUTION") {
      contributionPln = round2(contributionPln + major);
      contributionCount += 1;
    } else {
      withdrawalPln = round2(withdrawalPln + major);
      withdrawalCount += 1;
    }
  }
  return {
    taxYear: input.taxYear,
    contributionPln,
    withdrawalPln,
    contributionCount,
    withdrawalCount,
    note: "Informational only — not applied to PIT-38/Belka. Early-withdrawal tax not computed.",
  };
}
