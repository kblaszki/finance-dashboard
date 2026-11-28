---
diataxis: reference
use_when: FR/NFR traceability — shipped vs mvp backlog
audience: both
related_docs:
  - mvp/CHECKLIST.md
  - docs/reference/api.md
---

# Requirements map

Hub: [docs/README.md](../README.md).

**Shipped in code** = auth + multi-type accounts + category tree + tags + shared cost pools + cash ledger (optional `categoryId`, CSV export/import) + internal cash transfers + statistics (category breakdown, period KPIs, cashflow history, FX-aware net worth + history, rolling 12m averages) + NBP FX + Markets/watchlist + brokerage holdings/FIFO + treasury bonds + precious-metal bullion MTM + Polish tax hub below. Remaining backlog: [mvp/CHECKLIST.md](../../mvp/CHECKLIST.md) and `mvp/features/*`. Checklist: **51 done / 0 in_progress / 24 planned / 1 backlog** (as of 2026-11-28; matches master table in CHECKLIST).

## Shipped

| ID | Capability | Code / docs |
|----|------------|-------------|
| MVP-001 | Login and register with JWT | [api.md](api.md) auth routes; [account-settings.md](../how-to/account-settings.md) |
| MVP-002 | Profile, email, password settings | `/settings`; auth PATCH routes |
| MVP-004 | JWT in HttpOnly cookie | Login cookie + `POST /api/auth/logout` |
| MVP-050 | Health endpoint | `GET /api/health` |
| MVP-051 | Private deploy tooling | `create-user`, `db:backup`, [private-deploy.md](../how-to/private-deploy.md) |
| MVP-052 | Production auth rate limits | `app.ts` (login, register, password, email share one limiter) |
| FR-006 | Extended account types | `Account` model; allow-list in `domain/accountTypes.ts` includes `CREDIT_CARD`, `IKE`, `IKZE`, `TREASURY_BONDS`; `/api/accounts`; `/accounts` UI type select — type-specific fields still planned for some types |
| MVP-026 | Polish retail treasury bond positions | `BondPosition` on `TREASURY_BONDS` + PLN; bond-positions CRUD; gross in equity/NW; capital gains tax estimate on card; [treasury-bonds.md](../how-to/treasury-bonds.md) |
| FR-032 | Precious metal bullion positions + Yahoo MTM | `MetalPosition` on `PRECIOUS_METAL`; metal-positions CRUD; Yahoo futures `GC=F`/`SI=F`/`PL=F`/`PA=F`; gross in equity/NW; [precious-metals.md](../how-to/precious-metals.md) |
| MVP-011 | Cash ledger INCOME/EXPENSE | `CashTransaction`; `domain/cashLedger.ts`; `/api/accounts/:id/transactions`; `/accounts/:id` |
| MVP-013 | Cash ledger CSV export | `GET /api/accounts/:id/transactions/export`; `domain/cashLedgerCsv.ts`; Download CSV on `/accounts/:id` |
| MVP-014 | Cash ledger CSV import | `POST /api/accounts/:id/transactions/import`; `domain/cashLedgerCsvImport.ts`; Upload CSV on `/accounts/:id` |
| MVP-022 | Generic CSV column map on account | `POST …/import/columns/{preview,apply,commit}`; `domain/csvColumnMap.ts`; `ImportColumnMappingPanel` on `/accounts/:id` |
| MVP-023 | Account CSV import column presets | `CsvImportPreset`; `…/import-presets` CRUD; `matchingPresetId` on columns preview; save/load in `ImportColumnMappingPanel` |
| MVP-024 | Cash ledger import dedup + ImportBatch | `domain/cashImportDedup.ts`; skip duplicates on preview/commit; `ImportBatch` audit on commit |
| MVP-025 | Import category suggest from description | `CategoryDescriptionRule`; `domain/categoryDescriptionSuggest.ts`; import `descriptionSuggestions` / `descriptionMappings`; rules CRUD |
| FR-015 | Category tree CRUD | `Category`; `domain/categories.ts`; `/api/categories`; `/categories`; empty on register (user-defined) |
| FR-018 | Transaction categories | Optional `CashTransaction.categoryId` on ledger create/list; multi-line splits deferred |
| FR-051 | Shared cost pools | `SharedPool` + people; category/tag rules on `EXPENSE`; manual off-ledger payments; equal or weighted settlement; [shared-cost-pools.md](../how-to/shared-cost-pools.md) |
| FR-016 | Category spend breakdown | `GET /api/statistics/category-breakdown`; `/statistics` month Income/Expense lists (UTC, no FX) |
| FR-003 | Statistics period cashflow summary | `GET /api/statistics/period-summary`; reporting-currency KPIs (all-account NBP FX); `/statistics` + `/dashboard` strip |
| FR-004 | Cashflow history chart | `GET /api/statistics/cashflow-history`; reporting-currency series (`months` 6\|12\|24); `/statistics` Recharts |
| FR-002 | Net worth (cash + holdings MTM) | `GET /api/statistics/net-worth`; `/dashboard` byBucket after FX; account contribution = cash + holdings MTM; `CREDIT_CARD` debt → `liabilities` |
| FR-007 | Asset trades (BUY/SELL) | `POST/GET/DELETE /api/accounts/:id/asset-trades`; FIFO lots; `ASSET_BUY`/`ASSET_SELL` cash legs; brokerage/IKE/IKZE; same-currency v1 |
| FR-014 | Account holdings | `GET /api/accounts/:id/holdings`; `BrokerageHoldingsPanel` on account detail |
| MVP-012 | FIFO lot closes | `Lot` + `LotClose`; realized P&L helper in domain |
| FR-005 | Rolling 12-month cashflow averages | `GET /api/statistics/cashflow-rolling-12m`; reporting-currency avgs; `/statistics` |
| FR-038 | Reporting-currency net-worth rollup + history | `GET /api/statistics/net-worth` + `net-worth-history`; NBP mid via PLN pivot into topbar currency; `/dashboard` WealthHero 6M/1Y/2Y chart |
| FR-011 | Internal cash transfers | `CashTransfer` + `TRANSFER_*` legs; `/api/transfers`; `/transfers`; [internal-transfers.md](../how-to/internal-transfers.md) |
| MVP-015 | Transfers CSV export and mapped import | `GET/POST /api/transfers/export|import`; `/transfers` Download/Upload CSV |
| MVP-016 | Categories CSV export and merge import | `GET/POST /api/categories/export|import`; `/categories` Download/Upload CSV |
| MVP-017 | Transfer category group (`TRANSFER` ledgerType) | `Category.ledgerType`; `/categories` Transfers section; optional `categoryId` on transfers |
| MVP-018 | Cash transaction tags | `Tag` + `CashTransactionTag`; `/tags`; ledger `tagIds`; `GET /api/statistics/tag-breakdown` |
| FR-012 | Accounts list type filter | `/accounts` UI filter by `accountType` (`filterAccountsByType`) |
| FR-010 | Historical NBP FX rates | `FxRateDaily`; `domain/fx.ts` + `fxRates.ts` + `nbpClient.ts`; `npm run fx:sync` (EUR/USD via PLN pivot); consumed by FR-038 |
| MVP-021 | STOCK/ETF/INDEX catalog + EOD | `Instrument` allowlist + Yahoo valuations (TD catalog; Oanor/Stooq dormant); seed + Yahoo history/gap CLIs (independent of portfolio holdings UI) |
| FR-039 | Markets watchlist UI | Allowlist/catalog search; `POST` allowlist; watchlist; [markets-watchlist.md](../how-to/markets-watchlist.md) |
| FR-022 | PIT-38 FIFO tax report | `GET/POST /api/tax/:year/pit38`, CSV; `TaxYearSnapshot`; `/tax/:year`; [tax-year-workflow.md](../how-to/tax-year-workflow.md); rule matrix [tax-pl.md](../explanation/tax-pl.md) |
| FR-023 | Tax report sell rows | Rich `sells[]` + CSV (settlement, PLN proceeds/cost, FX as-of, lot closes) on `/tax/:year` |
| FR-042 | Tax loss carryforward | `TaxLossCarryforward` CRUD `/api/tax/loss-carryforwards`; applied in PIT-38 totals |
| FR-050 | Pre-sell tax simulator | `POST /api/tax/pre-sell-simulator`; Estimate tax on `BrokerageHoldingsPanel` |
| FR-040 | Stock splits (lean) | `CorporateAction`; `POST/GET …/corporate-actions`; scale open lots; merger/spinoff audit-only |
| FR-041 | Position transfers | `PositionTransfer`; `POST/GET …/position-transfers`; FIFO cost preserve; BROKERAGE-only |
| FR-046 | Tax overview hub | `GET /api/tax/:year/overview`; `/tax/:year/overview` cards for PIT-38/PIT-ZG/crypto/rental/wrappers |
| FR-045 | Tax calendar checklist | `TaxChecklistItem`; `GET/PATCH …/checklist`; `/tax/calendar` |
| FR-025 | Derivatives notice | `derivativesNotice` on PIT-38/overview; informational only |
| FR-028 | PIT/ZG lean | `CashTransaction.sourceCountry`; `GET …/pit-zg` + CSV; `pitZg` on overview |
| FR-048 | Snapshot correction UX | `stale` banners on overview/calendar + freeze CTA (Phase 6 lite) |
| FR-043 | Crypto PIT lean | CRYPTO asset trades; `GET …/crypto-pit` + CSV/freeze; overview card |
| FR-026 | Rental helper lean | REAL_ESTATE cash + `rentalTaxMethod`; `GET …/rental` |
| MVP-060 | Wrapper events lite | `TaxWrapperEvent` CRUD; overview year summary |

