---
diataxis: reference
use_when: Look up REST routes
audience: both
related_code:
  - backend/src/app.ts
  - backend/src/routes/authRoutes.ts
  - backend/src/routes/accountsRoutes.ts
  - backend/src/routes/categoriesRoutes.ts
  - backend/src/routes/cashTransactionsRoutes.ts
  - backend/src/routes/cashImportRoutes.ts
  - backend/src/routes/transfersRoutes.ts
  - backend/src/routes/statisticsRoutes.ts
  - backend/src/routes/mountRouters.ts
---

# API reference

Hub: [docs/README.md](../README.md).

## Soft row caps

Hobby-scale guardrails in `backend/src/domain/rowCaps.ts` (and month-list caps on cash/transfer list). Exceeding a cap returns **`400`** with a clear message (use a narrower window or cursor mode where applicable):

| Cap | Value | Endpoints |
|-----|------:|-----------|
| `CSV_EXPORT_ROW_CAP` | 50_000 | `GET …/transactions/export`, `GET /api/transfers/export`, `GET /api/categories/export` |
| `BALANCE_HISTORY_TX_CAP` | 100_000 | `GET /api/accounts/:id/balance-history` (cash ledger scan) |
| `BALANCE_HISTORY_TRADE_CAP` | 100_000 | `GET /api/accounts/:id/balance-history` (asset-trade scan for holdings replay) |
| `NET_WORTH_HISTORY_TX_CAP` | 100_000 | `GET /api/statistics/net-worth-history` (cash ledger scan) |
| `NET_WORTH_HISTORY_TRADE_CAP` | 100_000 | `GET /api/statistics/net-worth-history` (asset-trade scan for holdings replay) |
| `STATS_PERIOD_ROW_CAP` | 50_000 | Statistics period loaders (`category-breakdown`, `period-summary`, `tag-breakdown`, `cashflow-history`, `cashflow-rolling-12m`) |
| `MONTH_LIST_CAP` | 2_000 | `GET …/transactions?month=…`, `GET /api/transfers?month=…` (omit `month` and use cursor pagination when over) |
| `IMPORT_FINGERPRINT_SCAN_LIMIT` | 50_000 | Cash ledger import fingerprint window (`…/transactions/import*`) — overflow → `400` |
| `TRANSFER_IMPORT_DEDUP_SCAN_LIMIT` | 50_000 | Transfer CSV import dedup window (`POST /api/transfers/import*`) — overflow → `400` |

## Health

| Method | Path | Auth | Notes |
|--------|------|------|-------|
| GET | `/api/health` | No | `{ ok, db }` — DB ping |

## App config

Global instance settings (not per-user).

| Method | Path | Auth | Notes |
|--------|------|------|-------|
| GET | `/api/app-config` | Bearer | Body `{ marketLiveApi: boolean }`. Missing DB row ⇒ `marketLiveApi: false` |
| PATCH | `/api/app-config` | Bearer | Body `{ marketLiveApi: boolean }`. Enables/disables HTTP soft fetches (quotes on add, history backfill). CLI sync unaffected |

## Auth

Protected routes accept an **HttpOnly session cookie** (SPA) or `Authorization: Bearer <jwt>` (tests/scripts). Cookie: `HttpOnly; SameSite=Lax; Path=/`; `Secure` + name `__Host-fd_token` when HTTPS/production, else `fd_token`. Max-Age aligned with JWT (7d).

| Method | Path | Auth | Notes |
|--------|------|------|-------|
| GET | `/api/auth/config` | No | `{ allowRegister }` |
| POST | `/api/auth/register` | No | Body: email, username, password. Creates an empty user (no default categories/tags). Sets session cookie; body `{ user }` (no `token`). 403 if registration disabled. Duplicate email or username (any case) → `409` |
| POST | `/api/auth/login` | No | Body: login (email or username) or email + password. Username match is case-insensitive. Sets session cookie; body `{ user }` |
| POST | `/api/auth/logout` | No | Clears session cookie. `204` |
| GET | `/api/auth/me` | Cookie/Bearer | Current user. Missing or revoked token → `401` |
| PATCH | `/api/auth/profile` | Cookie/Bearer | Body: username. Duplicate username → `409` |
| PATCH | `/api/auth/password` | Cookie/Bearer | Body: currentPassword, newPassword. Wrong current password → `400` (session stays). Success increments `tokenVersion`, re-issues cookie, older JWTs get `401` |
| PATCH | `/api/auth/email` | Cookie/Bearer | Body: email, currentPassword. Wrong current password → `400`. Duplicate email → `409` |

Password minimum length: 8. JWT expiry: 7 days (HS256). Account `name` is at most 100 characters. Account and cash-transaction `description` are at most 500 characters.

In production, login, register, password, and email changes share one rate limit (see [environment.md](environment.md)).

## Accounts

User-scoped. Cross-user access returns `404`. Create accepts allow-listed `accountType` values (`accountType` omitted/blank → `BANK`).

