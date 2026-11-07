import type { PrismaClient } from "@prisma/client";
import { badRequest } from "../lib/errors";

type Db = PrismaClient;

export const TAX_CHECKLIST_DEFAULTS = [
  {
    itemKey: "gather_pit8c",
    label: "Zbierz PIT-8C / informacje od brokerów",
  },
  {
    itemKey: "review_pit38",
    label: "Przejrzyj PIT-38 (zyski kapitałowe)",
  },
  {
    itemKey: "review_belka",
    label: "Przejrzyj sekcję Belka (odsetki)",
  },
  {
    itemKey: "file_return",
    label: "Złóż zeznanie / zapłać podatek",
  },
] as const;

export type TaxChecklistDefaultKey =
  (typeof TAX_CHECKLIST_DEFAULTS)[number]["itemKey"];

const KEY_SET = new Set<string>(
  TAX_CHECKLIST_DEFAULTS.map((d) => d.itemKey),
);

export function assertChecklistItemKey(itemKey: string): TaxChecklistDefaultKey {
  const key = String(itemKey ?? "").trim();
  if (!KEY_SET.has(key)) {
    throw badRequest(
      `itemKey must be one of: ${TAX_CHECKLIST_DEFAULTS.map((d) => d.itemKey).join(", ")}`,
    );
  }
  return key as TaxChecklistDefaultKey;
}

export function parseChecklistDoneBody(body: Record<string, unknown>): boolean {
  if (typeof body.done !== "boolean") {
    throw badRequest("done must be a boolean");
  }
  return body.done;
}

export type TaxChecklistItemView = {
  itemKey: string;
  label: string;
  done: boolean;
  updatedAt: string | null;
};

/** Merge defaults with persisted toggles for a tax year. */
export async function listTaxChecklist(
  db: Db,
  userId: number,
  taxYear: number,
): Promise<TaxChecklistItemView[]> {
  const rows = await db.taxChecklistItem.findMany({
    where: { userId, taxYear },
  });
  const byKey = new Map(rows.map((r) => [r.itemKey, r]));
  return TAX_CHECKLIST_DEFAULTS.map((def) => {
    const row = byKey.get(def.itemKey);
    return {
      itemKey: def.itemKey,
      label: def.label,
      done: row?.done ?? false,
      updatedAt: row?.updatedAt.toISOString() ?? null,
    };
  });
}

export async function setTaxChecklistItem(input: {
  db: Db;
  userId: number;
  taxYear: number;
  itemKey: string;
  done: boolean;
}): Promise<TaxChecklistItemView> {
  const itemKey = assertChecklistItemKey(input.itemKey);
  const row = await input.db.taxChecklistItem.upsert({
    where: {
      userId_taxYear_itemKey: {
        userId: input.userId,
        taxYear: input.taxYear,
        itemKey,
      },
    },
    create: {
      userId: input.userId,
      taxYear: input.taxYear,
      itemKey,
      done: input.done,
    },
    update: { done: input.done },
  });
  const def = TAX_CHECKLIST_DEFAULTS.find((d) => d.itemKey === itemKey)!;
  return {
    itemKey: row.itemKey,
    label: def.label,
    done: row.done,
    updatedAt: row.updatedAt.toISOString(),
  };
}
