---
id: FR-042
status: done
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
| UI | `/tax/:year` Loss carryforward section |
| Model | `TaxLossCarryforward` |
| API | `/api/tax/loss-carryforwards` |
| Rules | `LOSS-CF-5Y`, `LOSS-CF-50PCT`, `LOSS-CF-FIFO-YEAR` |

## Acceptance

- [x] CRUD carryforward rows (year, original, remaining)
- [x] PIT-38 applies oldest-first within caps; taxDue uses reduced base
- [x] Remaining not auto-decremented on live GET / freeze (user-edited)

## Implementation notes

- Docs: [tax-pl.md](../../../docs/explanation/tax-pl.md), [tax-year-workflow.md](../../../docs/how-to/tax-year-workflow.md)
