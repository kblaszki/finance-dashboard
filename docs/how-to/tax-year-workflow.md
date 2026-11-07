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
  - frontend/src/pages/TaxPit38Page.tsx
  - frontend/src/api/taxApi.ts
---

# Tax year workflow (PIT-38)

## Prerequisites

- Brokerage trades recorded with FIFO lots (`BROKERAGE` accounts)
- NBP FX rows for EUR/USD when trades are not PLN (`npm run fx:sync`)
- Read [tax-pl.md](../explanation/tax-pl.md) disclaimer and rule matrix

## Steps

1. Open `/tax/:year` (default = current Europe/Warsaw calendar year).
2. Review **live** sell rows, totals, tax due (19%), and **exclusions** (IKE/IKZE sells).
3. If FX mids are missing for a non-PLN trade day, the API fails closed — sync FX and reload.
4. **Freeze** when the year is ready for archive: stores `TaxYearSnapshot` with `rulesetVersion` + inputs hash.
5. After freeze, **Download CSV** for your accountant; if you edit trades later, the page shows a **stale** warning — re-freeze after review.
6. Use live mode to recompute anytime; frozen mode returns the snapshot payload until replaced.

## Interpret exclusions

Sells on `IKE` / `IKZE` appear under exclusions only (not in taxable totals). Full wrapper withdrawal tax is **MVP-060** (later phase).

## API sketch

```http
GET /api/tax/2025/pit38?mode=live
POST /api/tax/2025/pit38/freeze
GET /api/tax/2025/pit38.csv
```