## Planned / not in this codebase

| Area | Where to look |
|------|----------------|
| Password reset (MVP-003) | [mvp/features/auth/password-reset-api.md](../../mvp/features/auth/password-reset-api.md) |
| FR-027 Withheld-at-source capital gains tax summary (backlog) | Interest / PL dividends / domestic funds — outside PIT-38 self-file report |
| Later Polish tax phases | [tax-pl.md](../explanation/tax-pl.md) — Phase 5 full property (FR-030/044); [mvp/features/tax/](../../mvp/features/tax/) |
| Portfolio page (FR-008), budgets, cross-currency trades, … | [mvp/CHECKLIST.md](../../mvp/CHECKLIST.md) |

### Tax phase map (product)

| Phase | Ship | IDs |
|-------|------|-----|
| 0 | Specs + law matrix | docs |
| 1 | PIT-38 report + snapshot + CSV + IKE/IKZE exclude | FR-022, FR-023, MVP-060 lite, FR-048 lite |
| 2 | *(shipped)* Carryforward, pre-sell sim, detail polish | FR-042, FR-050, FR-023 polish |
| 3 | *(removed)* Belka lean; FR-027 backlog = withheld-at-source summary | FR-027 backlog |
| 4 | *(shipped lean)* Stock splits + CA audit | FR-040 |
| 4b | *(shipped)* Position transfers between BROKERAGE | FR-041 |
| 5 lean | *(shipped)* Overview + calendar + derivatives + PIT/ZG + crypto PIT + rental helper + wrapper events lite | FR-046, FR-045, FR-025, FR-028, FR-043, FR-026, MVP-060 lite |
| 5 full | Property sales / richer rental (planned) | FR-030, FR-044 |
| 6 | Wrapper withdrawal tax + PPK/limits; snapshot UX polish | MVP-060 full, FR-048 full |

Do not invent “implemented” rows for domain FRs until the feature ships and docs-sync updates this page.
