---
id: FR-026
status: done
domain: tax
title: Rental PIT-36 helper section
phase: 5
---

# Rental PIT-36 helper section

## Summary

Rental income/expense helper on tax overview from REAL_ESTATE cash (lean).

## Surfaces

| Kind | Location |
|------|----------|
| UI | Tax overview rental card; REAL_ESTATE account method select |
| API | `GET /api/tax/:year/rental`, CSV |

## Acceptance

- [x] Section appears when rental cash flows exist
- [x] Method note (ryczałt vs skala) from account

## Implementation notes

- FR-030/044 richer property domain still planned
