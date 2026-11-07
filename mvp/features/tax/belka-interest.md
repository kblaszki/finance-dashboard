---
id: FR-027
status: planned
domain: tax
title: Belka on interest and coupons
phase: 3
---

# Belka on interest and coupons

## Summary

19% Belka section on the tax year report from interest/coupon income events — **not** the treasury bond liquidation estimate on the account card.

## Surfaces

| Kind | Location |
|------|----------|
| UI | Tax report Belka section / overview |
| Depends | FR-033 income/coupons lean; `BondPosition` coupons via cash ledger |
| Rules | Extend matrix: `BELKA-RATE` 19% (ustawa o PIT — zryczałtowany od odsetek) |

## Acceptance

- [ ] Report lists Belka base and 19% estimate from tagged interest/coupon income
- [ ] Distinct from `bondValuation.belkaEstimate` (early-exit helper)

## Implementation notes

- Docs: [tax-pl.md](../../../docs/explanation/tax-pl.md)
