import { Prisma, type PrismaClient } from "@prisma/client";
import { applyAssetTrade } from "./assetTrades";
import { utcDateFromYmd } from "./fx";
import { INSTRUMENT_PROVIDER_TWELVE_DATA } from "./instruments";
import { quantizeMajorToMinor } from "./money";
import { DEMO_ACCOUNT_NAMES } from "./seedDemoPortfolio";

const DEMO_BTC_PROVIDER_SYMBOL = "DEMO-BTC";

/**
 * Tax-hub demo extras: PIT/ZG countries, crypto FIFO SELL, rental, wrapper event, CF.
 * Safe to call after portfolio + FX + markets/trades seed.
 */
export async function seedDemoTaxExtras(
  db: PrismaClient,
  userId: number,
): Promise<{
  rentalAccountId: number | null;
  cryptoTrades: number;
  wrapperEvents: number;
  carryforwards: number;
  sourceCountryUpdates: number;
}> {
  let sourceCountryUpdates = 0;

  const usDivs = await db.cashTransaction.findMany({
    where: {
      account: { userId, name: DEMO_ACCOUNT_NAMES.brokerageUsd },
      type: "INCOME",
      description: { contains: "USD dividend" },
      sourceCountry: null,
    },
    select: { id: true },
    take: 12,
  });
  if (usDivs.length > 0) {
    await db.cashTransaction.updateMany({
      where: { id: { in: usDivs.map((r) => r.id) } },
      data: { sourceCountry: "US" },
    });
    sourceCountryUpdates += usDivs.length;
  }

  const deDivs = await db.cashTransaction.findMany({
    where: {
      account: { userId, name: DEMO_ACCOUNT_NAMES.brokerage },
      type: "INCOME",
      description: { contains: "Dividend cash" },
      sourceCountry: null,
    },
    select: { id: true },
    take: 6,
  });
  if (deDivs.length > 0) {
    await db.cashTransaction.updateMany({
      where: { id: { in: deDivs.map((r) => r.id) } },
      data: { sourceCountry: "DE" },
    });
    sourceCountryUpdates += deDivs.length;
  }

  const rental = await db.account.create({
    data: {
      userId,
      name: "Rental flat Kraków",
      accountType: "REAL_ESTATE",
      currency: "PLN",
      openingBalance: 0,
      cashBalance: 0,
      description: "Demo REAL_ESTATE — rental cash helper",
      rentalTaxMethod: "RYCZALT",
    },
  });

  const rentalIncome = quantizeMajorToMinor(2800);
  const rentalExpense = quantizeMajorToMinor(450);
  await db.cashTransaction.createMany({
    data: [
      {
        accountId: rental.id,
        type: "INCOME",
        amount: rentalIncome,
        occurredAt: utcDateFromYmd("2026-03-05"),
        description: "March rent received",
      },
      {
        accountId: rental.id,
        type: "INCOME",
        amount: rentalIncome,
        occurredAt: utcDateFromYmd("2026-06-05"),
        description: "June rent received",
      },
      {
        accountId: rental.id,
        type: "EXPENSE",
        amount: rentalExpense,
        occurredAt: utcDateFromYmd("2026-04-12"),
        description: "Building management fee",
      },
    ],
  });
  await db.account.update({
    where: { id: rental.id },
    data: {
      cashBalance: rentalIncome * 2 - rentalExpense,
    },
  });

  const ike = await db.account.findFirst({
    where: { userId, name: DEMO_ACCOUNT_NAMES.ike },
    select: { id: true },
  });
  let wrapperEvents = 0;
  if (ike) {
    await db.taxWrapperEvent.create({
      data: {
        userId,
        accountId: ike.id,
        kind: "CONTRIBUTION",
        amount: quantizeMajorToMinor(500),
        occurredAt: utcDateFromYmd("2026-01-15"),
        notes: "Demo IKE contribution event (tax overview)",
      },
    });
    wrapperEvents = 1;
  }

  await db.taxLossCarryforward.create({
    data: {
      userId,
      originYear: 2024,
      originalAmountPln: new Prisma.Decimal(2000),
      remainingAmountPln: new Prisma.Decimal(2000),
      notes: "Demo prior-year capital loss (user-asserted)",
    },
  });

  let cryptoTrades = 0;
  const cryptoAccount = await db.account.findFirst({
    where: { userId, name: DEMO_ACCOUNT_NAMES.crypto },
  });
  if (cryptoAccount) {
    const instrument = await db.instrument.upsert({
      where: {
        provider_providerSymbol: {
          provider: INSTRUMENT_PROVIDER_TWELVE_DATA,
          providerSymbol: DEMO_BTC_PROVIDER_SYMBOL,
        },
      },
      create: {
        symbol: "BTC",
        name: "Demo Bitcoin",
        exchange: "CRYPTO",
        currency: "USD",
        assetClass: "CRYPTO",
        provider: INSTRUMENT_PROVIDER_TWELVE_DATA,
        providerSymbol: DEMO_BTC_PROVIDER_SYMBOL,
        allowlisted: false,
      },
      update: { name: "Demo Bitcoin", assetClass: "CRYPTO" },
    });
    await db.instrumentValuation.createMany({
      data: [
        {
          instrumentId: instrument.id,
          asOfDate: utcDateFromYmd("2026-01-15"),
          close: new Prisma.Decimal(42000),
          source: "manual",
        },
        {
          instrumentId: instrument.id,
          asOfDate: utcDateFromYmd("2026-08-15"),
          close: new Prisma.Decimal(58000),
          source: "manual",
        },
      ],
      skipDuplicates: true,
    });

    const buyQty = new Prisma.Decimal("0.02");
    const sellQty = new Prisma.Decimal("0.01");
    await db.$transaction(async (tx) => {
      const fresh = await tx.account.findUniqueOrThrow({
        where: { id: cryptoAccount.id },
      });
      await applyAssetTrade(
        tx,
        {
          id: fresh.id,
          currency: fresh.currency,
          accountType: fresh.accountType,
          cashBalance: fresh.cashBalance,
        },
        {
          id: instrument.id,
          currency: instrument.currency,
          symbol: instrument.symbol,
        },
        {
          instrumentId: instrument.id,
          side: "BUY",
          quantity: buyQty,
          unitPrice: new Prisma.Decimal(42000),
          commission: new Prisma.Decimal(5),
          occurredAt: new Date("2026-01-15T12:00:00.000Z"),
          settlementDate: null,
          notes: "Seed: demo BTC buy",
        },
      );
      const afterBuy = await tx.account.findUniqueOrThrow({
        where: { id: cryptoAccount.id },
      });
      await applyAssetTrade(
        tx,
        {
          id: afterBuy.id,
          currency: afterBuy.currency,
          accountType: afterBuy.accountType,
          cashBalance: afterBuy.cashBalance,
        },
        {
          id: instrument.id,
          currency: instrument.currency,
          symbol: instrument.symbol,
        },
        {
          instrumentId: instrument.id,
          side: "SELL",
          quantity: sellQty,
          unitPrice: new Prisma.Decimal(58000),
          commission: new Prisma.Decimal(5),
          occurredAt: new Date("2026-08-15T12:00:00.000Z"),
          settlementDate: null,
          notes: "Seed: demo BTC sell (crypto PIT)",
        },
      );
    });
    cryptoTrades = 2;
  }

  return {
    rentalAccountId: rental.id,
    cryptoTrades,
    wrapperEvents,
    carryforwards: 1,
    sourceCountryUpdates,
  };
}
