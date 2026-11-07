---
id: FR-040
status: done
domain: tax
title: Corporate actions and stock splits
phase: 4
---

# Corporate actions and stock splits

## Summary

Stock splits scale open lots (qty/unitCost) without realizing gain; mergers/spinoffs leave audit-only rows in Phase 4 lean.

## Surfaces

| Kind | Location |
|------|----------|
| UI | `BrokerageHoldingsPanel` on `/accounts/:id` |
| API | `GET/POST /api/accounts/:accountId/corporate-actions` |
| Model | `CorporateAction` |
| How-to | [corporate-actions.md](../../../docs/how-to/corporate-actions.md) |

## Acceptance

- [x] Split scales open lots preserving cost basis total
- [x] Merger/spinoff: audit event only (no silent P&L)
- [x] No PIT-38 SELL / cash legs from corporate actions

## Implementation notes

- FR-041 position transfers shipped (Phase 4b)
- Docs: [tax-pl.md](../../../docs/explanation/tax-pl.md), [fifo-cost-basis.md](../../../docs/explanation/fifo-cost-basis.md)
