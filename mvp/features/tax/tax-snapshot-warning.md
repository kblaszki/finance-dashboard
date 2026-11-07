---
id: FR-048
status: planned
domain: tax
title: Tax snapshot correction warning
phase: 1
---

# Tax snapshot correction warning

## Summary

Warn when ledger/trades changed after a frozen tax-year snapshot.

## Surfaces

| Kind | Location |
|------|----------|
| Phase 1 | `/tax/:year` stale banner when live hash ≠ frozen |
| Phase 5–6 | Calendar / overview |
| Rules | `SNAPSHOT` |

## Acceptance

- [ ] Phase 1 lite: `stale: true` on live response when freeze exists and hash differs
- [ ] Phase 6: correction checklist UX on calendar/overview

## Implementation notes

- Docs: [tax-year-workflow.md](../../../docs/how-to/tax-year-workflow.md)
