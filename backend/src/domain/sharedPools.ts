import type { Prisma, PrismaClient, SharedPerson, SharedPool } from "@prisma/client";
import { HttpError, badRequest, conflict, notFound } from "../lib/errors";
import {
  assertFxCurrency,
  convertMajor,
  createCachedGetMid,
  formatYmdUtc,
  utcDateFromYmd,
  type FxCurrency,
  type GetMidFn,
} from "./fx";
import { getMidOnOrBefore } from "./fxRates";
import {
  decimalToMinor,
  minorToMajor,
  parsePositiveAmount,
  quantizeMajorToMinor,
} from "./money";

type Db = PrismaClient | Prisma.TransactionClient;

export const SHARE_MODES = ["EQUAL", "WEIGHTS"] as const;
export type ShareMode = (typeof SHARE_MODES)[number];

export const RULE_KINDS = ["CATEGORY", "TAG"] as const;
export type RuleKind = (typeof RULE_KINDS)[number];

export const OWNER_KEY = "owner";
const OWNER_NAME = "You";
const NAME_MAX = 80;
const NOTE_MAX = 500;
const WEIGHT_MAX = 1_000_000;
const DAY_MS = 86_400_000;

export type MemberInput = { personId: number; weight: number };
export type RuleInput = { kind: RuleKind; refId: number };

export type ExpenseCandidate = {
  id: number;
  occurredAt: Date;
  categoryId: number | null;
  tagIds: number[];
};

export type SettlementParty = {
  id: string;
  personId: number | null;
  name: string;
  netMinor: number;
};

export type SettlementLine = {
  fromPersonId: number | null;
  fromName: string;
  toPersonId: number | null;
  toName: string;
  amountMinor: number;
};

export type SummaryPersonInput = {
  personId: number | null;
  name: string;
  weight: number;
};

export type SummaryMoneyLine = {
  personId: number | null;
  poolMinor: number | null;
  excluded?: boolean;
};

export type PoolSummaryMinor = {
  settlementReady: boolean;
  totalMinor: number | null;
  people: Array<{
    personId: number | null;
    name: string;
    weight: number;
    paidMinor: number | null;
    shareMinor: number | null;
    netMinor: number | null;
  }>;
  settlements: SettlementLine[];
};

function personKey(personId: number | null): string {
  return personId == null ? OWNER_KEY : `p:${personId}`;
}

function parseId(value: unknown, field: string): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(n) || n < 1) throw badRequest(`${field} must be a valid id`);
  return n;
}

function parseWeight(value: unknown, field: string): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(n) || n < 1 || n > WEIGHT_MAX) {
    throw badRequest(`${field} must be a positive integer`);
  }
  return n;
}

export function parseShareMode(value: unknown): ShareMode {
  const raw = String(value ?? "").trim().toUpperCase();
  if (raw === "EQUAL" || raw === "WEIGHTS") return raw;
  throw badRequest("shareMode must be EQUAL or WEIGHTS");
}

export function parsePersonName(value: unknown): string {
  const text = String(value ?? "").trim();
  if (!text) throw badRequest("name required");
  if (text.length > NAME_MAX) throw badRequest("name must be at most 80 characters");
  return text;
}

export function personNameKey(name: string): string {
  return name.trim().toLowerCase();
}

function parseOptionalNotes(value: unknown): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  const text = String(value).trim();
  if (text.length > NOTE_MAX) throw badRequest("notes must be at most 500 characters");
  return text.length ? text : null;
}

function parseOptionalYmd(value: unknown, field: string): Date | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  const text = String(value).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    throw badRequest(`${field} must be YYYY-MM-DD`);
  }
  return utcDateFromYmd(text);
}

export function parseSharedOccurredAt(value: unknown): Date {
  const text = String(value ?? "").trim();
  if (!text) throw badRequest("occurredAt required");
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return utcDateFromYmd(text);
  const date = new Date(text);
  if (Number.isNaN(date.getTime())) throw badRequest("occurredAt must be a valid date");
  return date;
}

function assertDateOrder(startsOn: Date | null, endsOn: Date | null): void {
  if (startsOn && endsOn && startsOn.getTime() > endsOn.getTime()) {
    throw badRequest("startsOn must be on or before endsOn");
  }
}

