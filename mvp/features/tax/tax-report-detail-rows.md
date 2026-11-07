---
id: FR-023
status: planned
domain: tax
title: Tax report sell-row and instrument detail
phase: 1
---

# Tax report sell-row and instrument detail

## Summary

Each PIT-38 sell row shows instrument, qty, dates, proceeds/cost/commissions in trade ccy and PLN, realized P&L.

## Surfaces

| Kind | Location |
|------|----------|
| UI | `/tax/:year` table |
| API | `sells[]` on `GET /api/tax/:year/pit38` |
| Rules | `FIFO-SAME-INSTR`, `COST-BASIS`, `PROCEEDS`, `FX-NBP-D-1`, `TRADE-DATE` |

## Acceptance

- [ ] Sell row includes symbol/name, account, occurredAt, optional settlementDate, qty, unitPrice, commissions, PLN proceeds/cost/pnl, lot close count
- [ ] Phase 2: richer drill-down per instrument

## Implementation notes

- Phase 1 ships basic rows with FR-022; polish in Phase 2
- Docs: [tax-year-workflow.md](../../../docs/how-to/tax-year-workflow.md)
