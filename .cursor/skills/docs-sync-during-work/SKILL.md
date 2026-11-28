---
name: docs-sync-during-work
description: >-
  Procedure for same-chunk Diátaxis updates when a finance-dashboard change is
  significant (REST route, Prisma model, UI route or API client, auth/FX
  architecture, test gates). Read when docs-maintenance applies and the change
  is not a typo, CSS-only, or comment-only edit.
disable-model-invocation: true
---

# Docs sync during work

Significant code changes ship with matching doc updates in the **same commit chunk**. Destination files are the map in [docs-maintenance.mdc](../../rules/docs-maintenance.mdc).

## When

Significant = any of:

- New or changed REST route
- New or changed Prisma model or field
- New or changed UI page/route or `frontend/src/api/*Api.ts` module
- Auth, FX, or architecture behavior change
- Test pyramid, coverage threshold, or CI gate change

Skip: typos, CSS-only, comments-only, refactors with no public surface change.

## Procedure

1. Update the destination page(s) from the docs-maintenance map in the same chunk as the code. Add a how-to only when the workflow is new.
2. New page → skill `docs-author` (front matter plus rows in `AGENTS.md` and `docs/README.md`).
3. Before commit, confirm docs updated or state N/A and why.

Test gates: [verification.mdc](../../rules/verification.mdc). Commit docs with the code chunk ([golden-rule.mdc](../../rules/golden-rule.mdc)).

## Checklist

```text
- [ ] Significant change? If yes, mapped doc path updated
- [ ] Front matter still valid on touched pages
- [ ] code-map row updated if the primary path changed
- [ ] Completion message: docs updated | N/A (reason)
```
