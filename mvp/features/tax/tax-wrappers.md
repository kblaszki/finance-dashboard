---
id: MVP-060
status: done
domain: tax
title: IKE/IKZE/PPK tax wrappers
phase: 6
---

# IKE/IKZE/PPK tax wrappers

## Summary

Tax-advantaged account handling: Phase 1 excludes IKE/IKZE from PIT-38; Phase 6 lite records contributions/withdrawals informationally.

## Surfaces

| Kind | Location |
|------|----------|
| Phase 1 | PIT-38 `exclusions[]` by `accountType` |
| Phase 6 lite | `TaxWrapperEvent` + overview card |
| Rules | `WRAPPER-EXCLUDE` |

## Acceptance

- [x] Phase 1 lite: exclude IKE/IKZE from PIT-38 taxable totals
- [x] Record withdrawals / contributions (informational)
- [ ] PPK flags / limit math (still planned)

## Implementation notes

- Docs: [tax-pl.md](../../../docs/explanation/tax-pl.md)
