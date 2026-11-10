import type { PrismaClient } from "@prisma/client";
import type { AuthedRequest } from "../auth";
import { createCachedGetMid } from "../domain/fx";
import { getMidOnOrBefore } from "../domain/fxRates";
import { carryforwardPayload } from "../domain/taxLossCarryforward";
import { badRequest } from "../lib/errors";

export type TaxDeps = {
  prisma: PrismaClient;
  requireAuth: (req: AuthedRequest, res: any, next: any) => void;
  uid: (req: AuthedRequest) => number;
};

export function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "P2002"
  );
}

export function parseTaxYear(raw: string): number {
  const year = Number(raw);
  if (!Number.isInteger(year) || year < 2000 || year > 2100) {
    throw badRequest("year must be a calendar year between 2000 and 2100");
  }
  return year;
}

export function parseMode(raw: unknown): "live" | "frozen" {
  if (raw === undefined || raw === null || raw === "" || raw === "live") {
    return "live";
  }
  if (raw === "frozen") return "frozen";
  throw badRequest("mode must be live or frozen");
}

export function makeRequestGetMid(prisma: PrismaClient) {
  return createCachedGetMid((currency: "EUR" | "USD", asOf: Date) =>
    getMidOnOrBefore(prisma, currency, asOf),
  );
}

export { carryforwardPayload };
