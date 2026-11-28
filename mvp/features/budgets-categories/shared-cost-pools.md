---
id: FR-051
status: done
domain: budgets-categories
title: Shared cost pools
---

# Shared cost pools

## Summary

Settle a flat or a trip: the account owner's matching expenses are included from the ledger, other people's payments are entered by hand, and the pool shows who paid what plus who owes whom.

## User value

One person can track an irregular split (every other bill, a trip paid up front) without giving the other person an account or changing cash balances.

## Surfaces

| Kind | Location |
|------|----------|
| UI | `/organize/shared`, `/organize/shared/:id` |
| API | `/api/shared-people`, `/api/shared-pools` |
| Code | `backend/src/domain/sharedPools.ts`, `backend/src/routes/sharedPoolsRoutes.ts` |

## Acceptance

- [x] Owner creates a pool in PLN, EUR, or USD with equal split or positive integer weights
- [x] Expense category rules include descendant categories; tag rules match tagged expenses; a row counts once per pool
- [x] Only `EXPENSE` rows match; manual contributions do not change `cashBalance`
- [x] Partial amount or exclude is an override on a matched transaction
- [x] Missing NBP FX withholds settlement (`settlementReady: false`)
- [x] Another user's pool, person, contribution, or override returns 404

## Implementation notes

- Docs: [docs/how-to/shared-cost-pools.md](../../../docs/how-to/shared-cost-pools.md)
- Code map: [docs/meta/code-map.md](../../../docs/meta/code-map.md)

## Out of scope / follow-ups

- Monthly budgets (FR-017)
- A login for the other person
- Treating income or a transfer-in as a reimbursement
- Multi-line category splits on the ledger
