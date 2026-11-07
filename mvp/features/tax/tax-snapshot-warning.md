---
id: FR-048
status: done
domain: tax
title: Tax snapshot correction warning
phase: 6
---

# Tax snapshot correction warning

## Summary

Warn when ledger/trades changed after a frozen tax-year snapshot.

## Surfaces

| Kind | Location |
|------|----------|
| Phase 1 | `/tax/:year` stale banner when live hash ≠ frozen |
| Phase 6 lite | Overview + calendar stale banners + freeze CTA |
| Rules | `SNAPSHOT` |

## Acceptance

- [x] Phase 1 lite: `stale: true` on live response when freeze exists and hash differs
- [x] Phase 6 lite: correction UX on calendar/overview (banner + re-freeze; soft checklist nudge)

## Implementation notes

- Docs: [tax-year-workflow.md](../../../docs/how-to/tax-year-workflow.md)
- Diff live vs frozen rows still out of scope
