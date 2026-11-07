---
diataxis: explanation
use_when: Understanding how Lot/LotClose FIFO maps to Polish capital-gains cost basis for PIT-38
audience: both
related_docs:
  - docs/explanation/tax-pl.md
  - docs/explanation/holdings-market-architecture.md
  - docs/how-to/brokerage-asset-trades.md
related_code:
  - backend/src/domain/lots.ts
  - backend/src/domain/assetTrades.ts
  - backend/src/domain/pit38.ts
---

# FIFO cost basis and tax lots

Hub: [docs/README.md](../README.md). Tax model: [tax-pl.md](tax-pl.md).

## Ledger vs tax lot

| Concept | Model | Role |
|---------|-------|------|
| Open tax lot | `Lot` | Remaining `quantityOpen`, `unitCost`, `commissionOpen`, `openedAt` |
| Partial close | `LotClose` | Links SELL `AssetTrade` to consumed open qty + `commissionAllocated` |
| Trade | `AssetTrade` | BUY opens lot; SELL closes FIFO oldest-first |

There is **no separate TaxLot table**. PIT-38 reconstructs sell rows from `AssetTrade` (SELL) + `LotClose` + parent `Lot` (rule `FIFO-SAME-INSTR`).

## P&L formula

Domain helper `realizedPnl(allocations, unitPrice, sellCommission)` in `lots.ts`:

`proceeds − Σ(qty×unitCost + commissionOpenShare) − sellCommission`

Phase 1 converts each monetary component to PLN under rule `FX-NBP-D-1` when the trade currency is not PLN, then sums.

## Why not average cost

Polish capital-gains practice for identical instruments is FIFO (or explicit identification where allowed). This app **only** implements FIFO via `closeLotsFifo` — never weighted average on sell.

## Stock splits

A recorded **SPLIT** corporate action scales **open** lots only (`quantityOpen` × num/den, `unitCost` × den/num) so total cost basis is preserved without a SELL. See [corporate-actions.md](../how-to/corporate-actions.md) and rule `SPLIT-LOT-SCALE` in [tax-pl.md](tax-pl.md).
