---
id: FR-022
status: done
domain: tax
title: PIT-38 FIFO tax report
phase: 1
---

# PIT-38 FIFO tax report

## Summary

Annual FIFO capital-gains helper for Polish PIT-38: live recompute, freezeable snapshot, CSV export. Filing-grade ruleset documented in [tax-pl.md](../../../docs/explanation/tax-pl.md).

## User value

See taxable brokerage sells for a calendar year with 19% due estimate and accountant-ready CSV.

## Surfaces

| Kind | Location |
|------|----------|
| UI | `/tax/:year` |
| API | `GET/POST /api/tax/:year/pit38`, `GET …/pit38.csv` |
| Rules | `PIT38-RATE`, `PIT38-YEAR`, `FIFO-SAME-INSTR`, `COST-BASIS`, `PROCEEDS`, `FX-NBP-D-1`, `TRADE-DATE`, `WRAPPER-EXCLUDE`, `SNAPSHOT` |

## Acceptance

- [x] `GET /api/tax/:year/pit38?mode=live` returns sells, totals, taxDue, exclusions, rulesetVersion, disclaimer
- [x] `POST …/freeze` persists `TaxYearSnapshot`; `mode=frozen` returns it; stale when inputs change
- [x] CSV export of taxable sell rows
- [x] IKE/IKZE sells excluded from totals
- [x] Missing NBP mid for non-PLN → 400 fail-closed
- [x] UI at `/tax/:year` with freeze + CSV

## Implementation notes

- Docs: [tax-year-workflow.md](../../../docs/how-to/tax-year-workflow.md), [tax-pl.md](../../../docs/explanation/tax-pl.md), [fifo-cost-basis.md](../../../docs/explanation/fifo-cost-basis.md)
- Code: `domain/pit38.ts`, `taxSnapshot.ts`, `taxRuleset.ts`, `routes/taxRoutes.ts`
