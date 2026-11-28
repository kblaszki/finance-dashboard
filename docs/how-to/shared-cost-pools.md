---
diataxis: how-to
use_when: Split a flat or a trip with someone who has no account in the dashboard
audience: both
related_docs:
  - docs/reference/api.md
  - docs/reference/domain.md
  - docs/how-to/budgets-and-categories.md
related_code:
  - backend/src/domain/sharedPools.ts
  - backend/src/routes/sharedPoolsRoutes.ts
  - frontend/src/pages/SharedPoolsPage.tsx
  - frontend/src/pages/SharedPoolDetailPage.tsx
  - frontend/src/api/sharedPoolsApi.ts
---

# Shared cost pools

Hub: [docs/README.md](../README.md).

A shared pool is a settlement for one flat, trip, or other shared cost. It is not a monthly spending limit (those remain backlog). People you add do not get a login. Their payments are stored on the pool and do not change account balances.

## Create a pool

1. Open **Organize → Shared** (`/organize/shared`).
2. Add a pool with a name, currency (`PLN`, `EUR`, or `USD`), and split: **Equal** or **Weights**.
3. On the pool, add the other people (new name, or someone you already created). Weights are positive integers and apply only when the split is **Weights**. Your weight is on the pool settings.
4. Optional **From** / **To** dates limit which ledger expenses are included (UTC calendar days, inclusive).

## Count your expenses

Rules pull your `EXPENSE` rows automatically:

- An expense **category** includes that category and its subcategories.
- A **tag** includes every expense with that tag.
- A row that matches more than one rule is counted once. The same row may also appear in another pool.
- Income, transfers, and asset buys are ignored. A refund paid into your account is not treated as the other person's payment.

On **Your expenses**, **Count** stores a partial amount in the account currency (not above the transaction). **Exclude** drops the row. **Reset** removes that exception. New matching expenses appear on their own; nothing is copied into the pool up front.

Amounts in another currency convert with the NBP mid on the transaction day (same PLN pivot as statistics). If a rate is missing, that row stays on the list, totals stay blank, and settlement waits until you exclude the row or the rate exists.

## Record someone else's payment

**Other payments** is a manual line: person (or you, for cash that never hit an account), amount, currency, date, note. It does not create a ledger transaction.

Delete the person's payments before removing them from the pool. Deleting a person who still belongs to a pool returns `409`.

## Read the settlement

The summary lists paid, share, and balance for you and each member. Balance is paid minus share. A positive balance means the others owe that person.

- **Equal:** each person (you plus members) gets the same share. Leftover cents go to you.
- **Weights:** share is total × weight / sum of weights. Leftover cents use the largest-remainder method (ties prefer you).

Under the table, a short line says who pays whom. The split is recalculated on every read.
