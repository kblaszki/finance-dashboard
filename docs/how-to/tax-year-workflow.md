---
diataxis: how-to
use_when: Generating, freezing, or exporting a Polish PIT-38 capital-gains report for a tax year
audience: both
related_docs:
  - docs/explanation/tax-pl.md
  - docs/explanation/fifo-cost-basis.md
  - docs/how-to/tax-calendar.md
  - docs/how-to/position-transfers.md
  - docs/reference/api.md
related_code:
  - backend/src/routes/taxRoutes.ts
  - backend/src/domain/pit38.ts
  - backend/src/domain/taxOverview.ts
  - backend/src/domain/taxChecklist.ts
  - backend/src/domain/taxLossCarryforward.ts
  - backend/src/domain/belka.ts
  - backend/src/domain/pitZg.ts
  - backend/src/domain/preSellSimulator.ts
  - backend/src/domain/derivativesNotice.ts
  - frontend/src/pages/TaxOverviewPage.tsx
  - frontend/src/pages/TaxPit38Page.tsx
  - frontend/src/pages/TaxCalendarPage.tsx
  - frontend/src/components/account/BrokerageHoldingsPanel.tsx
  - frontend/src/api/taxApi.ts
---

# Tax year workflow (PIT-38 + Belka + PIT/ZG)

## Prerequisites

- Brokerage trades recorded with FIFO lots (`BROKERAGE` accounts)
- NBP FX rows for EUR/USD when trades are not PLN (`npm run fx:sync`)
- Read [tax-pl.md](../explanation/tax-pl.md) disclaimer and rule matrix
- Optional: prior-year loss register entries (user-asserted from PIT-8C / prior returns)
- Optional: INCOME cash rows categorized for Belka (map categories on the tax page)
- Optional: ISO country on foreign INCOME ledger rows (`sourceCountry`) for PIT/ZG

## Steps

1. Open `/tax` → redirects to `/tax/{year}/overview` (current Europe/Warsaw calendar year). Tabs: **Overview** · **PIT-38** · **Calendar**.
2. On **Overview**, scan PIT-38 / Belka / **PIT/ZG** / **crypto** / **rental** cards, wrapper contribution/withdrawal totals, and any **derivatives notice**.
3. Open **PIT-38** (`/tax/:year`). Review **live** sell rows (settlement, proceeds/cost PLN, FX as-of, lot closes), totals, tax due (19%), carryforward applications, and **exclusions** (IKE/IKZE sells).
4. Under **Belka categories**, check the INCOME categories that are interest/coupon income (demo maps “Interest credit”). Save; the **Belka** section lists matching cash rows and a 19% estimate (IKE/IKZE excluded). Distinct from treasury bond card liquidation Belka.
5. For foreign dividends/interest, set **country** on INCOME ledger rows (account detail). Overview PIT/ZG groups non-`PL` countries in PLN; rows without a country count as unassigned (fail-soft). Freeze **PIT/ZG** from overview when ready; download CSV in live or frozen mode.
6. Review **crypto** sells on CRYPTO accounts (separate scale from PIT-38). Freeze crypto PIT from overview; download CSV when needed. Review **rental** REAL_ESTATE cash helper (live only).
7. Maintain **Loss carryforward** on the PIT-38 page: one row per origin year (`original` + `remaining`). The report applies oldest-first within the 5-year window and ≤50% of original per origin year — it does **not** rewrite remaining; edit remaining yourself after filing.
8. If FX mids are missing for a non-PLN as-of day (`settlementDate` when set, else trade/cash day), the API fails closed — sync FX and reload.
9. **Freeze** when each report is ready: PIT-38/Belka (`POST …/pit38/freeze`), PIT/ZG, and crypto PIT are independent `TaxYearSnapshot` rows (`rulesetVersion` `pl-tax-{YYYY}.11`). Overview **frozen** mode requires all three — missing any → `404` (fail closed).
10. After freeze, download CSVs; if you edit underlying inputs later, overview / PIT-38 / calendar show a **stale** correction banner — re-freeze after review.
11. Use **Calendar** (`/tax/calendar`) for the filing checklist — see [tax-calendar.md](tax-calendar.md).
12. Use live mode to recompute anytime; frozen mode returns snapshot payloads until replaced.

## Pre-sell estimate

On a `BROKERAGE` account detail, open **New trade**, choose **SELL**, fill qty/price, then **Estimate tax**. This dry-runs FIFO against open lots and shows PLN P&L plus marginal 19% tax — it does not write a trade or recompute the full tax year.

## Position transfers

Move open qty between owned `BROKERAGE` accounts without realizing gain — [position-transfers.md](position-transfers.md).

## Interpret exclusions

Sells on `IKE` / `IKZE` appear under exclusions only (not in taxable totals). Full wrapper withdrawal tax is **MVP-060** (later phase). Belka also excludes IKE/IKZE cash income.

## API sketch

```http
GET /api/tax/2025/overview?mode=live
GET /api/tax/2025/pit38?mode=live
POST /api/tax/2025/pit38/freeze
GET /api/tax/2025/pit38.csv
GET /api/tax/2025/belka.csv
GET /api/tax/2025/pit-zg
GET /api/tax/2025/pit-zg.csv
GET /api/tax/2025/crypto-pit
GET /api/tax/2025/crypto-pit.csv
GET /api/tax/2025/rental
GET /api/tax/2025/rental.csv
GET /api/tax/wrapper-events
POST /api/tax/wrapper-events
GET /api/tax/2025/checklist
PATCH /api/tax/2025/checklist/review_pit38
GET /api/tax/belka-categories
PUT /api/tax/belka-categories
GET /api/tax/loss-carryforwards
POST /api/tax/loss-carryforwards
POST /api/tax/pre-sell-simulator
```