export function expandCategoryIds(
  categories: Array<{ id: number; parentId: number | null }>,
  roots: number[],
): number[] {
  const children = new Map<number, number[]>();
  for (const cat of categories) {
    if (cat.parentId == null) continue;
    const list = children.get(cat.parentId) ?? [];
    list.push(cat.id);
    children.set(cat.parentId, list);
  }
  const out: number[] = [];
  const seen = new Set<number>();
  const stack = [...roots];
  while (stack.length > 0) {
    const id = stack.pop();
    if (id == null || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
    const kids = children.get(id);
    if (kids) stack.push(...kids);
  }
  return out;
}

export function occurredInWindow(
  occurredAt: Date,
  startsOn: Date | null,
  endsOn: Date | null,
): boolean {
  if (startsOn && occurredAt < startsOn) return false;
  if (endsOn && occurredAt >= new Date(endsOn.getTime() + DAY_MS)) return false;
  return true;
}

/** Category subtree or tag, once per expense, inside the optional window. */
export function matchingExpenseIds(
  rows: ExpenseCandidate[],
  input: {
    categoryIds: number[];
    tagIds: number[];
    startsOn: Date | null;
    endsOn: Date | null;
  },
): number[] {
  if (input.categoryIds.length === 0 && input.tagIds.length === 0) return [];
  const categories = new Set(input.categoryIds);
  const tags = new Set(input.tagIds);
  const ids: number[] = [];
  for (const row of rows) {
    if (!occurredInWindow(row.occurredAt, input.startsOn, input.endsOn)) continue;
    const byCategory = row.categoryId != null && categories.has(row.categoryId);
    const byTag = row.tagIds.some((id) => tags.has(id));
    if (byCategory || byTag) ids.push(row.id);
  }
  return ids;
}

/**
 * Equal split. Leftover cents go to the owner so shares sum to the total.
 * If the owner is absent, leftovers go to the first participant.
 */
export function allocateEqualShares(
  totalMinor: number,
  participantIds: string[],
): Map<string, number> {
  assertMinorTotal(totalMinor);
  const shares = new Map<string, number>();
  if (participantIds.length === 0) return shares;
  const base = Math.floor(totalMinor / participantIds.length);
  let remainder = totalMinor - base * participantIds.length;
  const ownerIndex = participantIds.indexOf(OWNER_KEY);
  for (const id of participantIds) {
    const extra = id === OWNER_KEY ? remainder : 0;
    if (id === OWNER_KEY) remainder = 0;
    shares.set(id, base + extra);
  }
  if (remainder !== 0) {
    const target = ownerIndex >= 0 ? OWNER_KEY : participantIds[0]!;
    shares.set(target, (shares.get(target) ?? 0) + remainder);
  }
  return shares;
}

/** Largest-remainder allocation. Ties prefer the owner, then id order. */
export function allocateWeightedShares(
  totalMinor: number,
  parts: Array<{ id: string; weight: number }>,
): Map<string, number> {
  assertMinorTotal(totalMinor);
  const sumW = parts.reduce((sum, part) => sum + part.weight, 0);
  if (!Number.isInteger(sumW) || sumW < 1) {
    throw badRequest("weights must be positive integers");
  }
  for (const part of parts) {
    if (!Number.isInteger(part.weight) || part.weight < 1) {
      throw badRequest("weights must be positive integers");
    }
  }
  const rows = parts.map((part) => {
    const product = BigInt(totalMinor) * BigInt(part.weight);
    const sum = BigInt(sumW);
    return {
      id: part.id,
      base: Number(product / sum),
      rem: Number(product % sum),
    };
  });
  let leftover = totalMinor - rows.reduce((sum, row) => sum + row.base, 0);
  const order = [...rows].sort((a, b) => {
    if (b.rem !== a.rem) return b.rem - a.rem;
    if (a.id === OWNER_KEY) return -1;
    if (b.id === OWNER_KEY) return 1;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
  const extra = new Map<string, number>();
  for (const row of order) {
    if (leftover <= 0) break;
    extra.set(row.id, (extra.get(row.id) ?? 0) + 1);
    leftover -= 1;
  }
  const shares = new Map<string, number>();
  for (const row of rows) {
    shares.set(row.id, row.base + (extra.get(row.id) ?? 0));
  }
  return shares;
}

function assertMinorTotal(totalMinor: number): void {
  if (!Number.isInteger(totalMinor) || totalMinor < 0) {
    throw badRequest("total must be a non-negative integer");
  }
}

export function buildSettlementLines(parties: SettlementParty[]): SettlementLine[] {
  const creditors = parties
    .filter((party) => party.netMinor > 0)
    .map((party) => ({ ...party, left: party.netMinor }))
    .sort((a, b) => b.left - a.left || (a.id < b.id ? -1 : 1));
  const debtors = parties
    .filter((party) => party.netMinor < 0)
    .map((party) => ({ ...party, left: -party.netMinor }))
    .sort((a, b) => b.left - a.left || (a.id < b.id ? -1 : 1));
  const lines: SettlementLine[] = [];
  let i = 0;
  let j = 0;
  while (i < creditors.length && j < debtors.length) {
    const creditor = creditors[i]!;
    const debtor = debtors[j]!;
    const amount = Math.min(creditor.left, debtor.left);
    if (amount > 0) {
      lines.push({
        fromPersonId: debtor.personId,
        fromName: debtor.name,
        toPersonId: creditor.personId,
        toName: creditor.name,
        amountMinor: amount,
      });
    }
    creditor.left -= amount;
    debtor.left -= amount;
    if (creditor.left === 0) i += 1;
    if (debtor.left === 0) j += 1;
  }
  return lines;
}

export function summarizePool(input: {
  shareMode: ShareMode;
  ownerWeight: number;
  people: SummaryPersonInput[];
  lines: SummaryMoneyLine[];
}): PoolSummaryMinor {
  const people = input.people.some((person) => person.personId == null)
    ? input.people
    : [
        { personId: null, name: OWNER_NAME, weight: input.ownerWeight },
        ...input.people,
      ];
  const included = input.lines.filter((line) => !line.excluded);
  const ready = included.every((line) => line.poolMinor != null);
  if (!ready) {
    return {
      settlementReady: false,
      totalMinor: null,
      people: people.map((person) => ({
        personId: person.personId,
        name: person.name,
        weight: person.personId == null ? input.ownerWeight : person.weight,
        paidMinor: null,
        shareMinor: null,
        netMinor: null,
      })),
      settlements: [],
    };
  }

  const paid = new Map<string, number>();
  for (const person of people) paid.set(personKey(person.personId), 0);
  for (const line of included) {
    const key = personKey(line.personId);
    paid.set(key, (paid.get(key) ?? 0) + (line.poolMinor ?? 0));
  }
  const total = [...paid.values()].reduce((sum, value) => sum + value, 0);
  const parts = people.map((person) => ({
    id: personKey(person.personId),
    weight: person.personId == null ? input.ownerWeight : person.weight,
  }));
  const shares =
    input.shareMode === "WEIGHTS"
      ? allocateWeightedShares(total, parts)
      : allocateEqualShares(
          total,
          parts.map((part) => part.id),
        );
  const summarized = people.map((person) => {
    const key = personKey(person.personId);
    const paidMinor = paid.get(key) ?? 0;
    const shareMinor = shares.get(key) ?? 0;
    return {
      personId: person.personId,
      name: person.name,
      weight: person.personId == null ? input.ownerWeight : person.weight,
      paidMinor,
      shareMinor,
      netMinor: paidMinor - shareMinor,
    };
  });
  return {
    settlementReady: true,
    totalMinor: total,
    people: summarized,
    settlements: buildSettlementLines(
      summarized.map((person) => ({
        id: personKey(person.personId),
        personId: person.personId,
        name: person.name,
        netMinor: person.netMinor ?? 0,
      })),
    ),
  };
}

function ymdOrNull(value: Date | null): string | null {
  return value ? formatYmdUtc(value) : null;
}

function majorOrNull(minor: number | null): number | null {
  return minor == null ? null : minorToMajor(minor);
}

export function personPayload(person: SharedPerson) {
  return {
    id: person.id,
    name: person.name,
    createdAt: person.createdAt.toISOString(),
    updatedAt: person.updatedAt.toISOString(),
  };
}

async function findOwnedPerson(db: Db, userId: number, id: number): Promise<SharedPerson> {
  const person = await db.sharedPerson.findFirst({ where: { id, userId } });
  if (!person) throw notFound("Person not found");
  return person;
}

async function assertPersonNameUnique(
  db: Db,
  userId: number,
  name: string,
  excludeId?: number,
): Promise<void> {
  const existing = await db.sharedPerson.findFirst({
    where: {
      userId,
      nameKey: personNameKey(name),
      ...(excludeId !== undefined ? { id: { not: excludeId } } : {}),
    },
    select: { id: true },
  });
  if (existing) throw badRequest("A person with this name already exists");
}

export async function listSharedPeople(db: Db, userId: number) {
  const rows = await db.sharedPerson.findMany({
    where: { userId },
    orderBy: { name: "asc" },
  });
  return rows.map(personPayload);
}

export async function createSharedPerson(db: Db, userId: number, body: unknown) {
  const name = parsePersonName((body as { name?: unknown } | null)?.name);
  await assertPersonNameUnique(db, userId, name);
  const created = await db.sharedPerson.create({
    data: { userId, name, nameKey: personNameKey(name) },
  });
  return personPayload(created);
}

export async function updateSharedPerson(
  db: Db,
  userId: number,
  id: number,
  body: unknown,
) {
  await findOwnedPerson(db, userId, id);
  if (!Object.prototype.hasOwnProperty.call(body ?? {}, "name")) {
    throw badRequest("name required");
  }
  const name = parsePersonName((body as { name?: unknown }).name);
  await assertPersonNameUnique(db, userId, name, id);
  const updated = await db.sharedPerson.update({
    where: { id },
    data: { name, nameKey: personNameKey(name) },
  });
  return personPayload(updated);
}

export async function deleteSharedPerson(db: Db, userId: number, id: number): Promise<void> {
  await findOwnedPerson(db, userId, id);
  const [memberships, contributions] = await Promise.all([
    db.sharedPoolMember.count({ where: { personId: id } }),
    db.sharedContribution.count({ where: { personId: id } }),
  ]);
  if (memberships > 0 || contributions > 0) {
    throw conflict("Person is used by a shared pool");
  }
  await db.sharedPerson.delete({ where: { id } });
}

type PoolWithParts = SharedPool & {
  members: Array<{
    personId: number;
    weight: number;
    person: { id: number; name: string };
  }>;
  rules: Array<{
    id: number;
    kind: string;
    refId: number;
    categoryId: number | null;
    tagId: number | null;
  }>;
};

async function findOwnedPool(db: Db, userId: number, id: number): Promise<PoolWithParts> {
  const pool = await db.sharedPool.findFirst({
    where: { id, userId },
    include: {
      members: {
        include: { person: { select: { id: true, name: true } } },
        orderBy: { person: { name: "asc" } },
      },
      rules: { orderBy: { id: "asc" } },
    },
  });
  if (!pool) throw notFound("Shared pool not found");
  return pool;
}

function parseMembers(value: unknown): MemberInput[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) throw badRequest("members must be an array");
  const seen = new Set<number>();
  const out: MemberInput[] = [];
  for (const row of value) {
    if (!row || typeof row !== "object") throw badRequest("members must be objects");
    const record = row as { personId?: unknown; weight?: unknown };
    const personId = parseId(record.personId, "personId");
    if (seen.has(personId)) throw badRequest("duplicate member");
    seen.add(personId);
    const weight = record.weight === undefined ? 1 : parseWeight(record.weight, "weight");
    out.push({ personId, weight });
  }
  return out;
}

function parseRules(value: unknown): RuleInput[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) throw badRequest("rules must be an array");
  const seen = new Set<string>();
  const out: RuleInput[] = [];
  for (const row of value) {
    if (!row || typeof row !== "object") throw badRequest("rules must be objects");
    const record = row as { kind?: unknown; categoryId?: unknown; tagId?: unknown };
    const kind = String(record.kind ?? "").trim().toUpperCase();
    if (kind === "CATEGORY") {
      const categoryId = parseId(record.categoryId, "categoryId");
      const key = `CATEGORY:${categoryId}`;
      if (seen.has(key)) throw badRequest("duplicate category rule");
      seen.add(key);
      out.push({ kind: "CATEGORY", refId: categoryId });
    } else if (kind === "TAG") {
      const tagId = parseId(record.tagId, "tagId");
      const key = `TAG:${tagId}`;
      if (seen.has(key)) throw badRequest("duplicate tag rule");
      seen.add(key);
      out.push({ kind: "TAG", refId: tagId });
    } else {
      throw badRequest("rule kind must be CATEGORY or TAG");
    }
  }
  return out;
}

async function assertMembersOwned(db: Db, userId: number, members: MemberInput[]): Promise<void> {
  if (members.length === 0) return;
  const ids = members.map((member) => member.personId);
  const found = await db.sharedPerson.findMany({
    where: { userId, id: { in: ids } },
    select: { id: true },
  });
  if (found.length !== ids.length) throw notFound("Person not found");
}

async function assertRulesOwned(db: Db, userId: number, rules: RuleInput[]): Promise<void> {
  const categoryIds = [
    ...new Set(rules.filter((rule) => rule.kind === "CATEGORY").map((rule) => rule.refId)),
  ];
  const tagIds = [
    ...new Set(rules.filter((rule) => rule.kind === "TAG").map((rule) => rule.refId)),
  ];
  if (categoryIds.length > 0) {
    const cats = await db.category.findMany({
      where: { userId, id: { in: categoryIds } },
      select: { id: true, ledgerType: true },
    });
    if (cats.length !== categoryIds.length) throw notFound("Category not found");
    if (cats.some((cat) => cat.ledgerType !== "EXPENSE")) {
      throw badRequest("Category must be an expense category");
    }
  }
  if (tagIds.length > 0) {
    const tags = await db.tag.findMany({
      where: { userId, id: { in: tagIds } },
      select: { id: true },
    });
    if (tags.length !== tagIds.length) throw notFound("Tag not found");
  }
}

type PoolScalars = {
  name: string;
  currency: FxCurrency;
  shareMode: ShareMode;
  ownerWeight: number;
  startsOn: Date | null;
  endsOn: Date | null;
  notes: string | null;
};

function parsePoolScalars(body: Record<string, unknown>, current?: SharedPool): PoolScalars {
  const name =
    body.name === undefined && current
      ? current.name
      : parsePersonName(body.name);
  const currency =
    body.currency === undefined && current
      ? assertFxCurrency(current.currency)
      : assertFxCurrency(body.currency);
  const shareMode =
    body.shareMode === undefined && current
      ? parseShareMode(current.shareMode)
      : parseShareMode(body.shareMode ?? "EQUAL");
  const ownerWeight =
    body.ownerWeight === undefined && current
      ? current.ownerWeight
      : parseWeight(body.ownerWeight ?? 1, "ownerWeight");
  const startsOn =
    body.startsOn === undefined && current
      ? current.startsOn
      : (parseOptionalYmd(body.startsOn, "startsOn") ?? null);
  const endsOn =
    body.endsOn === undefined && current
      ? current.endsOn
      : (parseOptionalYmd(body.endsOn, "endsOn") ?? null);
  const notes =
    body.notes === undefined && current
      ? current.notes
      : (parseOptionalNotes(body.notes) ?? null);
  assertDateOrder(startsOn, endsOn);
  return { name, currency, shareMode, ownerWeight, startsOn, endsOn, notes };
}

function ruleCreateData(poolId: number, rule: RuleInput) {
  return {
    poolId,
    kind: rule.kind,
    refId: rule.refId,
    categoryId: rule.kind === "CATEGORY" ? rule.refId : null,
    tagId: rule.kind === "TAG" ? rule.refId : null,
  };
}

async function replaceMembers(db: Db, poolId: number, members: MemberInput[]): Promise<void> {
  const contributions = await db.sharedContribution.findMany({
    where: { poolId, personId: { not: null } },
    select: { personId: true },
  });
  const keep = new Set(members.map((member) => member.personId));
  for (const row of contributions) {
    if (row.personId != null && !keep.has(row.personId)) {
      throw conflict("Remove the person's payments before removing them from the pool");
    }
  }
  await db.sharedPoolMember.deleteMany({ where: { poolId } });
  if (members.length > 0) {
    await db.sharedPoolMember.createMany({
      data: members.map((member) => ({
        poolId,
        personId: member.personId,
        weight: member.weight,
      })),
    });
  }
}

async function replaceRules(db: Db, poolId: number, rules: RuleInput[]): Promise<void> {
  await db.sharedPoolRule.deleteMany({ where: { poolId } });
  if (rules.length > 0) {
    await db.sharedPoolRule.createMany({
      data: rules.map((rule) => ruleCreateData(poolId, rule)),
    });
  }
}

export async function createSharedPool(db: PrismaClient, userId: number, body: unknown) {
  const record = asRecord(body);
  const scalars = parsePoolScalars(record);
  const members = parseMembers(record.members) ?? [];
  const rules = parseRules(record.rules) ?? [];
  await assertMembersOwned(db, userId, members);
  await assertRulesOwned(db, userId, rules);
  const created = await db.$transaction(async (tx) => {
    const pool = await tx.sharedPool.create({
      data: { userId, ...scalars },
    });
    await replaceMembers(tx, pool.id, members);
    await replaceRules(tx, pool.id, rules);
    return pool;
  });
  return getSharedPool(db, userId, created.id);
}

export async function updateSharedPool(
  db: PrismaClient,
  userId: number,
  id: number,
  body: unknown,
) {
  const current = await findOwnedPool(db, userId, id);
  const record = asRecord(body);
  const scalars = parsePoolScalars(record, current);
  const members = parseMembers(record.members);
  const rules = parseRules(record.rules);
  if (members) await assertMembersOwned(db, userId, members);
  if (rules) await assertRulesOwned(db, userId, rules);
  await db.$transaction(async (tx) => {
    await tx.sharedPool.update({ where: { id }, data: scalars });
    if (members) await replaceMembers(tx, id, members);
    if (rules) await replaceRules(tx, id, rules);
  });
  return getSharedPool(db, userId, id);
}

export async function deleteSharedPool(db: Db, userId: number, id: number): Promise<void> {
  await findOwnedPool(db, userId, id);
  await db.sharedPool.delete({ where: { id } });
}

function asRecord(body: unknown): Record<string, unknown> {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw badRequest("JSON body required");
  }
  return body as Record<string, unknown>;
}

