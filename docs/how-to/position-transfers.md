---
diataxis: how-to
use_when: Moving open brokerage holdings between owned BROKERAGE accounts without realizing gain
audience: both
related_docs:
  - docs/how-to/brokerage-asset-trades.md
  - docs/explanation/fifo-cost-basis.md
  - docs/explanation/tax-pl.md
related_code:
  - backend/src/domain/positionTransfers.ts
  - backend/src/routes/positionTransfersRoutes.ts
  - frontend/src/components/account/BrokerageHoldingsPanel.tsx
  - frontend/src/api/positionTransfersApi.ts
---

# Position transfers between brokerages

## Prerequisites

- Two owned `BROKERAGE` accounts with the **same currency** (IKE/IKZE not supported in v1)
- Open holding with open FIFO lots on the source account
- Read [tax-pl.md](../explanation/tax-pl.md) rules `POS-XFER-NO-SELL` / `POS-XFER-FIFO-COST`

## Steps

1. Open `/accounts/:id` for the **source** brokerage account.
2. Under **Position transfers**, pick the holding instrument, destination brokerage, quantity, effective date, optional notes.
3. Submit **Transfer position**. Source qty decreases; destination lots appear with the same `unitCost` / `openedAt` and a pro-rated open commission share. No SELL trade and no cash legs.
4. There is **no undo** in v1 — verify quantity and destination before submitting.

## API sketch

```http
GET /api/accounts/:accountId/position-transfers
POST /api/accounts/:accountId/position-transfers
```

Body: `toAccountId`, `instrumentId`, `quantity`; optional `effectiveAt`, `notes`. List returns transfers where the account is from or to.
