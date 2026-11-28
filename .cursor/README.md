# Cursor configuration (finance-dashboard)

## Project rules (`.cursor/rules/`)

| File | Mode | When it applies |
|------|------|-----------------|
| [golden-rule.mdc](rules/golden-rule.mdc) | Always Apply | Tenancy, money in domain modules, minimal diffs, commit-after-chunk |
| [project-context.mdc](rules/project-context.mdc) | Always Apply | Layout, commands, conventions |
| [verification.mdc](rules/verification.mdc) | Always Apply | Tests and coverage before completion |
| [backend.mdc](rules/backend.mdc) | Apply to files | `backend/**` |
| [frontend.mdc](rules/frontend.mdc) | Apply to files | `frontend/**` |
| [docs-maintenance.mdc](rules/docs-maintenance.mdc) | Apply to files | `schema.prisma`, `app.ts`, `backend/src/routes/**`, `frontend/src/api/**`, `App.tsx` — doc file map |
| [markdown.mdc](rules/markdown.mdc) | Apply to files | `**/*.md`, `**/*.mdx` — English docs |

LF is enforced by `.editorconfig` and `.gitattributes`, noted in `project-context.mdc`.

## Project skills (`.cursor/skills/`)

Manual unless a glob rule says to read one. Descriptions are not a reason to load them on every task.

| Skill | Trigger |
|-------|---------|
| [docs-reader](skills/docs-reader/SKILL.md) | Unfamiliar domain, or where code/docs live |
| [docs-author](skills/docs-author/SKILL.md) | Add a new Diátaxis page |
| [docs-audit](skills/docs-audit/SKILL.md) | Docs vs code audit |
| [docs-sync-during-work](skills/docs-sync-during-work/SKILL.md) | Significant API/schema/UI change — procedure; file map is `docs-maintenance.mdc` |
| [fullstack-architecture-review](skills/fullstack-architecture-review/SKILL.md) | Fullstack practices audit and remediation plan |
| [css-ui-review](skills/css-ui-review/SKILL.md) | CSS/UI consistency, responsiveness, theming — then fix |
| [ux-product-review](skills/ux-product-review/SKILL.md) | UX / IA review — asks preferences, then redesigns in chunks |
| [mvp-add-feature](skills/mvp-add-feature/SKILL.md) | Add a capability to `mvp/` + CHECKLIST |
| [mvp-review](skills/mvp-review/SKILL.md) | Audit MVP checklist vs files vs code |
| [mvp-scope-implementer](skills/mvp-scope-implementer/SKILL.md) | Implement from a local scope docs root |

## Agent index and docs

- [AGENTS.md](../AGENTS.md) — short router for agents (docs by Diátaxis mode, skills).
- [docs/README.md](../docs/README.md) — Diátaxis hub and AI reading order.
- [docs/meta/code-map.md](../docs/meta/code-map.md) — domain → code paths.
- Attach when needed:
  - `@docs/reference/domain.md` — Prisma models
  - `@docs/reference/api.md` — endpoint list
  - `@docs/explanation/architecture.md` — auth and request flow
  - `@docs/reference/frontend.md` — routes and API clients
  - `@docs/reference/testing.md` — coverage, test pyramid, CI facts
  - `@docs/reference/requirements.md` — shipped FRs
  - `@mvp/CHECKLIST.md` — product backlog (not shipped-code truth)

Human onboarding (install, env, seed): [README.md](../README.md); tutorial: [docs/tutorials/first-run.md](../docs/tutorials/first-run.md).

## Token usage

- **Always Apply** rules stay small; product detail lives in `docs/` (pull via `@` or Read).
- **Glob rules** activate when matching files are in context.
- Avoid copying README or `docs/reference/api.md` into always-on rules.

## Verification

1. **Cursor Settings → Rules** — project rules list with status.
2. In Agent chat — context indicator near the prompt: active rules should appear there.
3. Manually: `@golden-rule` or `@docs/reference/api.md` to force-include.
4. After logic changes: [verification.mdc](rules/verification.mdc) and [docs/reference/testing.md](../docs/reference/testing.md) (`npm test`, `npm run test:coverage`).

## Version control

Commit `.cursor/rules/`, `.cursor/skills/`, `AGENTS.md`, and `docs/` so the team shares the same AI instructions and catalogs.