| Method | Path | Auth | Notes |
|--------|------|------|-------|
| GET | `/api/accounts` | Bearer | List own accounts (newest first); includes `cashBalance`, `holdingsValue` (equity MTM or treasury bond gross), `totalEquity` (= cash + holdingsValue), `totalBalance` (cash alias) |
| POST | `/api/accounts` | Bearer | Body: `name`; optional `currency` (`PLN`\|`EUR`\|`USD`, default PLN), `openingBalance` (major units, at most 2 decimal places; negative allowed — use for credit-card debt), `openingCashAsOf`, `description`, `accountType` (`BANK`, `BROKERAGE`, `CRYPTO`, `PRECIOUS_METAL`, `REAL_ESTATE`, `CREDIT_CARD`, `IKE`, `IKZE`, `TREASURY_BONDS`, `OTHER`, `MANUAL`). Sets `cashBalance = openingBalance`. Balances are stored as integer cents and returned as major-unit numbers. Unsupported currency → `400`. 201 |
| GET | `/api/accounts/:id` | Bearer | One owned account (same equity fields as list) |
| GET | `/api/accounts/:id/balance-history` | Bearer | End-of-month **cash** (opening + ledger incl. `TRANSFER_*`/`ASSET_*`), **holdings MTM** (open qty × collapsed close as-of month-end) **plus bond gross** when present, and **totalEquity** (= cash + holdingsValue). Months ending before `openingCashAsOf ?? oldest ledger occurredAt ?? createdAt` have cash `0` (holdings may still be non-zero). Query: optional `month` (YYYY-MM, default current UTC month), `months` (`6`/`12`/`24`, default `12`). Response: `{ accountId, currency, monthCount, series: [{ month, balance, cashBalance, holdingsValue, totalEquity }] }` (`balance` aliases `cashBalance`). Soft-capped at `BALANCE_HISTORY_TX_CAP` ledger rows → `400`. |
| PATCH | `/api/accounts/:id` | Bearer | Body: optional `name`, `currency` (`PLN`\|`EUR`\|`USD`), `description` (no balance or `accountType` edits). Changing `currency` returns `409` when the account has any cash transaction; the same code is allowed. Invalid currency is `400`. |
| DELETE | `/api/accounts/:id` | Bearer | 204; `409` when the account appears in any `CashTransfer` (delete transfers first), has any `AssetTrade` (reverse/delete trades first), has any `MetalPosition` (delete metal positions first), or has any `BondPosition` (delete bond positions first) |

Duplicate name for the same user → `400`. Unknown `accountType` → `400`.

## Categories

User-scoped nested tree (`parentId`). Flat list responses include `id`, `name`, `parentId`, `ledgerType` (`INCOME` \| `EXPENSE`), `createdAt`. Sibling name uniqueness is case-insensitive and stored as `nameKey` (`{parentId or 0}:{lowercase name}`). Children inherit `ledgerType` from the parent; root create requires `ledgerType`. Rename and same-type reparent run in one transaction; cross-type reparent or changing `ledgerType` → `400`. Delete with children → `409`.

| Method | Path | Auth | Notes |
|--------|------|------|-------|
| GET | `/api/categories` | Bearer | Flat list, name ascending |
| GET | `/api/categories/export` | Bearer | CSV download; header `path,ledgerType`; full tree paths (`Food/Groceries`); parents before children; empty tree = header only. Soft-capped at `CSV_EXPORT_ROW_CAP` → `400` when exceeded. |
| POST | `/api/categories/import/preview` | Bearer | Body `{ csv }`. `200 { rowCount, existing, toCreate, rows: [{ path, ledgerType, status: "exists"\|"create" }] }`. Same path with different owned `ledgerType` → `400` |
| POST | `/api/categories/import` | Bearer | Body `{ csv }`. Merge only: skip exact path+ledgerType matches, create missing (parents first); `201 { created, skipped }`; no deletes |
| POST | `/api/categories` | Bearer | Body: `name`; optional `parentId`; `ledgerType` (`INCOME`\|`EXPENSE`\|`TRANSFER`) required when `parentId` is null/omitted. 201 |
| PATCH | `/api/categories/:id` | Bearer | Body: optional `name`, `parentId` (`null` = root). Cycle / cross-type reparent → 400 |
| DELETE | `/api/categories/:id` | Bearer | 409 if children; else 204 (`CashTransaction.categoryId` → null) |

Unknown / other-user category or parent → `404`.

## Tags

User-scoped flat labels (`Tag`). Responses include `id`, `name`, `createdAt`. Name uniqueness is case-insensitive via `nameKey`. Delete cascades `CashTransactionTag` joins; cash rows remain. Tags are not included in ledger/transfers CSV; period tag totals use `GET /api/statistics/tag-breakdown`.

| Method | Path | Auth | Notes |
|--------|------|------|-------|
| GET | `/api/tags` | Bearer | List own tags, name ascending |
| POST | `/api/tags` | Bearer | Body `{ name }`. 201 |
| PATCH | `/api/tags/:id` | Bearer | Body `{ name }`. 200 |
| DELETE | `/api/tags/:id` | Bearer | 204 (join cascade) |

