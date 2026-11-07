---
diataxis: how-to
use_when: Generating, freezing, or exporting a Polish PIT-38 capital-gains report for a tax year
audience: both
related_docs:
  - docs/explanation/tax-pl.md
  - docs/explanation/fifo-cost-basis.md
  - docs/reference/api.md
related_code:
  - backend/src/routes/taxRoutes.ts
  - backend/src/domain/pit38.ts
  - backend/src/domain/taxLossCarryforward.ts
  - backend/src/domain/preSellSimulator.ts
  - frontend/src/pages/TaxPit38Page.tsx
  - frontend/src/components/account/BrokerageHoldingsPanel.tsx
  - frontend/src/api/taxApi.ts
---

# Tax year workflow (PIT-38)

## Prerequisites

- Brokerage trades recorded with FIFO lots (`BROKERAGE` accounts)
- NBP FX rows for EUR/USD when trades are not PLN (`npm run fx:sync`)
- Read [tax-pl.md](../explanation/tax-pl.md) disclaimer and rule matrix
- Optional: prior-year loss register entries (user-asserted from PIT-8C / prior returns)

## Steps

1. Open `/tax/:year` (default = current Europe/Warsaw calendar year).
2. Review **live** sell rows (settlement, proceeds/cost PLN, FX as-of, lot closes), totals, tax due (19%), carryforward applications, and **exclusions** (IKE/IKZE sells).
3. Maintain **Loss carryforward** on the same page: one row per origin year (`original` + `remaining`). The report applies oldest-first within the 5-year window and ≤50% of original per origin year — it does **not** rewrite remaining; edit remaining yourself after filing.
4. If FX mids are missing for a non-PLN as-of day (`settlementDate` when set, else trade day), the API fails closed — sync FX and reload.
5. **Freeze** when the year is ready for archive: stores `TaxYearSnapshot` with `rulesetVersion` + inputs hash (remaining balances unchanged).
6. After freeze, **Download CSV** for your accountant; if you edit trades later, the page shows a **stale** warning — re-freeze after review.
7. Use live mode to recompute anytime; frozen mode returns the snapshot payload until replaced.

## Pre-sell estimate

On a `BROKERAGE` account detail, open **New trade**, choose **SELL**, fill qty/price, then **Estimate tax**. This dry-runs FIFO against open lots and shows PLN P&L plus marginal 19% tax — it does not write a trade or recompute the full tax year.

## Interpret exclusions

Sells on `IKE` / `IKZE` appear under exclusions only (not in taxable totals). Full wrapper withdrawal tax is **MVP-060** (later phase).

## API sketch

```http
GET /api/tax/2025/pit38?mode=live
POST /api/tax/2025/pit38/freeze
GET /api/tax/2025/pit38.csv
GET /api/tax/loss-carryforwards
POST /api/tax/loss-carryforwards
POST /api/tax/pre-sell-simulator
```
