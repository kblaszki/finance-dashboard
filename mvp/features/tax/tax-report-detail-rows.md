---
id: FR-023
status: done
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

- [x] Sell row includes symbol/name, account, occurredAt, optional settlementDate, qty, unitPrice, commissions, PLN proceeds/cost/pnl, lot close count
- [x] Phase 2: richer table + CSV (settlement, proceeds/cost/commissions PLN, FX as-of, lot closes)

## Implementation notes

- Phase 2 polish shipped with FR-042 / FR-050
- Docs: [tax-year-workflow.md](../../../docs/how-to/tax-year-workflow.md)
