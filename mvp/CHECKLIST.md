# MVP feature checklist

Last review: 2026-10-29 — statuses aligned to **auth + multi-type accounts + category tree + cash ledger + ledger CSV export/import + internal cash transfers + statistics + FX-aware dashboard net worth/history** baseline (JWT auth, settings, health, private-deploy CLIs, prod auth rate limits, account CRUD, nested categories, INCOME/EXPENSE cash txs with optional `categoryId`, per-account cash ledger CSV export/import, `CashTransfer` / `/transfers`, month category breakdown, period KPIs, cashflow history chart, NBP-converted net-worth buckets + history, rolling 12m cashflow averages). Feature specs under `mvp/features/**` remain the backlog; do not treat `planned` rows as shipped code.

## Legend

| Status | Meaning |
|--------|---------|
| done | Shipped end-to-end |
| in_progress | Partial / active work |
| stub | Surface exists, intentionally incomplete |
| planned | Not meaningfully implemented |

## Counts

| done | stub | planned | in_progress | total |
|------|------|---------|-------------|-------|
| 33 | 0 | 41 | 0 | 74 |

## Master table

| ID | Title | Status | Spec | Primary surface |
|----|-------|--------|------|-----------------|
| MVP-001 | Login and register with JWT | done | [features/auth/login-register-jwt.md](features/auth/login-register-jwt.md) | /login, /register |
| MVP-002 | Profile, email, and password settings | done | [features/auth/profile-email-password.md](features/auth/profile-email-password.md) | /settings |
| MVP-003 | Self-service password reset | planned | [features/auth/password-reset-api.md](features/auth/password-reset-api.md) | /password-reset (stub today) |
| MVP-004 | JWT in HttpOnly cookie | done | [features/auth/jwt-httponly-cookie.md](features/auth/jwt-httponly-cookie.md) | login cookie + POST /api/auth/logout |
| FR-001 | Value-weighted average holding return | planned | [features/dashboard-stats/average-holding-return.md](features/dashboard-stats/average-holding-return.md) | Dashboard AverageReturnKpi |
| FR-002 | Net worth with five asset buckets | done | [features/dashboard-stats/net-worth-buckets.md](features/dashboard-stats/net-worth-buckets.md) | /dashboard net-worth donut |
| FR-003 | Statistics period cashflow summary | done | [features/dashboard-stats/statistics-period-summary.md](features/dashboard-stats/statistics-period-summary.md) | /statistics |
| FR-004 | Cashflow history chart | done | [features/dashboard-stats/cashflow-history-chart.md](features/dashboard-stats/cashflow-history-chart.md) | /statistics |
| FR-005 | Rolling 12-month cashflow averages | done | [features/dashboard-stats/rolling-12m-cashflow.md](features/dashboard-stats/rolling-12m-cashflow.md) | /dashboard rolling KPIs |
| FR-008 | Cross-account portfolio with bucket filters | planned | [features/dashboard-stats/portfolio-bucket-filters.md](features/dashboard-stats/portfolio-bucket-filters.md) | /portfolio |
| FR-016 | Category spend breakdown | done | [features/dashboard-stats/category-spend-breakdown.md](features/dashboard-stats/category-spend-breakdown.md) | /statistics |
| FR-037 | Budget threshold alerts on dashboard | planned | [features/dashboard-stats/budget-alerts-banner.md](features/dashboard-stats/budget-alerts-banner.md) | BudgetAlertsBanner |
| FR-038 | Dashboard reporting-currency net-worth rollup | done | [features/dashboard-stats/pln-net-worth-rollup.md](features/dashboard-stats/pln-net-worth-rollup.md) | /dashboard WealthHero |
| FR-006 | Extended account types | done | [features/accounts/extended-account-types.md](features/accounts/extended-account-types.md) | /accounts create |
| FR-012 | Accounts list with type filter | done | [features/accounts/accounts-list-filter.md](features/accounts/accounts-list-filter.md) | /accounts |
| MVP-026 | Polish retail treasury bond positions | done | [features/accounts/treasury-bond-positions.md](features/accounts/treasury-bond-positions.md) | /accounts/:id TreasuryBondsPanel |
| FR-032 | Precious metal grams on account | planned | [features/accounts/precious-metal-grams.md](features/accounts/precious-metal-grams.md) | PRECIOUS_METAL account detail |
| MVP-010 | Manual revalue and account detail | planned | [features/accounts/account-detail-revalue.md](features/accounts/account-detail-revalue.md) | /accounts/:id |
| FR-011 | Internal cash transfers with FX suggestion | done | [features/cash-transfers/internal-cash-transfers.md](features/cash-transfers/internal-cash-transfers.md) | /transfers |
| FR-018 | Transaction categories (splits deferred) | done | [features/cash-transfers/transaction-categories-splits.md](features/cash-transfers/transaction-categories-splits.md) | /accounts/:id ledger |
| MVP-011 | Cash ledger transaction types | done | [features/cash-transfers/cash-ledger-types.md](features/cash-transfers/cash-ledger-types.md) | /accounts/:id cash ledger |
| MVP-013 | Cash ledger CSV export | done | [features/cash-transfers/cash-ledger-csv-export.md](features/cash-transfers/cash-ledger-csv-export.md) | /accounts/:id Download CSV |
| MVP-014 | Cash ledger CSV import | done | [features/cash-transfers/cash-ledger-csv-import.md](features/cash-transfers/cash-ledger-csv-import.md) | /accounts/:id Upload CSV |
| MVP-015 | Transfers CSV export and mapped import | done | [features/cash-transfers/transfers-csv-export-import.md](features/cash-transfers/transfers-csv-export-import.md) | /transfers Download/Upload CSV |
| FR-007 | Asset trades with commission and settlementDate | done | [features/holdings-trades/asset-trades-commission.md](features/holdings-trades/asset-trades-commission.md) | Account detail trades; `ASSET_*` cash legs; same-currency v1 |
| FR-009 | Instrument price chart and manual valuations | planned | [features/holdings-trades/instrument-price-chart.md](features/holdings-trades/instrument-price-chart.md) | /assets/:id |
| FR-014 | Account-scoped holding detail | done | [features/holdings-trades/holding-detail.md](features/holdings-trades/holding-detail.md) | Holdings table on `/accounts/:id` (brokerage); dedicated asset page later |
| MVP-012 | FIFO realized P&L on closed lots | done | [features/holdings-trades/fifo-realized-pnl.md](features/holdings-trades/fifo-realized-pnl.md) | Domain FIFO + LotClose; UI P&L KPIs later |
| FR-019 | Bank and broker CSV import | planned | [features/import/csv-import-bank-broker.md](features/import/csv-import-bank-broker.md) | /import |
| FR-047 | Import presets catalog | planned | [features/import/import-presets.md](features/import/import-presets.md) | /import/presets |
| MVP-020 | Import preset column mapping UI wired to import | planned | [features/import/preset-column-mapping-ui.md](features/import/preset-column-mapping-ui.md) | /import/presets + /import |
| MVP-022 | Generic CSV column map on account | done | [features/import/generic-csv-column-map.md](features/import/generic-csv-column-map.md) | /accounts/:id Upload CSV |
| MVP-023 | Account CSV import column presets | done | [features/import/account-csv-import-presets.md](features/import/account-csv-import-presets.md) | /accounts/:id Upload CSV presets |
| MVP-024 | Cash ledger import dedup + ImportBatch | done | [features/import/cash-ledger-import-dedup.md](features/import/cash-ledger-import-dedup.md) | /accounts/:id Upload CSV dedup |
| MVP-025 | Import category suggest from description | done | [features/import/category-suggest-from-description.md](features/import/category-suggest-from-description.md) | /accounts/:id + /categories rules |
| FR-010 | Historical NBP FX rates | done | [features/market-fx/nbp-fx-history.md](features/market-fx/nbp-fx-history.md) | FxRateDaily + `npm run fx:sync` + `domain/fx.ts` |
| FR-031 | Crypto EOD sync on CRYPTO accounts | planned | [features/market-fx/crypto-eod-sync.md](features/market-fx/crypto-eod-sync.md) | MarketPricesStatus |
| MVP-021 | STOCK/ETF market data sync | done | [features/market-fx/stock-etf-market-sync.md](features/market-fx/stock-etf-market-sync.md) | Catalog + EOD for watchlist (not holdings) |
| FR-039 | Markets watchlist | done | [features/market-fx/markets-watchlist.md](features/market-fx/markets-watchlist.md) | `/markets` favorites |
| FR-015 | Category tree CRUD | done | [features/budgets-categories/category-tree.md](features/budgets-categories/category-tree.md) | /categories |
| MVP-016 | Categories CSV export and merge import | done | [features/budgets-categories/categories-csv-export-import.md](features/budgets-categories/categories-csv-export-import.md) | /categories Download/Upload CSV |
| MVP-017 | Transfer category group (TRANSFER ledgerType) | done | [features/budgets-categories/transfer-categories.md](features/budgets-categories/transfer-categories.md) | /categories Transfers + /transfers category |
| MVP-018 | Cash transaction tags | done | [features/budgets-categories/cash-transaction-tags.md](features/budgets-categories/cash-transaction-tags.md) | /tags + ledger Tags |
| FR-017 | Monthly budgets vs spend | planned | [features/budgets-categories/monthly-budgets.md](features/budgets-categories/monthly-budgets.md) | /budgets |
| FR-034 | Auto-categorization rules | planned | [features/budgets-categories/categorization-rules.md](features/budgets-categories/categorization-rules.md) | /categories |
| FR-024 | Income events CRUD | planned | [features/income-liabilities/income-events.md](features/income-liabilities/income-events.md) | /income-events |
| FR-029 | Liabilities and net-worth impact | planned | [features/income-liabilities/liabilities.md](features/income-liabilities/liabilities.md) | /liabilities |
| FR-033 | Coupon schedules and record-income | planned | [features/income-liabilities/coupon-schedules.md](features/income-liabilities/coupon-schedules.md) | /income-events |
| FR-030 | Property rental and maintenance cash flows | planned | [features/property/property-cash-flows.md](features/property/property-cash-flows.md) | REAL_ESTATE account |
| FR-044 | Property sales and rental tax method | planned | [features/property/property-sales.md](features/property/property-sales.md) | REAL_ESTATE account + tax |
| MVP-030 | Manual asset valuation timeline | planned | [features/property/asset-valuations.md](features/property/asset-valuations.md) | Revalue account types |
| FR-022 | PIT-38 FIFO tax report | done | [features/tax/pit38-tax-report.md](features/tax/pit38-tax-report.md) | /tax/:year |
| FR-023 | Tax report sell-row and instrument detail | done | [features/tax/tax-report-detail-rows.md](features/tax/tax-report-detail-rows.md) | Tax report tables |
| FR-025 | Derivatives notice on tax report | planned | [features/tax/derivatives-notice.md](features/tax/derivatives-notice.md) | Tax report section |
| FR-026 | Rental PIT-36 helper section | planned | [features/tax/rental-pit36-helper.md](features/tax/rental-pit36-helper.md) | Tax report |
| FR-027 | Belka on interest and coupons | done | [features/tax/belka-interest.md](features/tax/belka-interest.md) | /tax/:year Belka section |
| FR-028 | PIT/ZG foreign income helper | planned | [features/tax/pit-zg-helper.md](features/tax/pit-zg-helper.md) | Tax report |
| MVP-060 | IKE/IKZE/PPK tax wrappers | planned | [features/tax/tax-wrappers.md](features/tax/tax-wrappers.md) | PIT-38 exclusions (Phase 1 lite); settings later |
| FR-040 | Corporate actions and stock splits | planned | [features/tax/corporate-actions.md](features/tax/corporate-actions.md) | Tax settings / holding split |
| FR-041 | Position transfers between brokerages | planned | [features/tax/position-transfers.md](features/tax/position-transfers.md) | Tax settings |
| FR-042 | Tax loss carryforward register | done | [features/tax/loss-carryforward.md](features/tax/loss-carryforward.md) | /tax/:year + PIT-38 totals |
| FR-043 | Crypto PIT scale section and export | planned | [features/tax/crypto-pit-export.md](features/tax/crypto-pit-export.md) | Tax overview + export |
| FR-045 | Tax calendar and filing checklist | planned | [features/tax/tax-calendar.md](features/tax/tax-calendar.md) | /tax/calendar |
| FR-046 | Consolidated tax overview | planned | [features/tax/tax-overview.md](features/tax/tax-overview.md) | /tax/:year/overview |
| FR-048 | Tax snapshot correction warning | planned | [features/tax/tax-snapshot-warning.md](features/tax/tax-snapshot-warning.md) | Tax calendar/overview |
| FR-050 | Pre-sell tax impact simulator | done | [features/tax/pre-sell-simulator.md](features/tax/pre-sell-simulator.md) | BrokerageHoldingsPanel Estimate tax |
| FR-035 | Account sync settings (stub) | planned | [features/automation-export/account-sync-stub.md](features/automation-export/account-sync-stub.md) | /settings |
| FR-036 | PSD2 bank connection (stub) | planned | [features/automation-export/psd2-bank-stub.md](features/automation-export/psd2-bank-stub.md) | /settings |
| MVP-040 | Real PSD2 bank transaction sync | planned | [features/automation-export/real-psd2-sync.md](features/automation-export/real-psd2-sync.md) | /settings |
| FR-049 | Document attachments metadata only | planned | [features/automation-export/document-attachments-metadata.md](features/automation-export/document-attachments-metadata.md) | /settings |
| NFR-002 | Full user JSON data export | planned | [features/automation-export/full-json-export.md](features/automation-export/full-json-export.md) | /settings |
| NFR-003 | Financial edit audit trail | planned | [features/automation-export/audit-trail.md](features/automation-export/audit-trail.md) | /settings |
| MVP-050 | Health check with DB ping | done | [features/ops/health-endpoint.md](features/ops/health-endpoint.md) | GET /api/health |
| MVP-051 | Private deploy: create-user and backup | done | [features/ops/private-deploy-tooling.md](features/ops/private-deploy-tooling.md) | CLI |
| MVP-052 | Production auth rate limits | done | [features/ops/prod-rate-limits.md](features/ops/prod-rate-limits.md) | app.ts (prod) |

