---
id: FR-027
status: done
domain: tax
title: Belka on interest and coupons
phase: 3
---

# Belka on interest and coupons

## Summary

19% Belka section on the tax year report from mapped INCOME cash ledger categories — **not** the treasury bond liquidation estimate on the account card. FR-033 IncomeEvent / coupon calendar remains out of scope (lean Phase 3).

## Surfaces

| Kind | Location |
|------|----------|
| UI | `/tax/:year` Belka section + category mapper |
| Model | `TaxBelkaCategory` |
| API | `GET/PUT /api/tax/belka-categories`; `belka` on PIT-38; `GET /api/tax/:year/belka.csv` |
| Rules | `BELKA-RATE`, `BELKA-SOURCE-LEDGER`, `BELKA-WRAPPER-EXCLUDE`, `BELKA-YEAR` |

## Acceptance

- [x] Report lists Belka base and 19% estimate from mapped INCOME cash
- [x] Distinct from `bondValuation.belkaEstimate` (early-exit helper)
- [x] IKE/IKZE income excluded; user chooses INCOME categories (no name heuristics)

## Implementation notes

- Docs: [tax-pl.md](../../../docs/explanation/tax-pl.md), [tax-year-workflow.md](../../../docs/how-to/tax-year-workflow.md)
