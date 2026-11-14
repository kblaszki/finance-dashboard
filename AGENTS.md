# Agent guide (finance-dashboard)

Token-aware index — open [docs/README.md](docs/README.md) for the Diátaxis compass; do not duplicate [README.md](README.md) here.

**Code baseline:** JWT auth, multi-type accounts, category tree + tags, cash ledger + transfers, CSV import (column map, presets, dedup, description suggest), statistics, NBP FX domain, Markets (curated allowlist + TD catalog add, watchlist, EOD history), brokerage holdings MTM + FIFO asset trades (demo seed includes BUY/SELL history), corporate actions (splits) + brokerage position transfers, Polish retail treasury bond positions on `TREASURY_BONDS` (gross in net worth; capital gains tax estimate on card), precious-metal bullion on `PRECIOUS_METAL` (Yahoo futures MTM; gross in net worth), PIT-38 versioned helper (`/tax/:year/overview` hub, `/tax/:year`, calendar checklist, freeze snapshot, CSV; acquisition-date FX for costs; IKE/IKZE excluded; derivatives notice informational), PIT/ZG lean (INCOME `sourceCountry` by country + CSV), crypto PIT lean (securities-style FIFO) on CRYPTO accounts, rental helper on REAL_ESTATE, IKE/IKZE wrapper events. Product backlog (may say “done” for future intent): [mvp/CHECKLIST.md](mvp/CHECKLIST.md) — do not treat checklist status as shipped code without checking the tree.

## MVP feature map

| Doc | Use when |
|-----|----------|
| [mvp/CHECKLIST.md](mvp/CHECKLIST.md) | Product capability checklist (backlog) |
| [mvp/README.md](mvp/README.md) | Conventions and domains |

Shipped FR map: [docs/reference/requirements.md](docs/reference/requirements.md).

## Docs (on-demand)

### Meta

| Doc | Use when |
|-----|----------|
| [docs/README.md](docs/README.md) | Diátaxis hub and AI reading order |
| [docs/meta/code-map.md](docs/meta/code-map.md) | Domain → primary code paths |

### Tutorials

| Doc | Use when |
|-----|----------|
| [docs/tutorials/first-run.md](docs/tutorials/first-run.md) | First local install and login |
| [docs/tutorials/demo-seed.md](docs/tutorials/demo-seed.md) | Demo user + sample portfolio (re-run wipes) |

### How-to

| Doc | Use when |
|-----|----------|
| [docs/how-to/add-api-endpoint.md](docs/how-to/add-api-endpoint.md) | New REST endpoint end-to-end |
| [docs/how-to/add-prisma-model.md](docs/how-to/add-prisma-model.md) | Schema / model change |
| [docs/how-to/add-ui-page.md](docs/how-to/add-ui-page.md) | New UI page/route |
| [docs/how-to/run-tests-and-coverage.md](docs/how-to/run-tests-and-coverage.md) | Verify before finishing logic work |
| [docs/how-to/account-settings.md](docs/how-to/account-settings.md) | Profile, email, password |
| [docs/how-to/budgets-and-categories.md](docs/how-to/budgets-and-categories.md) | Category tree + cash tags (`/tags`) |
| [docs/how-to/internal-transfers.md](docs/how-to/internal-transfers.md) | Move cash between owned accounts |
| [docs/how-to/import-csv-column-map.md](docs/how-to/import-csv-column-map.md) | Map arbitrary CSV columns + description category suggest on account Upload |
| [docs/how-to/dashboard-and-statistics.md](docs/how-to/dashboard-and-statistics.md) | Dashboard KPIs, net worth, rolling 12m, statistics period/chart/breakdown |
| [docs/how-to/markets-watchlist.md](docs/how-to/markets-watchlist.md) | Allowlist seed, history/quotes, `/markets` catalog add + favorites |
| [docs/how-to/brokerage-asset-trades.md](docs/how-to/brokerage-asset-trades.md) | Brokerage BUY/SELL, holdings MTM, FIFO lots |
| [docs/how-to/corporate-actions.md](docs/how-to/corporate-actions.md) | Stock splits + audit-only merger/spinoff |
| [docs/how-to/position-transfers.md](docs/how-to/position-transfers.md) | Brokerage position transfers (FIFO cost preserved) |
| [docs/how-to/tax-calendar.md](docs/how-to/tax-calendar.md) | Tax filing checklist / calendar |
| [docs/how-to/treasury-bonds.md](docs/how-to/treasury-bonds.md) | Polish retail SP bond lots on TREASURY_BONDS |
| [docs/how-to/precious-metals.md](docs/how-to/precious-metals.md) | Investment bullion on PRECIOUS_METAL (Yahoo GC=F/SI=F/…) |
| [docs/how-to/tax-year-workflow.md](docs/how-to/tax-year-workflow.md) | PIT-38 live/freeze/CSV for a tax year |
| [docs/explanation/tax-pl.md](docs/explanation/tax-pl.md) | PL tax regimes + filing-grade rule matrix (law anchors) |
| [docs/explanation/fifo-cost-basis.md](docs/explanation/fifo-cost-basis.md) | FIFO lots as tax cost basis |
| [docs/how-to/write-integration-tests.md](docs/how-to/write-integration-tests.md) | HTTP / integration tests |
| [docs/how-to/private-deploy.md](docs/how-to/private-deploy.md) | Private single-user deploy |

