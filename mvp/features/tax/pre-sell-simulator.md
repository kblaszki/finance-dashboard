---
id: FR-050
status: done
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
| UI | `BrokerageHoldingsPanel` Estimate tax (SELL) |
| API | `POST /api/tax/pre-sell-simulator` |
| Domain | `preSellSimulator.ts` |
| Rules | Same FIFO/`realizedPnl` as FR-022; marginal 19% (not full-year recompute) |

## Acceptance

- [x] Body: accountId, instrumentId, qty, unitPrice, optional commission / dates
- [x] Returns estimated PLN pnl and tax at 19% on incremental gain
- [x] No trade writes

## Implementation notes

- Docs: [fifo-cost-basis.md](../../../docs/explanation/fifo-cost-basis.md), [tax-pl.md](../../../docs/explanation/tax-pl.md)
