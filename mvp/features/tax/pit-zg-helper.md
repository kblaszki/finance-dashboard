---
id: FR-028
status: done
domain: tax
title: PIT/ZG foreign income helper
phase: 5
---

# PIT/ZG foreign income helper

## Summary

Aggregate foreign-source income by country for PIT/ZG helper tables (lean: ledger `sourceCountry`).

## Surfaces

| Kind | Location |
|------|----------|
| UI | Tax overview PIT/ZG card + INCOME country on ledger |
| API | `GET /api/tax/:year/pit-zg`, `…/pit-zg.csv`; `pitZg` on overview |

## Acceptance

- [x] Group amounts by country code
- [x] Fail-soft when country metadata missing

## Implementation notes

- Docs: [tax-pl.md](../../../docs/explanation/tax-pl.md), [tax-year-workflow.md](../../../docs/how-to/tax-year-workflow.md)
- `CashTransaction.sourceCountry` ISO-2; INCOME only; ≠ `PL`; IKE/IKZE excluded; live-only (no freeze v1)
