---
diataxis: how-to
use_when: Recording a stock split or audit-only merger/spinoff on a brokerage holding
audience: both
related_docs:
  - docs/how-to/brokerage-asset-trades.md
  - docs/explanation/fifo-cost-basis.md
  - docs/explanation/tax-pl.md
related_code:
  - backend/src/domain/corporateActions.ts
  - backend/src/routes/corporateActionsRoutes.ts
  - frontend/src/components/account/BrokerageHoldingsPanel.tsx
  - frontend/src/api/corporateActionsApi.ts
---

# Corporate actions (stock splits)

## Prerequisites

- Account type `BROKERAGE`, `IKE`, or `IKZE`
- Open holding with open FIFO lots for the instrument
- Read [tax-pl.md](../explanation/tax-pl.md) rules `SPLIT-LOT-SCALE` / `CA-AUDIT-ONLY`

## Steps

1. Open `/accounts/:id` for a brokerage-like account.
2. Under **Corporate actions**, pick a holding instrument and kind:
   - **Split** — enter ratio numerator/denominator (e.g. 2 / 1 for a 2-for-1), effective date, optional notes. Open lots: qty × num/den, unit cost × den/num; commission on the lot unchanged; no cash legs; no SELL.
   - **Merger / Spinoff (audit only)** — records a note for your files; **does not** change lots (adjust manually later if needed).
3. Submit **Record corporate action**. Holdings reload with scaled qty/cost for splits.
4. There is **no undo** in v1 — verify the ratio before submitting.

## API sketch

```http
GET /api/accounts/:accountId/corporate-actions
POST /api/accounts/:accountId/corporate-actions
```

Body for SPLIT: `kind`, `instrumentId`, `ratioNum`, `ratioDen`, optional `effectiveAt`, `notes`.