function isMissingFx(error: unknown): boolean {
  return error instanceof HttpError && error.status === 404;
}

async function toPoolMinor(input: {
  amountMinor: number;
  from: string;
  to: string;
  asOf: Date;
  getMid: GetMidFn;
}): Promise<number | null> {
  if (input.from === input.to) return input.amountMinor;
  try {
    const major = await convertMajor({
      amount: minorToMajor(input.amountMinor),
      from: input.from,
      to: input.to,
      asOf: input.asOf,
      getMid: input.getMid,
    });
    return quantizeMajorToMinor(major);
  } catch (error) {
    if (isMissingFx(error)) return null;
    throw error;
  }
}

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
  members: Array<{ personId: number; name: string; weight: number }>;
  rules: Array<{
    id: number;
    kind: RuleKind;
    categoryId: number | null;
    tagId: number | null;
  }>;
  ledgerLines: Array<{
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
  }>;
  contributions: Array<{
    id: number;
    personId: number | null;
    personName: string;
    amount: number;
    currency: string;
    occurredAt: string;
    note: string | null;
    poolAmount: number | null;
    fxMissing: boolean;
  }>;
  summary: {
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
    settlements: Array<{
      fromPersonId: number | null;
      fromName: string;
      toPersonId: number | null;
      toName: string;
      amount: number;
    }>;
  };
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

