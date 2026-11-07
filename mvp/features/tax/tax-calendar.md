---
id: FR-045
status: done
domain: tax
title: Tax calendar and filing checklist
phase: 5
---

# Tax calendar and filing checklist

## Summary

Per-year filing deadlines blurb and toggleable checklist (`itemKeys`) for PL personal tax.

## Surfaces

| Kind | Location |
|------|----------|
| UI | `/tax/calendar` (`TaxCalendarPage`) |
| Model | `TaxChecklistItem` |
| API | `GET/PATCH /api/tax/:year/checklist` |

## Acceptance

- [x] List default checklist items for a tax year
- [x] Toggle done/undone per user

## Implementation notes

- Host surface for FR-048 banners in Phase 5–6
- How-to: [tax-calendar.md](../../../docs/how-to/tax-calendar.md)
