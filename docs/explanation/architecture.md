---
diataxis: explanation
use_when: Auth, request flow, and where modules live
audience: both
related_docs:
  - docs/explanation/fullstack-practices.md
  - docs/meta/code-map.md
related_code:
  - backend/src/app.ts
  - backend/src/httpConfig.ts
  - backend/src/auth.ts
  - frontend/src/state/auth.tsx
---

# Architecture

Hub: [docs/README.md](../README.md).

Monorepo: Express API (`backend/`) + Vite React SPA (`frontend/`). SQLite via Prisma. **Baseline:** `User`, nested `Category` tree (empty until the user creates them), tags, user-scoped `Account` (allow-listed types), `CashTransaction` ledger, internal `CashTransfer`, CSV import (presets, dedup, description rules), and statistics. Product backlog: [mvp/CHECKLIST.md](../../mvp/CHECKLIST.md).

Local development: Vite (`:5173`) + API (`:4000`). Production Docker: one Express process serves `/api` and the Vite `dist` (SPA fallback for non-API routes).

## Request flow

```mermaid
sequenceDiagram
  participant Browser
  participant SPA as frontend_Vite
  participant API as backend_Express
  participant DB as SQLite_Prisma

  Browser->>SPA: UI action
  SPA->>API: fetch /api/... credentials include cookie
  API->>API: requireAuth sets userId
  API->>DB: Prisma User query
  API-->>SPA: JSON
```

| Layer | Entry | Role |
|-------|--------|------|
| Frontend | `frontend/src/api/client.ts` | `fetch` with `credentials: "include"` (HttpOnly JWT cookie); no token in `localStorage` |
| Auth helpers | `backend/src/auth.ts`, `authCookie.ts`, `authConfig.ts` | Password/JWT validation, cookie set/clear, `requireAuth`, register flag |
| HTTP | `backend/src/app.ts`, `httpConfig.ts` + `routes/mountRouters.ts` | Health, Helmet/CORS (`credentials: true`), cookie-parser, static SPA, rate limits, mounts all `/api` routers |
| Auth routes | `backend/src/routes/authRoutes.ts` | Register/login/logout/me/profile/email/password; register creates an empty user (no default categories/tags) |
| Accounts routes | `backend/src/routes/accountsRoutes.ts` | Account CRUD (user-scoped; type allow-list) |
| Categories routes | `backend/src/routes/categoriesRoutes.ts` | Nested category CRUD + CSV export/import |
| Tags routes | `backend/src/routes/tagsRoutes.ts` | Flat tag CRUD |
| Shared pools | `backend/src/routes/sharedPoolsRoutes.ts` | Shared cost pools: category/tag expense rules, off-ledger payments, equal or weighted settlement (`domain/sharedPools.ts`) |
| Cash tx routes | `backend/src/routes/cashTransactionsRoutes.ts` | Ledger CRUD + CSV export (month list capped at 2000) |
| Cash import routes | `backend/src/routes/cashImportRoutes.ts` | Thin HTTP; preview/persist in `domain/cashLedgerImportService.ts` |
| CSV import presets | `backend/src/routes/csvImportPresetsRoutes.ts` | Account-scoped column-map presets |
| Description rules | `backend/src/routes/categoryDescriptionRulesRoutes.ts` | Import description → category rules |
| Transfers routes | `backend/src/routes/transfersRoutes.ts` | Internal transfers CRUD + CSV import (month list capped at 2000; preview/commit in `domain/transfersImportService.ts` with commit-time re-dedup) |
| Statistics routes | `backend/src/routes/statisticsRoutes.ts` (+ `statisticsNetWorthRoutes.ts`, `statisticsSupport.ts`) | Category/tag breakdown, period summary, cashflow, FX net worth + history, rolling 12m (period loads soft-capped) |
| Errors | `routes/httpSupport.ts`, `lib/errors.ts` | Typed HTTP errors (incl. 409 conflict) |
| Markets routes | `backend/src/routes/marketsRoutes.ts` | Allowlist/catalog search, POST allowlist, watchlist CRUD (soft quote on add) |
| App config | `backend/src/routes/appConfigRoutes.ts` | Global `marketLiveApi` flag (instance-wide; any authenticated user may patch — private single-tenant deploy) |
| Asset trades / holdings | `backend/src/routes/assetTradesRoutes.ts` | Holdings MTM list; BUY/SELL + reverse on owned `BROKERAGE`/`IKE`/`IKZE` |
| Corporate actions | `backend/src/routes/corporateActionsRoutes.ts` | Stock splits + merger/spinoff audit on owned brokerage |
| Position transfers | `backend/src/routes/positionTransfersRoutes.ts` | Non-taxable FIFO lot moves between owned `BROKERAGE` accounts |
| Treasury bonds | `backend/src/routes/bondPositionsRoutes.ts` | Polish retail SP lots on `TREASURY_BONDS` + valuation |
| Precious metals | `backend/src/routes/metalPositionsRoutes.ts` | Bullion lots on `PRECIOUS_METAL` + Yahoo futures MTM |
| Tax | `backend/src/routes/taxRoutes.ts` (composes `taxRegisterRoutes.ts`; `taxSupport.ts`) | PIT-38 / overview / checklist / PIT-ZG / crypto / rental / carryforward / wrappers |
| Scripts | `backend/src/scripts/` | `createUser` (empty user), `backupDb`, `syncFxRates` (NBP EUR/USD), `syncMarketCatalog` (Twelve Data), `syncMarketQuotes` / `syncYahooHistory` / `syncYahooGaps` (Yahoo) |
| Seed | `backend/prisma/seed.ts`, `domain/seedDemo{Portfolio,FxRates,Markets,AssetTrades}.ts` | Demo user + wipe/rebuild sample portfolio, FX, markets, asset trades |
| FX | `domain/fx.ts`, `fxRates.ts`, `nbpClient.ts` | NBP mids in `FxRateDaily`; `convertMajor` via PLN pivot |
| Markets | `domain/instruments.ts`, `instrumentValuations.ts`, `marketData.ts`, `marketHistory.ts`, `marketUniverse.ts`, `yahooFinanceClient.ts`, `yahooHistory.ts`, `yahooGapSyncScheduler.ts`, `twelveDataClient.ts`, `oanorGpwClient.ts`, `stooqClient.ts`, `watchlist.ts` | Global TD catalog + curated allowlist; **Yahoo** valuations (quotes/history/gap-fill); TD/Oanor/Stooq clients dormant for valuations; user watchlist; CLIs for catalog, seed, Yahoo sync |
| Net worth | `domain/netWorth.ts`, `netWorthHistory.ts` | Current + monthly history; convert all owned PLN/EUR/USD accounts into the topbar reporting currency |
| Cashflow stats | `domain/cashflowStats.ts` | Period summary, history, rolling 12m; same reporting-currency FX model (mid on each `occurredAt` day) |