export function toListItem(detail: SharedPoolDetail): SharedPoolListItem {
  const you = detail.summary.people.find((person) => person.personId == null);
  return {
    id: detail.id,
    name: detail.name,
    currency: detail.currency,
    shareMode: detail.shareMode,
    ownerWeight: detail.ownerWeight,
    startsOn: detail.startsOn,
    endsOn: detail.endsOn,
    notes: detail.notes,
    memberCount: detail.members.length,
    total: detail.summary.total,
    yourNet: you?.net ?? null,
    settlementReady: detail.summary.settlementReady,
    createdAt: detail.createdAt,
    updatedAt: detail.updatedAt,
  };
}

export async function getSharedPool(
  db: Db,
  userId: number,
  id: number,
): Promise<SharedPoolDetail> {
  const pool = await findOwnedPool(db, userId, id);
  const shareMode = parseShareMode(pool.shareMode);
  const categoryRoots = pool.rules
    .filter((rule) => rule.kind === "CATEGORY" && rule.categoryId != null)
    .map((rule) => rule.categoryId!);
  const tagIds = pool.rules
    .filter((rule) => rule.kind === "TAG" && rule.tagId != null)
    .map((rule) => rule.tagId!);
  const categories = await db.category.findMany({
    where: { userId },
    select: { id: true, parentId: true },
  });
  const expandedCategories = expandCategoryIds(categories, categoryRoots);
  const occurredAt: Prisma.DateTimeFilter = {};
  if (pool.startsOn) occurredAt.gte = pool.startsOn;
  if (pool.endsOn) occurredAt.lt = new Date(pool.endsOn.getTime() + DAY_MS);
  const hasWindow = pool.startsOn != null || pool.endsOn != null;
  const orFilters: Prisma.CashTransactionWhereInput[] = [];
  if (expandedCategories.length > 0) {
    orFilters.push({ categoryId: { in: expandedCategories } });
  }
  if (tagIds.length > 0) {
    orFilters.push({ cashTransactionTags: { some: { tagId: { in: tagIds } } } });
  }

  const expenses =
    orFilters.length === 0
      ? []
      : await db.cashTransaction.findMany({
          where: {
            type: "EXPENSE",
            account: { userId },
            ...(hasWindow ? { occurredAt } : {}),
            OR: orFilters,
          },
          include: {
            account: { select: { id: true, name: true, currency: true } },
            category: { select: { id: true, name: true } },
            cashTransactionTags: { select: { tagId: true } },
          },
          orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
        });

  const overrides = await db.sharedPoolTxOverride.findMany({ where: { poolId: id } });
  const overrideByTx = new Map(overrides.map((row) => [row.cashTransactionId, row]));
  const contributions = await db.sharedContribution.findMany({
    where: { poolId: id },
    include: { person: { select: { id: true, name: true } } },
    orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
  });
  const getMid = createCachedGetMid((currency, asOf) => getMidOnOrBefore(db, currency, asOf));

  const ledgerLines: SharedPoolDetail["ledgerLines"] = [];
  const moneyLines: SummaryMoneyLine[] = [];
  for (const tx of expenses) {
    const override = overrideByTx.get(tx.id);
    const excluded = override?.excluded ?? false;
    const attributedMinor =
      !excluded && override?.amountMinor != null ? override.amountMinor : tx.amount;
    const poolMinor = excluded
      ? null
      : await toPoolMinor({
          amountMinor: attributedMinor,
          from: tx.account.currency,
          to: pool.currency,
          asOf: tx.occurredAt,
          getMid,
        });
    const fxMissing = !excluded && poolMinor == null;
    ledgerLines.push({
      transactionId: tx.id,
      accountId: tx.account.id,
      accountName: tx.account.name,
      occurredAt: tx.occurredAt.toISOString(),
      description: tx.description,
      categoryId: tx.categoryId,
      categoryName: tx.category?.name ?? null,
      tagIds: tx.cashTransactionTags.map((row) => row.tagId).sort((a, b) => a - b),
      sourceAmount: minorToMajor(tx.amount),
      sourceCurrency: tx.account.currency,
      attributedAmount: minorToMajor(excluded ? tx.amount : attributedMinor),
      excluded,
      poolAmount: poolMinor == null ? null : minorToMajor(poolMinor),
      fxMissing,
    });
    moneyLines.push({
      personId: null,
      poolMinor: excluded ? 0 : poolMinor,
      excluded,
    });
  }

  const contributionPayload: SharedPoolDetail["contributions"] = [];
  for (const row of contributions) {
    const poolMinor = await toPoolMinor({
      amountMinor: row.amount,
      from: row.currency,
      to: pool.currency,
      asOf: row.occurredAt,
      getMid,
    });
    contributionPayload.push({
      id: row.id,
      personId: row.personId,
      personName: row.person?.name ?? OWNER_NAME,
      amount: minorToMajor(row.amount),
      currency: row.currency,
      occurredAt: row.occurredAt.toISOString(),
      note: row.note,
      poolAmount: poolMinor == null ? null : minorToMajor(poolMinor),
      fxMissing: poolMinor == null,
    });
    moneyLines.push({
      personId: row.personId,
      poolMinor,
      excluded: false,
    });
  }

  const summary = summarizePool({
    shareMode,
    ownerWeight: pool.ownerWeight,
    people: [
      { personId: null, name: OWNER_NAME, weight: pool.ownerWeight },
      ...pool.members.map((member) => ({
        personId: member.personId,
        name: member.person.name,
        weight: member.weight,
      })),
    ],
    lines: moneyLines,
  });

  return {
    id: pool.id,
    name: pool.name,
    currency: pool.currency,
    shareMode,
    ownerWeight: pool.ownerWeight,
    startsOn: ymdOrNull(pool.startsOn),
    endsOn: ymdOrNull(pool.endsOn),
    notes: pool.notes,
    createdAt: pool.createdAt.toISOString(),
    updatedAt: pool.updatedAt.toISOString(),
    members: pool.members.map((member) => ({
      personId: member.personId,
      name: member.person.name,
      weight: member.weight,
    })),
    rules: pool.rules.map((rule) => ({
      id: rule.id,
      kind: rule.kind === "TAG" ? "TAG" : "CATEGORY",
      categoryId: rule.categoryId,
      tagId: rule.tagId,
    })),
    ledgerLines,
    contributions: contributionPayload,
    summary: {
      settlementReady: summary.settlementReady,
      currency: pool.currency,
      total: majorOrNull(summary.totalMinor),
      people: summary.people.map((person) => ({
        personId: person.personId,
        name: person.name,
        weight: person.weight,
        paid: majorOrNull(person.paidMinor),
        share: majorOrNull(person.shareMinor),
        net: majorOrNull(person.netMinor),
      })),
      settlements: summary.settlements.map((line) => ({
        fromPersonId: line.fromPersonId,
        fromName: line.fromName,
        toPersonId: line.toPersonId,
        toName: line.toName,
        amount: minorToMajor(line.amountMinor),
      })),
    },
  };
}