Unknown / other-user tag → `404`. Duplicate name → `400`.

## Shared cost pools

User-scoped settlement pools (`SharedPool`), separate from monthly budgets. JSON money is major units. Other-user ids → `404`. Manual contributions do not post ledger rows and do not change `cashBalance`. Detail `GET` includes rules, members, matched `EXPENSE` lines, contributions, and `summary` (`settlementReady`, per-person `paid` / `share` / `net`, `settlements`). When any included amount cannot be converted, `settlementReady` is false and those totals are null. See [shared-cost-pools.md](../how-to/shared-cost-pools.md).

| Method | Path | Auth | Notes |
|--------|------|------|-------|
| GET | `/api/shared-people` | Bearer | Own people, name ascending |
| POST | `/api/shared-people` | Bearer | Body `{ name }`. 201. Duplicate name → `400` |
| PATCH | `/api/shared-people/:id` | Bearer | Body `{ name }` |
| DELETE | `/api/shared-people/:id` | Bearer | 204. `409` if the person is in a pool or has a contribution |
| GET | `/api/shared-pools` | Bearer | List with `total`, `yourNet`, `settlementReady` |
| POST | `/api/shared-pools` | Bearer | Body: `name`, `currency`; optional `shareMode` (`EQUAL`\|`WEIGHTS`), `ownerWeight`, `startsOn`, `endsOn`, `notes`, `members` (`{ personId, weight? }`), `rules` (`{ kind: "CATEGORY", categoryId }` or `{ kind: "TAG", tagId }`). 201 detail |
| GET | `/api/shared-pools/:id` | Bearer | Detail + summary |
| PATCH | `/api/shared-pools/:id` | Bearer | Same fields as create; omitted `members` / `rules` are left as-is. Replacing `members` while a removed person still has payments → `409` |
| DELETE | `/api/shared-pools/:id` | Bearer | 204 |
| POST | `/api/shared-pools/:id/contributions` | Bearer | Body `{ personId: number\|null, amount, occurredAt, currency?, note? }`. `personId` null is the owner. 201 |
| PATCH | `/api/shared-pools/:id/contributions/:contributionId` | Bearer | Same body as create |
| DELETE | `/api/shared-pools/:id/contributions/:contributionId` | Bearer | 204 |
| PUT | `/api/shared-pools/:id/transactions/:txId` | Bearer | Body `{ excluded?: boolean, amount?: number\|null }`. Transaction must be an owned `EXPENSE` that matches the pool. `amount` is in the account currency and cannot exceed the transaction |
| DELETE | `/api/shared-pools/:id/transactions/:txId` | Bearer | 204. Removes the override |

## Category description rules

User-scoped contains-rules for cash CSV import suggestions (`INCOME`/`EXPENSE` only). Pattern is normalized (trim, collapse whitespace, lowercase) and must be non-empty ≤ 120 characters. Category must be owned and match `ledgerType`. Duplicate `(ledgerType, patternKey)` → `400`.

| Method | Path | Auth | Notes |
|--------|------|------|-------|
| GET | `/api/category-description-rules` | Bearer | List own rules |
| POST | `/api/category-description-rules` | Bearer | Body `{ pattern, ledgerType, categoryId }`. 201 |
| PATCH | `/api/category-description-rules/:id` | Bearer | Body: optional `pattern`, `ledgerType`, `categoryId`. 200 |
| DELETE | `/api/category-description-rules/:id` | Bearer | 204 |

Unknown / other-user rule → `404`.

## Cash transactions

Nested under an owned account. Cross-user or unknown account → `404`. `amount` must be positive, with at most 2 decimal places (stored as integer cents; JSON stays a major-unit number). User create/update `type` is `INCOME` or `EXPENSE` (case-normalized). Transfer legs (`TRANSFER_IN` / `TRANSFER_OUT`) appear in list/export with `transferId` set; PATCH/DELETE on those rows → `400` (“edit or delete via /api/transfers”). Create, update, and delete of user cash rows adjust `Account.cashBalance` atomically. No `balanceAfter`. Optional `categoryId` must belong to the same user and match the expected category group for the row type (`INCOME`/`EXPENSE` equal type; `TRANSFER_IN`/`TRANSFER_OUT` → `TRANSFER`) (else `400`). Optional `tagIds` (`number[]`, empty = none) must be owned tags; replace-on-write for create/PATCH when provided. Transfer legs always return `tagIds: []`. `occurredAt` is an absolute instant; month statistics bucket it in UTC. CSV import skips `TRANSFER_*` rows (reported in `skippedTransfers`); restore transfers via `/api/transfers`. CSV does not include tags.