## By domain

### auth

- **done** [MVP-001 Login and register with JWT](features/auth/login-register-jwt.md)
- **done** [MVP-002 Profile, email, and password settings](features/auth/profile-email-password.md)
- **planned** [MVP-003 Self-service password reset](features/auth/password-reset-api.md)
- **done** [MVP-004 JWT in HttpOnly cookie](features/auth/jwt-httponly-cookie.md)

### accounts

- **done** [FR-006 Extended account types](features/accounts/extended-account-types.md)
- **done** [FR-012 Accounts list with type filter](features/accounts/accounts-list-filter.md)
- **done** [MVP-026 Polish retail treasury bond positions](features/accounts/treasury-bond-positions.md)
- **planned** [FR-032 Precious metal grams on account](features/accounts/precious-metal-grams.md)
- **planned** [MVP-010 Manual revalue and account detail](features/accounts/account-detail-revalue.md)

### cash-transfers

- **done** [FR-011 Internal cash transfers with FX suggestion](features/cash-transfers/internal-cash-transfers.md)
- **done** [FR-018 Transaction categories and splits](features/cash-transfers/transaction-categories-splits.md)
- **done** [MVP-011 Cash ledger transaction types](features/cash-transfers/cash-ledger-types.md)
- **done** [MVP-013 Cash ledger CSV export](features/cash-transfers/cash-ledger-csv-export.md)
- **done** [MVP-014 Cash ledger CSV import](features/cash-transfers/cash-ledger-csv-import.md)
- **done** [MVP-015 Transfers CSV export and mapped import](features/cash-transfers/transfers-csv-export-import.md)