export async function listSharedPools(db: Db, userId: number): Promise<SharedPoolListItem[]> {
  const rows = await db.sharedPool.findMany({
    where: { userId },
    orderBy: { name: "asc" },
    select: { id: true },
  });
  const items: SharedPoolListItem[] = [];
  for (const row of rows) {
    items.push(toListItem(await getSharedPool(db, userId, row.id)));
  }
  return items;
}

type ContributionWrite = {
  personId: number | null;
  amountMinor: number;
  currency: FxCurrency;
  occurredAt: Date;
  note: string | null;
};

function parseContributionWrite(
  body: unknown,
  defaults?: { currency: string },
): ContributionWrite {
  const record = asRecord(body);
  if (!Object.prototype.hasOwnProperty.call(record, "personId")) {
    throw badRequest("personId required");
  }
  const personId = record.personId === null ? null : parseId(record.personId, "personId");
  const amountMinor = decimalToMinor(parsePositiveAmount(record.amount));
  const currency =
    record.currency === undefined || record.currency === null || record.currency === ""
      ? assertFxCurrency(defaults?.currency)
      : assertFxCurrency(record.currency);
  const occurredAt = parseSharedOccurredAt(record.occurredAt);
  let note: string | null = null;
  if (record.note !== undefined && record.note !== null && record.note !== "") {
    note = String(record.note).trim();
    if (note.length > NOTE_MAX) throw badRequest("note must be at most 500 characters");
    if (!note) note = null;
  }
  return { personId, amountMinor, currency, occurredAt, note };
}