| Method | Path | Auth | Notes |
|--------|------|------|-------|
| GET | `/api/accounts/:accountId/transactions` | Bearer | List for account (`occurredAt` desc, then `id` desc); includes `categoryId`, `tagIds`, `transferId`, `sourceCountry`. Response `{ items, nextCursor }`. Query: `month=YYYY-MM` (UTC month window, `nextCursor` null; max 2000 rows else `400`) **or** cursor page `limit` (default 100, max 200) + optional `cursor` (opaque). Do not combine `month` and `cursor`. |
| GET | `/api/accounts/:accountId/transactions/export` | Bearer | CSV download (`text/csv; charset=utf-8`); header `id,type,amount,currency,occurredAt,description,categoryPath,createdAt`; `categoryPath` is the full tree path (`Food/Groceries`, `/` and `\` escaped in segment names); rows oldest→newest (includes `TRANSFER_*` legs, usually without path); empty ledger = header only; `Content-Disposition: attachment; filename="account-{id}-cash.csv"`. Soft-capped at `CSV_EXPORT_ROW_CAP` → `400` when exceeded. |
| POST | `/api/accounts/:accountId/transactions/import/preview` | Bearer | Body `{ csv: string }`. Validates CSV (current `categoryPath` header, or legacy `categoryId,categoryName` from older exports). Legacy rows: owned `categoryId` with matching `ledgerType` → full tree path; else `categoryName` as a single path segment. Dedupes vs existing account INCOME/EXPENSE (UTC day + type + amount minor + normalized description); intra-file dups after the first are skipped. `200 { rowCount, categories, descriptionSuggestions: [{ description, descriptionKey, ledgerType, rowCount, suggestedCategoryId, suggestionSource: "rule"\|"history"\|null }], skipped, skippedTransfers, duplicateCount, skippedDuplicates }` — `descriptionSuggestions` for non-path rows with non-empty description (rules beat user-wide history); `rowCount`/`categories` cover non-duplicate importable rows only; `TRANSFER_*` in `skippedTransfers`. |
| POST | `/api/accounts/:accountId/transactions/import` | Bearer | Body `{ csv, categoryMappings, descriptionMappings? }` — path mappings for categories used by **non-duplicate** rows; `descriptionMappings` (`map`\|`none`) required when preview had description suggestions (each key once). Path resolve first, then description map on remaining. `map` upserts exact description rule. Creates new rows only; writes `ImportBatch` (`source: ledger_csv`). `201 { created, createdCategories, skipped, skippedTransfers, duplicateCount, skippedDuplicates }`; `400 { error, details }` |
| POST | `/api/accounts/:accountId/transactions/import/columns/preview` | Bearer | Body `{ csv }`. Auto-detects `,` / `;` / tab. `200 { delimiter, headers, sampleRows (≤5), suggestedMapping: { occurredAt, amount, description, type, categoryPath, amountSignMode }, matchingPresetId }` — `matchingPresetId` is the first owned account preset whose mapped header names all appear in this CSV (else `null`). |
| POST | `/api/accounts/:accountId/transactions/import/columns/apply` | Bearer | Body `{ csv, columnMapping: { occurredAt, amount, description?, type?, categoryPath?, amountSignMode? } }`. Column refs: 0-based index or header name. `amountSignMode` required when `type` unmapped. Normalizes to drafts then same shape as fixed-header import preview (incl. `descriptionSuggestions`, `duplicateCount` / `skippedDuplicates`). `400` on bad mapping/rows. |
| POST | `/api/accounts/:accountId/transactions/import/columns/commit` | Bearer | Body `{ csv, columnMapping, categoryMappings, descriptionMappings? }` — same dedup + mapping rules as fixed-header import; `ImportBatch` with `source: columns_csv`. `201 { created, createdCategories, skipped, skippedTransfers, duplicateCount, skippedDuplicates }`. |
| GET | `/api/accounts/:accountId/import-presets` | Bearer | List account-scoped CSV column presets. `200 [{ id, accountId, name, mapping: { occurredAt, amount, … header names }, createdAt, updatedAt }]` |
| POST | `/api/accounts/:accountId/import-presets` | Bearer | Body `{ name, headers, columnMapping }` — resolves indices/names against `headers`, stores **header names** only. Unique name per account (case-insensitive). `201` preset payload |
| PATCH | `/api/accounts/:accountId/import-presets/:id` | Bearer | Body `{ name? }` and/or `{ headers, columnMapping }` (mapping update requires `headers`). `200` preset |
| DELETE | `/api/accounts/:accountId/import-presets/:id` | Bearer | `204` |
| POST | `/api/accounts/:accountId/transactions` | Bearer | Body: `type`, `amount`; optional `occurredAt` (ISO instant, default now), `description`, `categoryId`, `tagIds`, `sourceCountry` (ISO-2; stored only for `INCOME`). 201 |
| PATCH | `/api/accounts/:accountId/transactions/:id` | Bearer | Body: optional `type`, `amount`, `occurredAt`, `description`, `categoryId`, `tagIds`, `sourceCountry`. At least one field. Adjusts `cashBalance` by the signed difference. Non-`INCOME` clears `sourceCountry`. Transfer / asset-trade legs → 400. 200 |
| DELETE | `/api/accounts/:accountId/transactions/:id` | Bearer | Must match account; reverses balance. Transfer / asset-trade legs → 400. 204 |
| GET | `/api/accounts/:accountId/holdings` | Bearer | Open holdings + last close + `marketValue` / `holdingsValue` (account currency) plus FIFO `costBasis`, `averageCost`, `unrealizedPnl` (`marketValue − costBasis`, null without a quote). 404 if not owned. |
| GET | `/api/accounts/:accountId/asset-trades` | Bearer | List trades (`occurredAt` desc). Response `{ items, nextCursor }`. Query: `month=YYYY-MM` **or** cursor `limit`/`cursor` (same rules as cash ledger). |
| POST | `/api/accounts/:accountId/asset-trades` | Bearer | Body: `instrumentId`, `side` (`BUY`\|`SELL`), `quantity`, `unitPrice`; optional `commission` (≥0), `occurredAt`, `settlementDate`, `notes`. Account types `BROKERAGE`/`IKE`/`IKZE` only. Instrument currency must equal account currency. BUY requires sufficient cash; SELL requires sufficient open qty (FIFO). Creates `ASSET_*` cash leg + lots. 201 |
| DELETE | `/api/accounts/:accountId/asset-trades/:id` | Bearer | Reverse trade (cash + lots). BUY with closed qty → 400. 204 |
| GET | `/api/accounts/:accountId/corporate-actions` | Bearer | List corporate actions (`effectiveAt` desc). Owned brokerage-like accounts. |
| POST | `/api/accounts/:accountId/corporate-actions` | Bearer | Body: `kind` (`SPLIT`\|`MERGER_AUDIT`\|`SPINOFF_AUDIT`), `instrumentId`; optional `effectiveAt`, `notes`. SPLIT also requires `ratioNum`, `ratioDen` (positive ints). Scales open lots for SPLIT; audit kinds write event only. No cash / SELL. No reverse. 201 |
| GET | `/api/accounts/:accountId/position-transfers` | Bearer | List position transfers where account is from or to (`effectiveAt` desc). |
| POST | `/api/accounts/:accountId/position-transfers` | Bearer | Body: `toAccountId`, `instrumentId`, `quantity`; optional `effectiveAt`, `notes`. Both accounts owned `BROKERAGE`, same currency. FIFO-moves open qty; no cash / SELL. No reverse. 201 |
| GET | `/api/accounts/:accountId/bond-positions` | Bearer | List Polish retail SP bond lots + per-row `valuation` (nominal, accrued, gross, earlyExitFee, costBasis, capitalGainsTaxEstimate, liquidationNet) and `totals` (nominalValue, grossValue, liquidationNet). `TREASURY_BONDS` + PLN only; else 400. 404 if not owned. |
| POST | `/api/accounts/:accountId/bond-positions` | Bearer | Create bond lot. Body: `seriesCode`, `quantity`, `unitPurchasePrice`, `purchasedAt`, `rateKind`, `currentAnnualRatePct`, `couponFrequency`, `periodStart`, `maturityDate`; optional `issuer` (default `SKARB_PANSTWA`), `unitNominal` (default 100), `earlyExitFeePerUnit` (default 1), `notes`. Account must be `TREASURY_BONDS` and `PLN`. 201 |
| PATCH | `/api/accounts/:accountId/bond-positions/:id` | Bearer | Update rate/qty/dates/fee/notes/series fields. 404 if missing. |
| DELETE | `/api/accounts/:accountId/bond-positions/:id` | Bearer | Delete lot. 204 |
| GET | `/api/accounts/:accountId/metal-positions` | Bearer | List investment bullion lots + `valuation` (fine mass, Yahoo USD/oz, gross/cost/uP&L in account ccy, `priceMissing`, `fxMissing`) and `totals` (includes `priceMissing` / `fxMissing`). `PRECIOUS_METAL` only; else 400. 404 if not owned. |
| POST | `/api/accounts/:accountId/metal-positions` | Bearer | Create lot. Body: `metal` (`GOLD`\|`SILVER`\|`PLATINUM`\|`PALLADIUM`), `form` (`BULLION_BAR`\|`INVESTMENT_COIN`), `quantity`, `unitMassGrams`, `purity` (0–1], `purchasedAt`, `unitCost`, `costCurrency` (`PLN`\|`EUR`\|`USD`); optional `notes`. 201 |
| PATCH | `/api/accounts/:accountId/metal-positions/:id` | Bearer | Update lot fields. 404 if missing. |
| DELETE | `/api/accounts/:accountId/metal-positions/:id` | Bearer | Delete lot. 204 |

## Tax (PIT-38)

Versioned ledger helper — see [tax-pl.md](../explanation/tax-pl.md). Year = calendar tax year. `BROKERAGE` sells only in taxable totals; `IKE`/`IKZE` listed under `exclusions`. Non-PLN: proceeds/fees at disposal D-1; **cost slices at each lot `openedAt` D-1**. Missing NBP mid → `400`. Totals include `carryforwardAppliedPln` and `carryforwardApplications[]` (computed; remaining not mutated). CSV columns include settlementDate, proceeds/cost PLN, fxAsOfYmd.

| Method | Path | Auth | Notes |
|--------|------|------|-------|
| GET | `/api/tax/:year/checklist` | Bearer | Default filing checklist merged with user toggles: `{ taxYear, items: [{ itemKey, label, done, updatedAt }] }`. |
| PATCH | `/api/tax/:year/checklist/:itemKey` | Bearer | Body `{ done: boolean }`. Keys: `gather_pit8c`\|`review_pit38`\|`file_return`. Upserts `TaxChecklistItem`. 200 |
| GET | `/api/tax/:year/overview` | Bearer | Query `mode=live\|frozen` (default live). Thin hub: `pit38` totals, `pit38Form` (część C/D/E field rows + `totalTaxDuePln`), `pitZg` / `cryptoPit` (each with `stale`/`frozenAt`), live `rental` + `wrappers`, empty `placeholders[]`. `mode=frozen` fails closed if PIT-38, PIT/ZG, or crypto freeze is missing → `404` (no silent live fallback). |
| GET | `/api/tax/:year/pit38` | Bearer | Query `mode=live\|frozen` (default live). Body: `rulesetVersion`, `disclaimer`, `totals`, `sells[]`, `exclusions[]`, `ratesUsed[]`, `carryforwardApplications[]`, `derivativesNotice` (`show`, `instruments[]` — informational FR-025), `stale`, `frozenAt`. Frozen without snapshot → `404`. |
| POST | `/api/tax/:year/pit38/freeze` | Bearer | Upsert `TaxYearSnapshot`; 201 with frozen report |
| GET | `/api/tax/:year/pit38.csv` | Bearer | CSV of taxable sell rows; query `mode` as above |
| GET | `/api/tax/:year/pit-zg` | Bearer | Query `mode=live\|frozen`. Foreign-source INCOME (`sourceCountry` set, ≠ `PL`), IKE/IKZE excluded. Body includes `stale`, `frozenAt`, `rulesetVersion`. NBP mid D-1 FX. Frozen without snapshot → `404`. |
| POST | `/api/tax/:year/pit-zg/freeze` | Bearer | Upsert `TaxYearSnapshot` `reportType=pit_zg`; 201 |
| GET | `/api/tax/:year/pit-zg.csv` | Bearer | CSV of PIT/ZG income rows; query `mode` as above |
| GET | `/api/tax/:year/crypto-pit` | Bearer | Query `mode`. CRYPTO-account FIFO sells; separate from PIT-38. |
| POST | `/api/tax/:year/crypto-pit/freeze` | Bearer | Upsert `reportType=crypto_pit`; 201 |
| GET | `/api/tax/:year/crypto-pit.csv` | Bearer | CSV; query `mode` |
| GET | `/api/tax/:year/rental` | Bearer | REAL_ESTATE cash income/expense helper |
| GET | `/api/tax/:year/rental.csv` | Bearer | CSV by account |
| GET | `/api/tax/wrapper-events` | Bearer | List IKE/IKZE contribution/withdrawal events |
| POST | `/api/tax/wrapper-events` | Bearer | Body `accountId`, `kind`, `amount`, `occurredAt`, optional `notes`. 201 |
| DELETE | `/api/tax/wrapper-events/:id` | Bearer | 204 |
| GET | `/api/tax/loss-carryforwards` | Bearer | List own `TaxLossCarryforward` rows |
| POST | `/api/tax/loss-carryforwards` | Bearer | Body: `originYear`, `originalAmountPln`, optional `remainingAmountPln`, `lumpSumTaxYear` (≤5M path election within 5y window), `notes`. One row per `(userId, originYear)` → `409` on duplicate. 201 |
| PATCH | `/api/tax/loss-carryforwards/:id` | Bearer | Update `originalAmountPln` / `remainingAmountPln` / `lumpSumTaxYear` / `notes`. Owned only. 200 |
| DELETE | `/api/tax/loss-carryforwards/:id` | Bearer | 204 |
| POST | `/api/tax/pre-sell-simulator` | Bearer | Body: `accountId`, `instrumentId`, `quantity`, `unitPrice`, optional `commission`, `occurredAt`, `settlementDate`. Owned `BROKERAGE` only. Dry-run FIFO; returns trade-ccy + PLN pnl and `incrementalTaxPln` (19% × max(0, pnlPln)). No writes. |

## Transfers

User-scoped internal cash transfers (`CashTransfer` header + two ledger legs). Cross-user or unknown account → `404`. Same currency: `amountTo` optional (defaults to `amountFrom`); mismatched values → `400`. Different currencies: `amountTo` required. Response includes major-unit `amountFrom` / `amountTo`, account currencies, and computed `fxRate` (`amountTo / amountFrom`). Create/update/delete run in one DB transaction and reverse/recreate legs as needed.

| Method | Path | Auth | Notes |
|--------|------|------|-------|
| GET | `/api/transfers` | Bearer | List own transfers (`occurredAt` desc, then `id` desc); includes optional `categoryId`. Same `{ items, nextCursor }` + `month` / `limit` / `cursor` as cash transactions list (month mode capped at 2000 → `400`). |
| GET | `/api/transfers/export` | Bearer | CSV download; header `id,occurredAt,fromAccount,fromCurrency,toAccount,toCurrency,amountFrom,amountTo,description,categoryPath,createdAt`; accounts by name (no DB ids); `categoryPath` is TRANSFER-tree path or empty; oldest→newest; empty = header only. Legacy header without `categoryPath` still accepted on import. Soft-capped at `CSV_EXPORT_ROW_CAP` → `400` when exceeded. |
| POST | `/api/transfers/import/preview` | Bearer | Body `{ csv, accountMappings? }`. Always `{ rowCount, accounts: [{ name, currency, rowCount, suggestedAccountId }] }` (exact name+currency suggestions). With complete `accountMappings`: also `rows: [{ row, occurredAt, fromAccountId, toAccountId, amountFrom, amountTo, description, duplicate }]` |
| POST | `/api/transfers/import` | Bearer | Body `{ csv, accountMappings: [{ name, currency, accountId }], skipRows?: number[] }`. Map-only (no account create); every used `(name, currency)` required; currency must match mapped account; optional `categoryPath` must resolve to an owned TRANSFER category (else `400`); all-or-nothing via `createTransfer`. Server re-checks ledger fingerprints inside the write transaction (client `skipRows` is advisory; duplicates are skipped even if omitted from `skipRows`). `201 { created, skipped }` (`skipped` = client skips + server duplicates). `400 { error }` |
| POST | `/api/transfers` | Bearer | Body: `fromAccountId`, `toAccountId`, `amountFrom`; optional `amountTo`, `occurredAt`, `description`, `categoryId` (owned `TRANSFER` category). Same account → 400. 201; both legs get the same `categoryId` |
| PATCH | `/api/transfers/:id` | Bearer | Body: any subset of create fields (incl. `categoryId`); validated on merged state. 200 |
| DELETE | `/api/transfers/:id` | Bearer | Reverses both legs and deletes header. 204 |

## Statistics

Period bounds are **UTC** `[start, end)` on `occurredAt`. Query `month=YYYY-MM` is the anchor; optional `period=month|quarter|year` (default `month`) expands to that calendar month, the quarter containing it, or the calendar year. Responses include `period` and a short `label` (`2026-03`, `2026 Q1`, `2026`). Cashflow income/expense/net still count only `INCOME` / `EXPENSE` ledger rows — transfer legs are ignored for those totals. Transfer volume and transfer-by-category use `CashTransfer.amountFrom` and are separate from net. Tag breakdown attributes the full cash amount to each attached tag (multi-tag double-counts) plus an untagged bucket. Account `balance-history` includes all ledger types (`TRANSFER_*` too). **Period summary, cashflow history, and rolling 12m** treat `currency` as a **reporting** currency (`PLN`|`EUR`|`USD`): they load **all** owned accounts’ `INCOME`/`EXPENSE` rows (transfer legs excluded from the cash-row cap) and convert each row with the NBP mid on or before that row’s `occurredAt` UTC day (PLN pivot), same fail-closed rules as net worth. Tag breakdown and category breakdown stay single-currency / unconverted. HTTP never calls NBP live. Missing required rates → actionable error (not a partial rollup). Unsupported account currencies → `400`. Missing/invalid `month` or `period` → `400`. Period loaders soft-capped at `STATS_PERIOD_ROW_CAP` cash rows and transfers → `400` when exceeded. Tag breakdown still requires `currency` as a 3-letter code (`^[A-Z]{3}$`); a currency the user does not hold returns zeros. History `months` must be `6`, `12`, or `24` when present (default `12`); the series ends at the last month of the selected period. Series is oldest → newest and zero-filled.

| Method | Path | Auth | Notes |
|--------|------|------|-------|
| GET | `/api/statistics/category-breakdown` | Bearer | Query: `month=YYYY-MM`, optional `period`. Body: `{ month, period, label, income[], expense[], transfer[] }` with rows `{ categoryId, categoryName, currency, total, count }` (per `(categoryId, currency)`; null category → `"Uncategorized"`). `transfer[]` from `CashTransfer` |
| GET | `/api/statistics/period-summary` | Bearer | Query: `month=YYYY-MM`, `currency=PLN\|EUR\|USD` (reporting), optional `period`. Body: `{ month, period, label, currency, income, expense, net, transfers }` — all-account INCOME/EXPENSE + transfer `amountFrom` converted via NBP mid on each `occurredAt` day; amounts rounded to 2 dp; `transfers` not part of `net` |
| GET | `/api/statistics/tag-breakdown` | Bearer | Query: `month=YYYY-MM`, `currency=XXX`, optional `period`. Body: `{ month, period, label, currency, income[], expense[], untagged: { income, expense, incomeCount, expenseCount } }` with tag rows `{ tagId, tagName, total, count }` |
| GET | `/api/statistics/cashflow-history` | Bearer | Query: `month=YYYY-MM`, `currency=PLN\|EUR\|USD` (reporting), optional `months` (6\|12\|24), optional `period`. Body: `{ currency, monthCount, series: [{ month, income, expense, net }] }` — all-account FX conversion per point (same mid rule as period-summary) |
| GET | `/api/statistics/net-worth` | Bearer | Query: `currency=PLN\|EUR\|USD` (reporting). Loads **all** owned accounts; contribution = `cashBalance` + holdings MTM (qty × latest collapsed close) **plus** treasury bond gross **plus** precious-metal Yahoo MTM (fine oz × futures USD/oz via NBP). Converts via NBP mid on or before today. Body: `{ currency, asOf, byBucket: { cash, stock, crypto, metal, real_estate, other }, liabilities, netWorth, ratesUsed: [{ currency, rateDate, mid }] }`. Buckets/liabilities after FX; amounts rounded to 2 dp. `CREDIT_CARD` debt → `liabilities`; overpayment → `cash`. `IKE`/`IKZE` → stock; `TREASURY_BONDS` → other (bond gross in equity); `PRECIOUS_METAL` → metal. Mortgage-style FR-029 liabilities still separate. |
| GET | `/api/statistics/net-worth-history` | Bearer | Query: optional `month=YYYY-MM` (default current UTC month; future → `400`), `currency=PLN\|EUR\|USD`, `months` (`6`\|`12`\|`24`). Reconstructs per-account end-of-month cash from opening + ledger, plus holdings MTM from trades/valuations as-of month-end (or today), plus bond gross valued as-of that bound. Converts with NBP mids. Body: `{ currency, monthCount, series: [{ month, asOf, netWorth }], ratesUsed }`. Soft-capped at `NET_WORTH_HISTORY_TX_CAP` → `400`. |
| GET | `/api/statistics/cashflow-rolling-12m` | Bearer | Query: `currency=PLN\|EUR\|USD` (reporting). Body: `{ currency, monthCount, fromMonth, toMonth, avgIncome, avgExpense, avgNet }` — all-account FX averages over last 12 complete UTC months (excludes current month) |
| GET | `/api/statistics/recent-activity` | Bearer | Query: optional `limit` (1–50, default 8). Newest cash `INCOME`/`EXPENSE` across owned accounts (excludes transfers/asset legs). Body: `{ items: [{ id, accountId, accountName, type, amount, currency, occurredAt, description, categoryId, categoryName }], uncategorizedCount }` |

## Markets (instruments + watchlist)

Default search is the **global allowlist** (seeded curated universe + user “Add to markets”). Full Twelve Data catalog is available via `scope=catalog`. Soft quote/history fetches from HTTP run only when `marketLiveApi` is true (Settings / `AppConfig`; default off). CLI `market:sync-*` always may call providers. `GET /api/watchlist` never calls providers.

| Method | Path | Auth | Notes |
|--------|------|------|-------|
| GET | `/api/instruments` | Bearer | Query: `q` (≥1 char), optional `assetClass=STOCK\|ETF\|INDEX`, `limit` (1–50, default 25), `scope=allowlist` (default) \| `catalog`. Body: `Instrument[]` including `allowlisted` |
| GET | `/api/instruments/:instrumentId/history` | Bearer | Query: either `months=3\|6\|12` (default 12, rolling window) or `year=YYYY` (UTC calendar year; current year ends today). **Cache-first:** returns persisted series immediately when the window has data (soft Yahoo fill may continue in background). Blocks on soft ~1y Yahoo backfill only when the window is empty and `marketLiveApi` allows it; never 500 on provider failure. Body: `{ instrument, currency, months, year, oldestYear, newestYear, from, to, series: [{ asOf, close }], backfilled, backfillMessage? }` — `months` is `null` in year mode; `year` is `null` in months mode; `oldestYear`/`newestYear` span stored closes for UI year paging. Collapse per day: `yahoo` > `twelve_data` > `stooq` > `oanor_gpw`. Unknown id → `404` |
| POST | `/api/instruments/allowlist` | Bearer | Body `{ instrumentId }`. Sets global `allowlisted=true` (idempotent `200`); soft quote fetch; unknown → `404` |
| GET | `/api/watchlist` | Bearer | Owned favorites with latest `InstrumentValuation` (any `source`). Body: `{ instrumentId, createdAt, instrument, lastClose, asOf }[]` |
| POST | `/api/watchlist` | Bearer | Body `{ instrumentId }`. Creates favorite; soft quote if stale. `201`; duplicate → `409`; unknown → `404` |
| DELETE | `/api/watchlist/:instrumentId` | Bearer | `204`; other user's / missing → `404` |
