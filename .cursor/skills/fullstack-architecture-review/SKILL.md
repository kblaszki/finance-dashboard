---
name: fullstack-architecture-review
description: >-
  Performs a periodic fullstack architecture and engineering-practices review of
  finance-dashboard. Evaluates the repo against docs/explanation/fullstack-practices.md,
  analyzes backend/frontend/docs/CI, and produces a prioritized remediation plan for
  delegation. Use when the user asks for a fullstack review, architecture audit,
  engineering practices audit, or a remediation roadmap for this project.
disable-model-invocation: true
---

# Fullstack Architecture Review

Produce a **delegatable remediation plan**, not code changes, unless the user explicitly asks to implement fixes.

## Primary rubric

Use [docs/explanation/fullstack-practices.md](../../../docs/explanation/fullstack-practices.md) as the standard. Map every finding to one of its **13 sections**. If docs disagree with code, **trust the code** and note doc drift.

Supporting evidence (do not treat as a substitute for code): [architecture.md](../../../docs/explanation/architecture.md), [domain.md](../../../docs/reference/domain.md), [api.md](../../../docs/reference/api.md), [frontend.md](../../../docs/reference/frontend.md).

## Review workflow

Walk [checklist.md](checklist.md) (sections 1–13 and the hot-spot table). Do not restate that checklist in the report.

```text
Review progress:
- [ ] Step 1: Read fullstack-practices.md, testing.md, architecture.md, app.ts, routes/, App.tsx, api/, ci.yml, package.json files
- [ ] Step 2: Walk checklist.md against the code
- [ ] Step 3: Write the remediation plan (Now / Next / Later)
```

Run `npm test` or `npm run test:coverage` from the repo root only when a finding depends on current test/CI posture. See [docs/reference/testing.md](../../../docs/reference/testing.md).

### Classify findings

Use these severities:

| Severity | Meaning |
|----------|---------|
| Critical | Correctness, security, tenancy, or data-integrity risk |
| High | Likely to cause regressions, contract drift, or serious maintenance pain soon |
| Medium | Real architectural debt or missing guardrails, but not immediately breaking |
| Low | Polish, consistency, or future-proofing |

Also tag each finding with:
- **Practice area** (section 1–13 from `docs/explanation/fullstack-practices.md`)
- **Layer** (`backend`, `frontend`, `data`, `docs`, `ci`, `cross-cutting`)
- **Evidence** (file paths, tests, observed behavior)

Avoid generic advice. Every finding must point to concrete repo evidence.

### Remediation plan

Deliver **one complete plan** the user can assign for implementation.

Use the user's language for prose. Keep file paths, commands, and identifiers in English.

## Required output format

Use this structure exactly:

```markdown
# Fullstack Architecture Review — [YYYY-MM-DD]

## Executive summary
[3-6 sentences: overall health, biggest risks, recommended focus for the next iteration]

## Architecture snapshot
[Short description of current backend/frontend/data/test layout based on code, not assumptions]

## Practices compliance
| Practice (from docs/explanation/fullstack-practices.md) | Status | Notes |
|---|---|---|
| 1. Clear boundaries | Pass / Partial / Fail | ... |
| 2. Boring request flow | Pass / Partial / Fail | ... |
| 3. Stable API contracts | Pass / Partial / Fail | ... |
| 4. Data model as source of truth | Pass / Partial / Fail | ... |
| 5. Domain rules in one place | Pass / Partial / Fail | ... |
| 6. Auth and tenancy | Pass / Partial / Fail | ... |
| 7. Centralized frontend data access | Pass / Partial / Fail | ... |
| 8. Scoped frontend state | Pass / Partial / Fail | ... |
| 9. Pragmatic structure evolution | Pass / Partial / Fail | ... |
| 10. Tests and verification | Pass / Partial / Fail | ... |
| 11. Documentation discipline | Pass / Partial / Fail | ... |
| 12. Organize files by responsibility | Pass / Partial / Fail | ... |
| 13. Validate and serialize at boundaries | Pass / Partial / Fail | ... |

## Findings

### Critical
- **[Title]** — practice: [N. ...], layer: [backend/...]
  - Problem:
  - Evidence:
  - Impact:
  - Recommended fix:

### High
...

### Medium
...

### Low
...

## Growth opportunities
[Where the architecture can evolve well if the product grows — modules, contracts, jobs, persistence, UX/data-fetching, etc.]

## Remediation roadmap

### Now (do first)
1. **[Work package title]**
   - Goal:
   - Scope:
   - Primary files:
   - Success criteria:
   - Suggested verification:

### Next
...

### Later
...

## Suggested execution order
[Numbered list of work packages in dependency-aware order]

## Out of scope for this review
[Only if relevant — things intentionally not recommended now]
```

## Work package rules

Each item in **Now / Next / Later** must be delegatable as a standalone task:
- one clear goal
- bounded scope (avoid "refactor everything")
- explicit success criteria
- verification steps (`npm test`, `npm run test:coverage` when logic changed — [docs/reference/testing.md](../../../docs/reference/testing.md), specific HTTP/integration checks, build/lint, manual UI checks)

Prefer small, reviewable packages over large rewrites.

## Review quality bar

Before finishing, verify:
- Every **Critical** and **High** finding has a matching work package in **Now** or **Next**
- Findings are backed by repo evidence, not generic best-practice slogans
- Every finding maps to practice section **1–13**
- The plan distinguishes **correctness bugs**, **architecture debt**, and **future scalability**
- Doc drift is called out when `docs/*` no longer matches code
- You did not propose large abstractions unless real pain exists in the codebase

## Constraints

- Default mode: **analysis and planning only**
- Do not edit code, docs, CI, or tests unless the user explicitly asks to implement fixes
- Do not create commits or PRs unless explicitly requested
- Do not duplicate long content from `docs/*`; link to the relevant doc instead
- Keep the final plan actionable enough that another agent or developer can execute it without re-auditing the whole repo

Prioritize the hot-spot table in [checklist.md](checklist.md) when the repo changed since the last review.
