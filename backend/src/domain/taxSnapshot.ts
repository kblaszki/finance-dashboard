import type { PrismaClient, TaxYearSnapshot } from "@prisma/client";
import { notFound } from "../lib/errors";
import type { GetMidFn } from "./fx";
import {
  buildPit38Report,
  hashPit38Inputs,
  type Pit38Report,
} from "./pit38";
import {
  buildCryptoPitSection,
  hashCryptoPitInputs,
  type CryptoPitSection,
} from "./cryptoPit";
import {
  buildPitZgSection,
  hashPitZgInputs,
  type PitZgSection,
} from "./pitZg";

export const PIT38_REPORT_TYPE = "pit38";
export const PIT_ZG_REPORT_TYPE = "pit_zg";
export const CRYPTO_PIT_REPORT_TYPE = "crypto_pit";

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

export async function loadPitZgSnapshot(
  db: PrismaClient,
  userId: number,
  taxYear: number,
): Promise<TaxYearSnapshot | null> {
  return db.taxYearSnapshot.findUnique({
    where: {
      userId_taxYear_reportType: {
        userId,
        taxYear,
        reportType: PIT_ZG_REPORT_TYPE,
      },
    },
  });
}

export async function freezePitZgSnapshot(input: {
  db: PrismaClient;
  userId: number;
  taxYear: number;
  getMid: GetMidFn;
}): Promise<{ snapshot: TaxYearSnapshot; section: PitZgSection }> {
  const section = await buildPitZgSection({
    db: input.db,
    userId: input.userId,
    taxYear: input.taxYear,
    getMid: input.getMid,
    mode: "frozen",
    stale: false,
  });
  const inputsHash = await hashPitZgInputs(
    input.db,
    input.userId,
    input.taxYear,
  );
  const frozenAt = new Date();
  const payload = JSON.stringify({
    ...section,
    frozenAt: frozenAt.toISOString(),
  });
  const snapshot = await input.db.taxYearSnapshot.upsert({
    where: {
      userId_taxYear_reportType: {
        userId: input.userId,
        taxYear: input.taxYear,
        reportType: PIT_ZG_REPORT_TYPE,
      },
    },
    create: {
      userId: input.userId,
      taxYear: input.taxYear,
      reportType: PIT_ZG_REPORT_TYPE,
      rulesetVersion: section.rulesetVersion,
      inputsHash,
      payload,
      frozenAt,
    },
    update: {
      rulesetVersion: section.rulesetVersion,
      inputsHash,
      payload,
      frozenAt,
    },
  });
  return {
    snapshot,
    section: {
      ...section,
      frozenAt: frozenAt.toISOString(),
      mode: "frozen",
      stale: false,
    },
  };
}

export async function resolvePitZgSection(input: {
  db: PrismaClient;
  userId: number;
  taxYear: number;
  getMid: GetMidFn;
  mode: "live" | "frozen";
}): Promise<PitZgSection> {
  const snapshot = await loadPitZgSnapshot(
    input.db,
    input.userId,
    input.taxYear,
  );
  const liveHash = await hashPitZgInputs(
    input.db,
    input.userId,
    input.taxYear,
  );

  if (input.mode === "frozen") {
    if (!snapshot) {
      throw notFound("No frozen PIT/ZG snapshot for this year");
    }
    const parsed = JSON.parse(snapshot.payload) as PitZgSection;
    return {
      ...parsed,
      mode: "frozen",
      stale: snapshot.inputsHash !== liveHash,
      frozenAt: snapshot.frozenAt.toISOString(),
    };
  }

  const stale = snapshot != null && snapshot.inputsHash !== liveHash;
  return buildPitZgSection({
    db: input.db,
    userId: input.userId,
    taxYear: input.taxYear,
    getMid: input.getMid,
    mode: "live",
    stale,
    frozenAt: snapshot?.frozenAt ?? null,
  });
}

export async function loadCryptoPitSnapshot(
  db: PrismaClient,
  userId: number,
  taxYear: number,
): Promise<TaxYearSnapshot | null> {
  return db.taxYearSnapshot.findUnique({
    where: {
      userId_taxYear_reportType: {
        userId,
        taxYear,
        reportType: CRYPTO_PIT_REPORT_TYPE,
      },
    },
  });
}

export async function freezeCryptoPitSnapshot(input: {
  db: PrismaClient;
  userId: number;
  taxYear: number;
  getMid: GetMidFn;
}): Promise<{ snapshot: TaxYearSnapshot; section: CryptoPitSection }> {
  const section = await buildCryptoPitSection({
    db: input.db,
    userId: input.userId,
    taxYear: input.taxYear,
    getMid: input.getMid,
    mode: "frozen",
    stale: false,
  });
  const inputsHash = await hashCryptoPitInputs(
    input.db,
    input.userId,
    input.taxYear,
  );
  const frozenAt = new Date();
  const payload = JSON.stringify({
    ...section,
    frozenAt: frozenAt.toISOString(),
  });
  const snapshot = await input.db.taxYearSnapshot.upsert({
    where: {
      userId_taxYear_reportType: {
        userId: input.userId,
        taxYear: input.taxYear,
        reportType: CRYPTO_PIT_REPORT_TYPE,
      },
    },
    create: {
      userId: input.userId,
      taxYear: input.taxYear,
      reportType: CRYPTO_PIT_REPORT_TYPE,
      rulesetVersion: section.rulesetVersion,
      inputsHash,
      payload,
      frozenAt,
    },
    update: {
      rulesetVersion: section.rulesetVersion,
      inputsHash,
      payload,
      frozenAt,
    },
  });
  return {
    snapshot,
    section: {
      ...section,
      frozenAt: frozenAt.toISOString(),
      mode: "frozen",
      stale: false,
    },
  };
}

export async function resolveCryptoPitSection(input: {
  db: PrismaClient;
  userId: number;
  taxYear: number;
  getMid: GetMidFn;
  mode: "live" | "frozen";
}): Promise<CryptoPitSection> {
  const snapshot = await loadCryptoPitSnapshot(
    input.db,
    input.userId,
    input.taxYear,
  );
  const liveHash = await hashCryptoPitInputs(
    input.db,
    input.userId,
    input.taxYear,
  );

  if (input.mode === "frozen") {
    if (!snapshot) {
      throw notFound("No frozen crypto PIT snapshot for this year");
    }
    const parsed = JSON.parse(snapshot.payload) as CryptoPitSection;
    return {
      ...parsed,
      mode: "frozen",
      stale: snapshot.inputsHash !== liveHash,
      frozenAt: snapshot.frozenAt.toISOString(),
    };
  }

  const stale = snapshot != null && snapshot.inputsHash !== liveHash;
  return buildCryptoPitSection({
    db: input.db,
    userId: input.userId,
    taxYear: input.taxYear,
    getMid: input.getMid,
    mode: "live",
    stale,
    frozenAt: snapshot?.frozenAt ?? null,
  });
}
