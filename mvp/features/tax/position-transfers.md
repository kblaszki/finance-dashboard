---
id: FR-041
status: done
domain: tax
title: Position transfers between brokerages
phase: 4b
---

# Position transfers between brokerages

## Summary

Non-taxable move of open qty between owned `BROKERAGE` accounts preserving FIFO lot costs.

## Surfaces

| Kind | Location |
|------|----------|
| API | `GET/POST /api/accounts/:accountId/position-transfers` |
| UI | `BrokerageHoldingsPanel` on `/accounts/:id` |
| How-to | `docs/how-to/position-transfers.md` |

## Acceptance

- [x] Open lots reassigned/cloned with same unitCost/openedAt semantics
- [x] No PIT-38 sell row created for the transfer itself

## Implementation notes

- Docs: [fifo-cost-basis.md](../../../docs/explanation/fifo-cost-basis.md), [tax-pl.md](../../../docs/explanation/tax-pl.md) (`POS-XFER-*`)
