---
diataxis: how-to
use_when: Recording investment bullion lots on PRECIOUS_METAL accounts or reading Yahoo metal MTM / equity
audience: both
related_docs:
  - docs/reference/api.md
  - docs/reference/domain.md
  - docs/how-to/markets-watchlist.md
  - docs/how-to/treasury-bonds.md
related_code:
  - backend/src/domain/metalValuation.ts
  - backend/src/domain/metalPositions.ts
  - backend/src/routes/metalPositionsRoutes.ts
  - frontend/src/components/account/PreciousMetalsPanel.tsx
  - frontend/src/api/metalPositionsApi.ts
---

# Precious metals (investment bullion)

## Prerequisites

- Account type `PRECIOUS_METAL` (any of PLN / EUR / USD)
- Commodity instruments on the allowlist (`GC=F`, `SI=F`, `PL=F`, `PA=F`) with Yahoo EOD closes — demo upserts instruments then imports monthly closes from `backend/data/market-history/demo-eod.ndjson` (`provider: twelve_data`, `source: yahoo`); live/universe: `commodities.json` + Yahoo history sync
- NBP USD (and account FX) mids for conversion into account currency

## UI

1. Open `/accounts/:id` for a `PRECIOUS_METAL` account.
2. Use **Precious metals** — table of lots with fine mass, USD/oz, gross, cost, unrealized P&L; **Add position** form (bar or investment coin).
3. Account equity and net-worth bucket **metal** use gross MTM when a price exists. Missing Yahoo close or missing NBP FX mid each show a banner and contribute 0 to equity.
4. Prices are COMEX/NYMEX futures USD per troy ounce (not dealer spot); short disclaimer on the panel.

## API sketch

```http
POST /api/accounts/:accountId/metal-positions
Authorization: Bearer …
Content-Type: application/json

{
  "metal": "GOLD",
  "form": "BULLION_BAR",
  "quantity": 1,
  "unitMassGrams": 31.1034768,
  "purity": 0.9999,
  "purchasedAt": "2025-06-01T00:00:00.000Z",
  "unitCost": 8500,
  "costCurrency": "PLN"
}
```

List/update/delete: same prefix; see [api.md](../reference/api.md).

## Notes

- Positions are **not** equity `Holding` / asset trades.
- Tax on disposal is out of scope for v1.
