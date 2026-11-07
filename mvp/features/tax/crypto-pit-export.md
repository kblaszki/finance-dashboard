---
id: FR-043
status: planned
domain: tax
title: Crypto PIT scale section and export
phase: 5
---

# Crypto PIT scale section and export

## Summary

Separate crypto scale helper/export — **not** merged into PIT-38 securities totals.

## Surfaces

| Kind | Location |
|------|----------|
| UI | Tax overview export |
| API | `reportType=crypto_pit` |

## Acceptance

- [ ] Export distinct from FR-022 CSV
- [ ] Depends on crypto lot/trade model (not shipped)

## Implementation notes

- Docs: [tax-pl.md](../../../docs/explanation/tax-pl.md)
