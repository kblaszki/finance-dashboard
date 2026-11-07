---
id: MVP-060
status: planned
domain: tax
title: IKE/IKZE/PPK tax wrappers
phase: 1
---

# IKE/IKZE/PPK tax wrappers

## Summary

Tax-advantaged account handling: Phase 1 excludes `IKE`/`IKZE` sells from PIT-38; later phases track contributions/withdrawals and PPK.

**Note:** Former id `FR-039` collided with Markets watchlist (done). Wrappers use **`MVP-060`**.

## Surfaces

| Kind | Location |
|------|----------|
| Phase 1 | PIT-38 `exclusions[]` by `accountType` |
| Later | Account + tax settings; withdrawal events |
| Rules | `WRAPPER-EXCLUDE` |

## Acceptance

- [x] Phase 1 lite: exclude IKE/IKZE from PIT-38 taxable totals (ship with FR-022)
- [ ] Set explicit `taxWrapperType` / PPK flags
- [ ] Record withdrawals / IKZE contributions affecting tax

## Implementation notes

- Docs: [tax-pl.md](../../../docs/explanation/tax-pl.md), [tax-year-workflow.md](../../../docs/how-to/tax-year-workflow.md)
- Full depth = Phase 6