### holdings-trades

- **done** [FR-007 Asset trades with commission and settlementDate](features/holdings-trades/asset-trades-commission.md) (brokerage BUY/SELL + cash legs; settlementDate stored)
- **planned** [FR-009 Instrument price chart and manual valuations](features/holdings-trades/instrument-price-chart.md)
- **done** [FR-014 Account-scoped holding detail](features/holdings-trades/holding-detail.md) (holdings on account detail; deep asset page later)
- **done** [MVP-012 FIFO realized P&L on closed lots](features/holdings-trades/fifo-realized-pnl.md) (domain FIFO; surface KPIs later)

### import

- **planned** [FR-019 Bank and broker CSV import](features/import/csv-import-bank-broker.md)
- **planned** [FR-047 Import presets catalog](features/import/import-presets.md)
- **planned** [MVP-020 Import preset column mapping UI wired to import](features/import/preset-column-mapping-ui.md)
- **done** [MVP-022 Generic CSV column map on account](features/import/generic-csv-column-map.md)
- **done** [MVP-023 Account CSV import column presets](features/import/account-csv-import-presets.md)
- **done** [MVP-024 Cash ledger import dedup + ImportBatch](features/import/cash-ledger-import-dedup.md)
- **done** [MVP-025 Import category suggest from description](features/import/category-suggest-from-description.md)