async function assertContributionPerson(
  db: Db,
  poolId: number,
  personId: number | null,
): Promise<void> {
  if (personId == null) return;
  const member = await db.sharedPoolMember.findUnique({
    where: { poolId_personId: { poolId, personId } },
    select: { personId: true },
  });
  if (!member) throw badRequest("Person is not a member of this pool");
}

function contributionPayloadFromRow(
  row: {
    id: number;
    personId: number | null;
    amount: number;
    currency: string;
    occurredAt: Date;
    note: string | null;
    person: { name: string } | null;
  },
) {
  return {
    id: row.id,
    personId: row.personId,
    personName: row.person?.name ?? OWNER_NAME,
    amount: minorToMajor(row.amount),
    currency: row.currency,
    occurredAt: row.occurredAt.toISOString(),
    note: row.note,
  };
}

export async function createSharedContribution(
  db: Db,
  userId: number,
  poolId: number,
  body: unknown,
) {
  const pool = await findOwnedPool(db, userId, poolId);
  const write = parseContributionWrite(body, { currency: pool.currency });
  await assertContributionPerson(db, poolId, write.personId);
  const created = await db.sharedContribution.create({
    data: {
      poolId,
      personId: write.personId,
      amount: write.amountMinor,
      currency: write.currency,
      occurredAt: write.occurredAt,
      note: write.note,
    },
    include: { person: { select: { name: true } } },
  });
  return contributionPayloadFromRow(created);
}

