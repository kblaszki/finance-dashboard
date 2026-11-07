import type { PrismaClient, TaxYearSnapshot } from "@prisma/client";
import { notFound } from "../lib/errors";
import type { GetMidFn } from "./fx";
import {
  buildPit38Report,
  hashPit38Inputs,
  type Pit38Report,
} from "./pit38";

export const PIT38_REPORT_TYPE = "pit38";

export async function loadPit38Snapshot(
  db: PrismaClient,
  userId: number,
  taxYear: number,
): Promise<TaxYearSnapshot | null> {
  return db.taxYearSnapshot.findUnique({
    where: {
      userId_taxYear_reportType: {
        userId,
        taxYear,
        reportType: PIT38_REPORT_TYPE,
      },
    },
  });
}

export async function freezePit38Snapshot(input: {
  db: PrismaClient;
  userId: number;
  taxYear: number;
  getMid: GetMidFn;
}): Promise<{ snapshot: TaxYearSnapshot; report: Pit38Report }> {
  const report = await buildPit38Report({
    db: input.db,
    userId: input.userId,
    taxYear: input.taxYear,
    getMid: input.getMid,
    mode: "frozen",
    stale: false,
  });
  const inputsHash = await hashPit38Inputs(
    input.db,
    input.userId,
    input.taxYear,
  );
  const frozenAt = new Date();
  const payload = JSON.stringify({ ...report, frozenAt: frozenAt.toISOString() });
  const snapshot = await input.db.taxYearSnapshot.upsert({
    where: {
      userId_taxYear_reportType: {
        userId: input.userId,
        taxYear: input.taxYear,
        reportType: PIT38_REPORT_TYPE,
      },
    },
    create: {
      userId: input.userId,
      taxYear: input.taxYear,
      reportType: PIT38_REPORT_TYPE,
      rulesetVersion: report.rulesetVersion,
      inputsHash,
      payload,
      frozenAt,
    },
    update: {
      rulesetVersion: report.rulesetVersion,
      inputsHash,
      payload,
      frozenAt,
    },
  });
  return {
    snapshot,
    report: {
      ...report,
      frozenAt: frozenAt.toISOString(),
      mode: "frozen",
      stale: false,
    },
  };
}

export async function resolvePit38Report(input: {
  db: PrismaClient;
  userId: number;
  taxYear: number;
  getMid: GetMidFn;
  mode: "live" | "frozen";
}): Promise<Pit38Report> {
  const snapshot = await loadPit38Snapshot(
    input.db,
    input.userId,
    input.taxYear,
  );
  const liveHash = await hashPit38Inputs(
    input.db,
    input.userId,
    input.taxYear,
  );

  if (input.mode === "frozen") {
    if (!snapshot) {
      throw notFound("No frozen PIT-38 snapshot for this year");
    }
    const parsed = JSON.parse(snapshot.payload) as Pit38Report;
    return {
      ...parsed,
      derivativesNotice: parsed.derivativesNotice ?? {
        show: false,
        instruments: [],
      },
      mode: "frozen",
      stale: snapshot.inputsHash !== liveHash,
      frozenAt: snapshot.frozenAt.toISOString(),
    };
  }

  const stale = snapshot != null && snapshot.inputsHash !== liveHash;
  return buildPit38Report({
    db: input.db,
    userId: input.userId,
    taxYear: input.taxYear,
    getMid: input.getMid,
    mode: "live",
    stale,
    frozenAt: snapshot?.frozenAt ?? null,
  });
}