### market-fx

- **done** [FR-010 Historical NBP FX rates](features/market-fx/nbp-fx-history.md)
- **planned** [FR-031 Crypto EOD sync on CRYPTO accounts](features/market-fx/crypto-eod-sync.md)
- **done** [MVP-021 STOCK/ETF market data sync](features/market-fx/stock-etf-market-sync.md) (watchlist EOD; holdings later)
- **done** [FR-039 Markets watchlist](features/market-fx/markets-watchlist.md)

### dashboard-stats

- **planned** [FR-001 Value-weighted average holding return](features/dashboard-stats/average-holding-return.md)
- **done** [FR-002 Net worth with five asset buckets](features/dashboard-stats/net-worth-buckets.md)
- **done** [FR-003 Statistics period cashflow summary](features/dashboard-stats/statistics-period-summary.md)
- **done** [FR-004 Cashflow history chart](features/dashboard-stats/cashflow-history-chart.md)
- **done** [FR-005 Rolling 12-month cashflow averages](features/dashboard-stats/rolling-12m-cashflow.md)
- **planned** [FR-008 Cross-account portfolio with bucket filters](features/dashboard-stats/portfolio-bucket-filters.md)
- **done** [FR-016 Category spend breakdown](features/dashboard-stats/category-spend-breakdown.md)
- **planned** [FR-037 Budget threshold alerts on dashboard](features/dashboard-stats/budget-alerts-banner.md)
- **done** [FR-038 Dashboard reporting-currency net-worth rollup](features/dashboard-stats/pln-net-worth-rollup.md)