export async function updateSharedContribution(
  db: Db,
  userId: number,
  poolId: number,
  contributionId: number,
  body: unknown,
) {
  const pool = await findOwnedPool(db, userId, poolId);
  const existing = await db.sharedContribution.findFirst({
    where: { id: contributionId, poolId },
    select: { id: true },
  });
  if (!existing) throw notFound("Contribution not found");
  const write = parseContributionWrite(body, { currency: pool.currency });
  await assertContributionPerson(db, poolId, write.personId);
  const updated = await db.sharedContribution.update({
    where: { id: contributionId },
    data: {
      personId: write.personId,
      amount: write.amountMinor,
      currency: write.currency,
      occurredAt: write.occurredAt,
      note: write.note,
    },
    include: { person: { select: { name: true } } },
  });
  return contributionPayloadFromRow(updated);
}

export async function deleteSharedContribution(
  db: Db,
  userId: number,
  poolId: number,
  contributionId: number,
): Promise<void> {
  await findOwnedPool(db, userId, poolId);
  const existing = await db.sharedContribution.findFirst({
    where: { id: contributionId, poolId },
    select: { id: true },
  });
  if (!existing) throw notFound("Contribution not found");
  await db.sharedContribution.delete({ where: { id: contributionId } });
}

export async function setPoolTxOverride(
  db: Db,
  userId: number,
  poolId: number,
  txId: number,
  body: unknown,
) {
  const pool = await findOwnedPool(db, userId, poolId);
  const record = asRecord(body);
  const hasExcluded = Object.prototype.hasOwnProperty.call(record, "excluded");
  const hasAmount = Object.prototype.hasOwnProperty.call(record, "amount");
  if (!hasExcluded && !hasAmount) throw badRequest("excluded or amount required");
  if (hasExcluded && typeof record.excluded !== "boolean") {
    throw badRequest("excluded must be a boolean");
  }
  const tx = await db.cashTransaction.findFirst({
    where: { id: txId, type: "EXPENSE", account: { userId } },
    include: { cashTransactionTags: { select: { tagId: true } } },
  });
  if (!tx) throw notFound("Transaction not found");
  const categories = await db.category.findMany({
    where: { userId },
    select: { id: true, parentId: true },
  });
  const categoryRoots = pool.rules
    .filter((rule) => rule.kind === "CATEGORY" && rule.categoryId != null)
    .map((rule) => rule.categoryId!);
  const tagIds = pool.rules
    .filter((rule) => rule.kind === "TAG" && rule.tagId != null)
    .map((rule) => rule.tagId!);
  const expanded = expandCategoryIds(categories, categoryRoots);
  const matched = matchingExpenseIds(
    [
      {
        id: tx.id,
        occurredAt: tx.occurredAt,
        categoryId: tx.categoryId,
        tagIds: tx.cashTransactionTags.map((row) => row.tagId),
      },
    ],
    {
      categoryIds: expanded,
      tagIds,
      startsOn: pool.startsOn,
      endsOn: pool.endsOn,
    },
  );
  if (matched.length === 0) throw badRequest("Transaction does not match this pool");

  const excluded = record.excluded === true;
  let amountMinor: number | null = null;
  if (!excluded && hasAmount && record.amount !== null) {
    amountMinor = decimalToMinor(parsePositiveAmount(record.amount));
    if (amountMinor > tx.amount) {
      throw badRequest("amount cannot exceed the transaction amount");
    }
  }
  const saved = await db.sharedPoolTxOverride.upsert({
    where: { poolId_cashTransactionId: { poolId, cashTransactionId: txId } },
    create: { poolId, cashTransactionId: txId, excluded, amountMinor },
    update: { excluded, amountMinor },
  });
  return {
    transactionId: txId,
    excluded: saved.excluded,
    amount: saved.amountMinor == null ? null : minorToMajor(saved.amountMinor),
  };
}

export async function clearPoolTxOverride(
  db: Db,
  userId: number,
  poolId: number,
  txId: number,
): Promise<void> {
  await findOwnedPool(db, userId, poolId);
  const existing = await db.sharedPoolTxOverride.findUnique({
    where: { poolId_cashTransactionId: { poolId, cashTransactionId: txId } },
  });
  if (!existing) throw notFound("Override not found");
  await db.sharedPoolTxOverride.delete({
    where: { poolId_cashTransactionId: { poolId, cashTransactionId: txId } },
  });
}