Money and FX conversion live in `domain/fx*.ts` / `nbpClient.ts` — not in route handlers or the UI. Net-worth and FX cashflow HTTP handlers only read persisted `FxRateDaily` rows (net worth: valuation date = today for current / month-end or today for history; cashflow: mid on or before each row’s `occurredAt` UTC day). Missing required mids fail closed. See [fullstack-practices.md](fullstack-practices.md).

**Shipped:** `Instrument` / `InstrumentValuation` / `WatchlistItem` + Markets CLIs; `Holding` / `Lot` / `LotClose` / `AssetTrade` with FIFO BUY/SELL and `ASSET_*` cash legs; MTM in net worth — [holdings-market-architecture.md](holdings-market-architecture.md), [brokerage-asset-trades.md](../how-to/brokerage-asset-trades.md).

**Single-tenant globals:** Catalog allowlist writes and `AppConfig.marketLiveApi` are instance-wide and not role-gated. Safe when registration is closed and users are trusted ([private-deploy.md](../how-to/private-deploy.md)); do not treat this as multi-tenant SaaS isolation.

## Auth

- Register/login issue a JWT (`signToken`, HS256, 7-day expiry) with `userId` + `tokenVersion`, set as an **HttpOnly** cookie (`SameSite=Lax; Path=/`; `Secure` + `__Host-fd_token` when HTTPS/production, else `fd_token`). JSON body is `{ user }` only (no `token` field).
- `POST /api/auth/logout` clears the cookie. SPA uses `credentials: "include"` on all API fetches.
- Register (when allowed) creates the user only — no default categories, tags, or accounts. Duplicate email or username (case-insensitive) returns `409`. Demo seed (`db:seed`) still installs sample category roots for the demo user.
- Protected routes use `requireAuth`: cookie JWT first, else `Authorization: Bearer` (HTTP tests/scripts). The user must still exist and `tokenVersion` must match. A password change increments `tokenVersion` and re-issues the cookie; older JWTs get `401`.
- A wrong current password on email or password change is `400` and does not clear the session. The frontend logs out on session `401` or explicit logout.
- `ALLOW_REGISTER=false` blocks register and hides Sign up in the UI (`GET /api/auth/config`).
- Frontend: `AuthProvider` always calls `/api/auth/me` on mount (cookie decides); 401 → logged out. Spec: [MVP-004](../../mvp/features/auth/jwt-httponly-cookie.md).

## Frontend shell

- Guests: Landing; Login/Register inside `AuthSwapShell` (50/50 form + visual; sides swap by route).
- Authed: AppShell sidebar + topbar with Dashboard, Accounts, Categories, Tags, Transfers, Statistics, Markets, Tax, Settings; account detail `/accounts/:id` for cash ledger / holdings / bonds / precious metals; instrument detail `/markets/:instrumentId`; tax hub `/tax/:year/overview`; global currency in topbar (`CurrencyProvider`); default post-login path `/dashboard` (`/home` redirects).

## Related

- [code-map.md](../meta/code-map.md) — path index
- [api.md](../reference/api.md) — route catalog
- [domain.md](../reference/domain.md) — Prisma models (User through holdings/lots/AssetTrade, instruments, FxRateDaily, AppConfig, import presets/rules/batches)
