---
id: FR-025
status: done
domain: tax
title: Derivatives notice on tax report
phase: 5
---

# Derivatives notice on tax report

## Summary

Informational notice when derivative-like instruments are detected — **no** derivatives pricing engine.

## Surfaces

| Kind | Location |
|------|----------|
| UI | Tax overview + PIT-38 banner |
| API | `derivativesNotice` on PIT-38 / overview JSON |

## Acceptance

- [x] Show notice when instrument asset class / keyword indicates derivatives
- [x] No automatic PIT-38 inclusion of unsupported derivative P&L

## Implementation notes

- Domain: `derivativesNotice.ts`; embedded by `pit38.ts` / `taxOverview.ts`
- Docs: [tax-pl.md](../../../docs/explanation/tax-pl.md)
