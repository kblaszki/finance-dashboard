---
id: FR-040
status: planned
domain: tax
title: Corporate actions and stock splits
phase: 4
---

# Corporate actions and stock splits

## Summary

Stock splits scale open lots (qty/unitCost) without realizing gain; mergers leave audit-only rows in Phase 4.

## Surfaces

| Kind | Location |
|------|----------|
| UI | Tax / holdings settings |
| How-to | `docs/how-to/corporate-actions.md` (to author in Phase 4) |

## Acceptance

- [ ] Split scales open lots preserving cost basis total
- [ ] Merger/spinoff: audit event only (no silent P&L)

## Implementation notes

- Must not break `FIFO-SAME-INSTR` for PIT-38
