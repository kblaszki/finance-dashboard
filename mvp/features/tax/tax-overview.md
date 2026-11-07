---
id: FR-046
status: done
domain: tax
title: Consolidated tax overview
phase: 5
---

# Consolidated tax overview

## Summary

Single-year overview linking PIT-38, Belka, and placeholders for crypto/rental/PIT-ZG — tax subnav hub, not a top-level sidebar dump.

## Surfaces

| Kind | Location |
|------|----------|
| UI | `/tax/:year/overview` (`TaxOverviewPage` + `TaxLayout`) |
| API | `GET /api/tax/:year/overview` |

## Acceptance

- [x] Summaries + deep links to PIT-38 report
- [x] Placeholder cards host future FR-043 / FR-026 entry; FR-028 PIT/ZG is live on overview

## Implementation notes

- Docs: [tax-year-workflow.md](../../../docs/how-to/tax-year-workflow.md)
