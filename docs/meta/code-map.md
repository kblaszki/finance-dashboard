---
diataxis: meta
use_when: Locate primary code paths for auth and accounts modules
audience: agent
related_docs:
  - docs/README.md
  - docs/explanation/architecture.md
---

# Code map

Hub: [docs/README.md](../README.md).

JWT auth, multi-type accounts, category tree + tags, cash ledger + transfers, CSV import, statistics, NBP FX. Remaining product backlog: [mvp/](../../mvp/).

| Area | Primary paths |
|------|----------------|
| Express app / health | `backend/src/app.ts`, `backend/src/httpConfig.ts` |
| JWT auth helpers | `backend/src/auth.ts`, `backend/src/authCookie.ts`, `backend/src/authConfig.ts` |
| Auth HTTP routes | `backend/src/routes/authRoutes.ts` |
| Accounts HTTP routes | `backend/src/routes/accountsRoutes.ts` |
| Categories HTTP routes | `backend/src/routes/categoriesRoutes.ts` |
| Tags HTTP routes | `backend/src/routes/tagsRoutes.ts` |
| Shared cost pools | `backend/src/domain/sharedPools.ts`; routes `sharedPoolsRoutes.ts`; UI `SharedPoolsPage` / `SharedPoolDetailPage`; client `sharedPoolsApi.ts`. How-to: [shared-cost-pools.md](../how-to/shared-cost-pools.md) |
| Cash transactions routes | `backend/src/routes/cashTransactionsRoutes.ts` (CRUD + CSV export; month list capped) |
| Cash ledger CSV import routes | `backend/src/routes/cashImportRoutes.ts` (preview/commit ledger + columns; description suggest) |
| Owned-account helper | `backend/src/domain/ownedAccount.ts` |
| Soft row caps | `backend/src/domain/rowCaps.ts` (export, balance-history, stats period) |
| CSV import presets routes | `backend/src/routes/csvImportPresetsRoutes.ts` |
| Category description rules routes | `backend/src/routes/categoryDescriptionRulesRoutes.ts` |
| Transfers routes | `backend/src/routes/transfersRoutes.ts` |
| Statistics routes | `backend/src/routes/statisticsRoutes.ts` (+ `statisticsNetWorthRoutes.ts`, `statisticsSupport.ts`) |
| Account type allow-list | `backend/src/domain/accountTypes.ts` |
| Categories domain | `backend/src/domain/categories.ts` |
| Tags domain | `backend/src/domain/tags.ts` |
| Cash ledger domain | `backend/src/domain/cashLedger.ts`, `money.ts`, `cashLedgerCsv.ts`, `cashLedgerCsvImport.ts`, `cashLedgerImportService.ts`, `csvColumnMap.ts`, `csvImportPresets.ts`, `cashImportDedup.ts`, `categoryDescriptionSuggest.ts` |
| Cash transfers domain | `backend/src/domain/cashTransfers.ts`, `transfersImport.ts`, `transfersImportService.ts`, `transfersCsv.ts` |
| Category breakdown domain | `backend/src/domain/categoryBreakdown.ts` |
| Stats period (M/Q/Y) | `backend/src/domain/statsPeriod.ts` |
| Tag breakdown domain | `backend/src/domain/tagBreakdown.ts` |
| Cashflow stats domain | `backend/src/domain/cashflowStats.ts` (reporting-currency FX period/history/rolling) |
| Account balance history domain | `backend/src/domain/accountBalanceHistory.ts` (cash + holdings MTM + equity; holdings via `portfolioValuation.holdingsValuesAsOf`; as-of closes via `instrumentValuations.loadValuationsForAsOfReplay`) |
| Net worth domain | `backend/src/domain/netWorth.ts`, `netWorthHistory.ts` |
| FX / NBP rates | `backend/src/domain/fx.ts`, `fxRates.ts`, `nbpClient.ts` |
| FX sync CLI | `backend/src/scripts/syncFxRates.ts` |
| Markets catalog / allowlist / watchlist / history chart | `backend/src/domain/{instruments,instrumentValuations,marketData,marketHistory,marketHistoryIo,marketUniverse,twelveDataClient,oanorGpwClient,stooqClient,yahooFinanceClient,yahooHistory,yahooGapSyncScheduler,watchlist,seedDemoMarkets}.ts`; routes `marketsRoutes.ts`; CLIs catalog/universe/quotes/history/yahoo/gaps/export/import; UI `MarketsPage`, `InstrumentDetailPage`; data `backend/data/market-universe/`, `backend/data/market-history/demo-eod.ndjson` |
| Holdings / asset trades / MTM | `backend/src/domain/{holdings,lots,assetTrades,portfolioValuation,accountEquity,seedDemoAssetTrades}.ts` (`assetTradePayload` in domain; `accountEquity` merges equity+bond+metal for accounts/net-worth); routes `assetTradesRoutes.ts`; UI `BrokerageHoldingsPanel` on `AccountDetailPage`; clients `holdingsApi.ts` / `assetTradesApi.ts`. Spike notes: [holdings-market-architecture.md](../explanation/holdings-market-architecture.md) |
| Corporate actions (splits) | Domain `corporateActions.ts`; routes `corporateActionsRoutes.ts`; UI on `BrokerageHoldingsPanel`; client `corporateActionsApi.ts`. How-to: [corporate-actions.md](../how-to/corporate-actions.md) |
| Position transfers (brokerage) | Domain `positionTransfers.ts`; routes `positionTransfersRoutes.ts`; UI on `BrokerageHoldingsPanel`; client `positionTransfersApi.ts`. How-to: [position-transfers.md](../how-to/position-transfers.md) |
| Treasury bonds (retail SP) | `backend/src/domain/{bondValuation,bondPositions}.ts`; routes `bondPositionsRoutes.ts`; UI `TreasuryBondsPanel` on `AccountDetailPage`; client `bondPositionsApi.ts`. How-to: [treasury-bonds.md](../how-to/treasury-bonds.md) |
| Precious metals (bullion) | `backend/src/domain/{metalValuation,metalPositions}.ts`; routes `metalPositionsRoutes.ts`; UI `PreciousMetalsPanel` on `AccountDetailPage`; client `metalPositionsApi.ts`; universe `data/market-universe/commodities.json`. How-to: [precious-metals.md](../how-to/precious-metals.md) |
| Polish tax (PIT-38 + PIT/ZG + crypto/rental) | Specs: [tax-pl.md](../explanation/tax-pl.md); domain `taxRuleset.ts` / `taxCalendar.ts` / `taxFx.ts` / `pit38.ts` / `pit38FormFields.ts` / `taxLossCarryforward.ts` / `pitZg.ts` / `cryptoPit.ts` / `rental.ts` / `taxWrapperEvents.ts` / `preSellSimulator.ts` / `taxSnapshot.ts` / `taxOverview.ts`; seed `seedDemoTaxExtras.ts`; routes `taxRoutes.ts` (composes `taxRegisterRoutes` + reports; `taxSupport.ts`); UI `TaxLayout` + `TaxOverviewPage` `/tax/:year/overview` + `TaxPit38Page` `/tax/:year` + BROKERAGE-only SELL estimate on `BrokerageHoldingsPanel`; client `taxApi.ts`. How-to: [tax-year-workflow.md](../how-to/tax-year-workflow.md) |
| Router mount | `backend/src/routes/mountRouters.ts` |
| HTTP helpers / errors | `backend/src/routes/httpSupport.ts`, `backend/src/lib/errors.ts` |
| Route uid helper | `backend/src/routes/routeSupport.ts` |
| Prisma schema | `backend/prisma/schema.prisma` (`User`, `Category`, `CategoryDescriptionRule`, `Tag`, `CashTransactionTag`, `Account`, `BondPosition`, `MetalPosition`, `CashTransfer`, `CashTransaction`, `CsvImportPreset`, `ImportBatch`, `FxRateDaily`, `Instrument`, `InstrumentValuation`, `WatchlistItem`, `Holding`, `Lot`, `LotClose`, `AssetTrade`, `CorporateAction`, `PositionTransfer`, `TaxChecklistItem`, `TaxLossCarryforward`, `TaxYearSnapshot`, `AppConfig`) |
| Migrations | `backend/prisma/migrations/` |
| Demo user seed | `backend/prisma/seed.ts`, `backend/src/domain/seedDemoPortfolio.ts`, `seedDemoFxRates.ts`, `seedDemoMarkets.ts`, `seedDemoAssetTrades.ts` |
| Create user CLI | `backend/src/scripts/createUser.ts` |
| DB backup CLI | `backend/src/scripts/backupDb.ts` |
| SQLite path helper | `backend/src/dbPath.ts` |
| HTTP / schema tests | `backend/test/httpHarness.ts`, `auth.http.test.ts`, `accounts.http.test.ts` (+ `ledgerImport` / `categories` / `transfers` / `statistics` / `markets` / `assetTrades` / `corporateActions` / `positionTransfers` / `bondPositions` / `metalPositions` / `taxPit38` / `appConfig` HTTP suites), `schema.integration.test.ts`, `migrateDeploy.test.ts` |
| Test Prisma helper | `backend/test/prismaTestClient.ts`, `setupTestEnv.ts` |
| SPA routes | `frontend/src/App.tsx` |
| Auth state | `frontend/src/state/auth.tsx` |
| Currency state | `frontend/src/state/currency.tsx` |
| Auth API client | `frontend/src/api/authApi.ts`, `frontend/src/api/client.ts` |
| Accounts API client | `frontend/src/api/accountsApi.ts` |
| Holdings / asset trades clients | `frontend/src/api/holdingsApi.ts`, `frontend/src/api/assetTradesApi.ts`, `frontend/src/api/corporateActionsApi.ts`, `frontend/src/api/positionTransfersApi.ts` |
| Treasury bonds client | `frontend/src/api/bondPositionsApi.ts` |
| Precious metals client | `frontend/src/api/metalPositionsApi.ts` |
| Tax API client | `frontend/src/api/taxApi.ts` |
| Categories API client | `frontend/src/api/categoriesApi.ts` |
| Description rules API client | `frontend/src/api/categoryDescriptionRulesApi.ts` |
| Tags API client | `frontend/src/api/tagsApi.ts` |
| Transactions API client | `frontend/src/api/transactionsApi.ts` (incl. import presets + column map) |
| Statistics API client | `frontend/src/api/statisticsApi.ts` |
| Instruments / watchlist API | `frontend/src/api/instrumentsApi.ts`, `watchlistApi.ts` |
| Shell / gates | `frontend/src/components/AppShell.tsx`, `AuthSwapShell.tsx`, `ProtectedRoute.tsx`, `ErrorBoundary.tsx` |
| Shared UI | `frontend/src/components/ui/{PageHeader,KpiCard,ChartCard,StatusBlock,CurrencySelect}.tsx` |
| Dashboard UI | `frontend/src/pages/DashboardPage.tsx`, `frontend/src/components/dashboard/`, `frontend/src/utils/dashboardIdeas.ts` |
| Pages | `frontend/src/pages/{Landing,Login,Register,Dashboard,Accounts,AccountDetail,Categories,Tags,Transfers,Statistics,Markets,Settings}Page.tsx`; tax: `TaxOverviewPage`, `TaxPit38Page`, `TaxCalendarPage` + `TaxLayout` |
| Statistics UI | `frontend/src/components/statistics/`, `frontend/src/utils/statisticsPeriod.ts`, `statisticsRollup.ts` |
| Cash ledger import hook | `frontend/src/hooks/useCashLedgerImport.ts` (AccountDetail CSV flow) |
| Transfers import hook | `frontend/src/hooks/useTransferImport.ts`; `components/transfers/{TransferTable,TransferCreateRow,TransferImportPanel,TransferFilterBar}.tsx` |
| Transfers API client | `frontend/src/api/transfersApi.ts` |
| Account ledger UI | `frontend/src/components/account/` |
| Theme | `frontend/src/state/theme.tsx`, `ThemeToggle.tsx` (light/dark) |
| CSS layers / tokens | `frontend/src/styles/` (`tokens`, `base`, `layout`, `components/*` incl. `feedback`/`segmented`/`chart`, `pages/*`, `utilities`) |