### Reference

| Doc | Use when |
|-----|----------|
| [docs/reference/api.md](docs/reference/api.md) | REST route catalog |
| [docs/reference/domain.md](docs/reference/domain.md) | Prisma models |
| [docs/reference/frontend.md](docs/reference/frontend.md) | UI routes and API clients |
| [docs/reference/testing.md](docs/reference/testing.md) | Test pyramid, coverage, CI |
| [docs/reference/requirements.md](docs/reference/requirements.md) | Shipped FRs vs mvp backlog |
| [docs/reference/environment.md](docs/reference/environment.md) | Env vars, rate limits, prod guards |
| [docs/reference/scripts.md](docs/reference/scripts.md) | CLI backup, create-user, seed, migrate |

### Explanation

| Doc | Use when |
|-----|----------|
| [docs/explanation/architecture.md](docs/explanation/architecture.md) | Auth, request flow, modules |
| [docs/explanation/holdings-market-architecture.md](docs/explanation/holdings-market-architecture.md) | Holdings / lots / MTM as-built (+ remaining gaps) |
| [docs/explanation/fullstack-practices.md](docs/explanation/fullstack-practices.md) | Fullstack practices rubric |

## Cursor rules

- Always: `.cursor/rules/golden-rule.mdc`, `project-context.mdc`, `verification.mdc`
- On file match: `backend.mdc`, `frontend.mdc`, `docs-maintenance.mdc`, `markdown.mdc`
- Human setup: [README.md](README.md)

## Skills

| Skill | Use when |
|-------|----------|
| [.cursor/skills/docs-reader/SKILL.md](.cursor/skills/docs-reader/SKILL.md) | Daily AI doc reading — pick ≤3 files |
| [.cursor/skills/docs-author/SKILL.md](.cursor/skills/docs-author/SKILL.md) | Add a new Diátaxis page |
| [.cursor/skills/docs-audit/SKILL.md](.cursor/skills/docs-audit/SKILL.md) | Check docs vs code drift |
| [.cursor/skills/docs-sync-during-work/SKILL.md](.cursor/skills/docs-sync-during-work/SKILL.md) | **Required** — update docs in the same chunk as significant code changes |
| [.cursor/skills/fullstack-architecture-review/SKILL.md](.cursor/skills/fullstack-architecture-review/SKILL.md) | Periodic fullstack architecture audit |
| [.cursor/skills/css-ui-review/SKILL.md](.cursor/skills/css-ui-review/SKILL.md) | Exhaustive CSS/UI review — every component, chart, viewport, theme — then fix + unify styles |
| [.cursor/skills/ux-product-review/SKILL.md](.cursor/skills/ux-product-review/SKILL.md) | UX / product review — user needs vs pages, IA, section order, charts; asks preferences, then redesigns in chunks |
| [.cursor/skills/mvp-add-feature/SKILL.md](.cursor/skills/mvp-add-feature/SKILL.md) | Add a capability to `mvp/` + CHECKLIST |
| [.cursor/skills/mvp-review/SKILL.md](.cursor/skills/mvp-review/SKILL.md) | Audit MVP checklist vs files vs code |
| [.cursor/skills/mvp-scope-implementer/SKILL.md](.cursor/skills/mvp-scope-implementer/SKILL.md) | Implement from local `plans/<root>/` scope docs |

## Do not commit

- `backend/.env`, `**/dev.db`, local SQLite files
- `plans/` — local work-in-progress only (gitignored); never link to it from committed docs (`README.md`, `docs/*`, `AGENTS.md`)
