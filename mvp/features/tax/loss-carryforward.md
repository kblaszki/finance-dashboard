---
id: FR-042
status: planned
domain: tax
title: Tax loss carryforward register
phase: 2
---

# Tax loss carryforward register

## Summary

CRUD for prior-year capital losses; apply oldest-first against current-year gains with statutory caps.

## Surfaces

| Kind | Location |
|------|----------|
| UI | Tax settings + PIT-38 totals |
| Model | `TaxLossCarryforward` |
| Rules | Extend matrix: max **50%** of a given year’s loss per year; **5-year** window (ustawa o PIT art. **9** ust. 3 practice for capital losses) |

## Acceptance

- [ ] CRUD carryforward rows (year, amount remaining)
- [ ] PIT-38 applies oldest-first within caps; taxDue uses reduced base

## Implementation notes

- Docs: [tax-pl.md](../../../docs/explanation/tax-pl.md), [tax-year-workflow.md](../../../docs/how-to/tax-year-workflow.md)
