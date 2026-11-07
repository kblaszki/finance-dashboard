---
diataxis: how-to
use_when: Tracking PL tax-year filing checklist and informal filing-window reminders
audience: both
related_docs:
  - docs/how-to/tax-year-workflow.md
  - docs/explanation/tax-pl.md
related_code:
  - backend/src/domain/taxChecklist.ts
  - backend/src/routes/taxRoutes.ts
  - frontend/src/pages/TaxCalendarPage.tsx
  - frontend/src/api/taxApi.ts
---

# Tax calendar and filing checklist

## Prerequisites

- Authenticated user
- Read [tax-pl.md](../explanation/tax-pl.md) disclaimer (helper only; not legal advice)

## Steps

1. Open `/tax/calendar` (or the **Calendar** tab under Tax). Optional `?year=YYYY`.
2. Review the informal filing-window blurb (confirm against official MF calendars each year).
3. Toggle checklist items (PIT-8C gather, PIT-38 review, Belka review, file return). State is per user/year.
4. Use **Overview** / **PIT-38** tabs for report details.

## API sketch

```http
GET /api/tax/:year/checklist
PATCH /api/tax/:year/checklist/:itemKey
```

PATCH body: `{ "done": true|false }`. Allowed keys: `gather_pit8c`, `review_pit38`, `review_belka`, `file_return`.