### budgets-categories

- **done** [FR-015 Category tree CRUD](features/budgets-categories/category-tree.md)
- **done** [MVP-016 Categories CSV export and merge import](features/budgets-categories/categories-csv-export-import.md)
- **done** [MVP-017 Transfer category group (TRANSFER ledgerType)](features/budgets-categories/transfer-categories.md)
- **done** [MVP-018 Cash transaction tags](features/budgets-categories/cash-transaction-tags.md)
- **planned** [FR-017 Monthly budgets vs spend](features/budgets-categories/monthly-budgets.md)
- **planned** [FR-034 Auto-categorization rules](features/budgets-categories/categorization-rules.md)

### income-liabilities

- **planned** [FR-024 Income events CRUD](features/income-liabilities/income-events.md)
- **planned** [FR-029 Liabilities and net-worth impact](features/income-liabilities/liabilities.md)
- **planned** [FR-033 Coupon schedules and record-income](features/income-liabilities/coupon-schedules.md)

### property

- **planned** [FR-030 Property rental and maintenance cash flows](features/property/property-cash-flows.md)
- **planned** [FR-044 Property sales and rental tax method](features/property/property-sales.md)
- **planned** [MVP-030 Manual asset valuation timeline](features/property/asset-valuations.md)

### tax

- **done** [FR-022 PIT-38 FIFO tax report](features/tax/pit38-tax-report.md)
- **done** [FR-023 Tax report sell-row and instrument detail](features/tax/tax-report-detail-rows.md)
- **planned** [FR-025 Derivatives notice on tax report](features/tax/derivatives-notice.md)
- **planned** [FR-026 Rental PIT-36 helper section](features/tax/rental-pit36-helper.md)
- **done** [FR-027 Belka on interest and coupons](features/tax/belka-interest.md)
- **planned** [FR-028 PIT/ZG foreign income helper](features/tax/pit-zg-helper.md)
- **planned** [MVP-060 IKE/IKZE/PPK tax wrappers](features/tax/tax-wrappers.md)
- **planned** [FR-040 Corporate actions and stock splits](features/tax/corporate-actions.md)
- **planned** [FR-041 Position transfers between brokerages](features/tax/position-transfers.md)
- **done** [FR-042 Tax loss carryforward register](features/tax/loss-carryforward.md)
- **planned** [FR-043 Crypto PIT scale section and export](features/tax/crypto-pit-export.md)
- **planned** [FR-045 Tax calendar and filing checklist](features/tax/tax-calendar.md)
- **planned** [FR-046 Consolidated tax overview](features/tax/tax-overview.md)
- **planned** [FR-048 Tax snapshot correction warning](features/tax/tax-snapshot-warning.md)
- **done** [FR-050 Pre-sell tax impact simulator](features/tax/pre-sell-simulator.md)

### automation-export

- **planned** [FR-035 Account sync settings (stub)](features/automation-export/account-sync-stub.md)
- **planned** [FR-036 PSD2 bank connection (stub)](features/automation-export/psd2-bank-stub.md)
- **planned** [MVP-040 Real PSD2 bank transaction sync](features/automation-export/real-psd2-sync.md)
- **planned** [FR-049 Document attachments metadata only](features/automation-export/document-attachments-metadata.md)
- **planned** [NFR-002 Full user JSON data export](features/automation-export/full-json-export.md)
- **planned** [NFR-003 Financial edit audit trail](features/automation-export/audit-trail.md)

### ops

- **done** [MVP-050 Health check with DB ping](features/ops/health-endpoint.md)
- **done** [MVP-051 Private deploy: create-user and backup](features/ops/private-deploy-tooling.md)
- **done** [MVP-052 Production auth and import rate limits](features/ops/prod-rate-limits.md)
