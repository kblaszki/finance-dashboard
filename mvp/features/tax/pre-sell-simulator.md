---
id: FR-050
status: planned
domain: tax
title: Pre-sell tax impact simulator
phase: 2
---

# Pre-sell tax impact simulator

## Summary

Estimate FIFO realized P&L and incremental PIT-38 impact before placing a SELL.

## Surfaces

| Kind | Location |
|------|----------|
| UI | Holding detail / brokerage panel |
| API | `POST /api/tax/pre-sell-simulator` |
| Rules | Same FIFO/`realizedPnl` as FR-022 |

## Acceptance

- [ ] Body: accountId, instrumentId, qty, unitPrice, optional commission
- [ ] Returns estimated PLN pnl and tax at 19% on incremental gain

## Implementation notes

- Docs: [fifo-cost-basis.md](../../../docs/explanation/fifo-cost-basis.md), [tax-pl.md](../../../docs/explanation/tax-pl.md)
