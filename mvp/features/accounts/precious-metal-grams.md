---
id: FR-032
status: done
domain: accounts
title: Precious metal bullion positions with Yahoo MTM
---

# Precious metal bullion positions with Yahoo MTM

## Summary

`PRECIOUS_METAL` accounts hold multiple investment bullion lots (`MetalPosition`: Au/Ag/Pt/Pd bars or coins). Mark-to-market uses Yahoo futures closes (`GC=F`, `SI=F`, `PL=F`, `PA=F`, USD/oz) via `InstrumentValuation`, converted with NBP FX into account currency. Equity merges into `holdingsValue` and net-worth bucket `metal`.

## User value

Track physical bullion inventory and approximate market value on the dashboard without treating metals as brokerage holdings.

## Surfaces

| Kind | Location |
|------|----------|
| Primary | `/accounts/:id` — Precious metals panel |
| API | `/api/accounts/:accountId/metal-positions` |
| Net worth | `byBucket.metal` |

## Acceptance

- [x] CRUD metal positions on `PRECIOUS_METAL` accounts (multi-metal)
- [x] Fine mass = qty × unitMassGrams × purity; MTM = fine oz × Yahoo USD/oz × NBP FX
- [x] Account equity / net worth include metal gross; missing price soft-fails with UI banner
- [x] IDOR → 404; forms limited to `BULLION_BAR` | `INVESTMENT_COIN`

## Implementation notes

- Domain: `metalValuation.ts`, `metalPositions.ts`; routes `metalPositionsRoutes.ts`
- How-to: [docs/how-to/precious-metals.md](../../../docs/how-to/precious-metals.md)
- Traceability: [docs/reference/requirements.md](../../../docs/reference/requirements.md)
- Out of scope v1: tax on disposal, cash legs, jewelry, dealer premium, spot XAUUSD

## Out of scope / follow-ups

- Tax helper for bullion sales; METAL_BUY/SELL ledger legs; position transfers between vaults
