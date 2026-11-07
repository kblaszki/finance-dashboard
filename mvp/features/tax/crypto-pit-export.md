---
id: FR-043
status: done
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
| UI | Tax overview crypto card |
| API | `GET/POST /api/tax/:year/crypto-pit`, CSV |

## Acceptance

- [x] Export distinct from FR-022 CSV
- [x] CRYPTO account FIFO trades (lean)

## Implementation notes

- Docs: [tax-pl.md](../../../docs/explanation/tax-pl.md)
- FR-031 market EOD sync still planned
