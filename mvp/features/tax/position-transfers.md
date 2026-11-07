---
id: FR-041
status: planned
domain: tax
title: Position transfers between brokerages
phase: 4
---

# Position transfers between brokerages

## Summary

Non-taxable move of open qty between owned `BROKERAGE` accounts preserving FIFO lot costs.

## Surfaces

| Kind | Location |
|------|----------|
| API | `POST /api/tax/position-transfers` (or holdings route) |
| How-to | `docs/how-to/position-transfers.md` (Phase 4) |

## Acceptance

- [ ] Open lots reassigned/cloned with same unitCost/openedAt semantics
- [ ] No PIT-38 sell row created for the transfer itself

## Implementation notes

- Docs: [fifo-cost-basis.md](../../../docs/explanation/fifo-cost-basis.md)
