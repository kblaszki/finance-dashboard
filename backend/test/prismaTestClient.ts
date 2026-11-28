import path from "path";
import fs from "fs";
import { execSync } from "child_process";
import { PrismaClient } from "@prisma/client";

const TMP_DIR = path.join(__dirname, "tmp");
const BACKEND_ROOT = path.join(__dirname, "..");

const pushedUrls = new Set<string>();

export function getTestDatabaseUrl(): string {
  if (!fs.existsSync(TMP_DIR)) {
    fs.mkdirSync(TMP_DIR, { recursive: true });
  }
  const dbPath = path.join(TMP_DIR, `test-${process.pid}.db`);
  return `file:${dbPath.replace(/\\/g, "/")}`;
}

function pushSchema(url: string): void {
  const normalized = url.replace(/\\/g, "/");
  if (normalized.includes("/test/tmp/test-")) {
    const filePath = normalized.slice("file:".length);
    for (const suffix of ["", "-journal", "-wal", "-shm"]) {
      if (fs.existsSync(filePath + suffix)) fs.unlinkSync(filePath + suffix);
    }
  }
  execSync("npx prisma db push --skip-generate", {
    cwd: BACKEND_ROOT,
    env: { ...process.env, DATABASE_URL: url },
    stdio: "pipe",
  });
}

function ensureSchemaForUrl(url: string): void {
  if (pushedUrls.has(url)) return;
  pushSchema(url);
  pushedUrls.add(url);
}

/** Ensures DATABASE_URL and schema exist (CI has no backend/.env). Always uses a temp file so a schema change cannot rewrite the developer database. */
export function ensureTestDatabaseEnv(): void {
  process.env.DATABASE_URL = getTestDatabaseUrl();
  ensureSchemaForUrl(process.env.DATABASE_URL);
}

export async function createTestPrisma(): Promise<PrismaClient> {
  const url = getTestDatabaseUrl();
  process.env.DATABASE_URL = url;
  ensureSchemaForUrl(url);
  return new PrismaClient({ datasources: { db: { url } } });
}

export async function resetDatabase(prisma: PrismaClient): Promise<void> {
  await prisma.sharedPool.deleteMany();
  await prisma.sharedPerson.deleteMany();
  await prisma.cashTransaction.deleteMany();
  await prisma.cashTransfer.deleteMany();
  await prisma.lotClose.deleteMany();
  await prisma.lot.deleteMany();
  await prisma.holding.deleteMany();
  await prisma.assetTrade.deleteMany();
  await prisma.corporateAction.deleteMany();
  await prisma.positionTransfer.deleteMany();
  await prisma.bondPosition.deleteMany();
  await prisma.taxYearSnapshot.deleteMany();
  await prisma.taxLossCarryforward.deleteMany();
  await prisma.taxChecklistItem.deleteMany();
  await prisma.category.updateMany({ data: { parentId: null } });
  await prisma.category.deleteMany();
  await prisma.tag.deleteMany();
  await prisma.watchlistItem.deleteMany();
  await prisma.instrumentValuation.deleteMany();
  await prisma.instrument.deleteMany();
  await prisma.account.deleteMany();
  await prisma.user.deleteMany();
  await prisma.fxRateDaily.deleteMany();
  await prisma.appConfig.deleteMany();
}

export async function disconnectTestPrisma(prisma: PrismaClient): Promise<void> {
  await prisma.$disconnect();
}
