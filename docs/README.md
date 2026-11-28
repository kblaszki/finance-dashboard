---
diataxis: meta
use_when: Documentation hub — Diátaxis compass and AI reading order
audience: both
---

# Documentation hub

Finance-dashboard docs follow [Diátaxis](https://diataxis.fr/): each page has one purpose.

| Mode | Need | Folder |
|------|------|--------|
| Tutorials | Learn by doing (first success) | [tutorials/](tutorials/) |
| How-to | Solve a concrete task | [how-to/](how-to/) |
| Reference | Look up facts (API, models, routes) | [reference/](reference/) |
| Explanation | Understand why | [explanation/](explanation/) |
| Meta | Agent maps (not a Diátaxis mode) | [meta/](meta/) |

**Code baseline:** JWT auth, multi-type accounts, category tree + tags, cash ledger + transfers, CSV import (column map, presets, dedup, description suggest), statistics, NBP FX domain, Markets watchlist (Twelve Data catalog + favorites), brokerage holdings MTM + FIFO asset trades, demo user with sample portfolio (incl. seeded trades). Product backlog: [mvp/CHECKLIST.md](../mvp/CHECKLIST.md) (do not treat checklist “done” as shipped code).

## AI reading order

1. [AGENTS.md](../AGENTS.md) — which docs/skills to open
2. This hub — which Diátaxis mode
3. [meta/code-map.md](meta/code-map.md) — when locating **code** paths
4. At most **one** page from tutorials / how-to / reference / explanation
5. Then the code itself

Never load all docs. Prefer reference for facts, how-to for tasks, explanation for “why”, tutorials for onboarding.

## Human entry

- Local setup and install: [README.md](../README.md)
- First run walkthrough: [tutorials/first-run.md](tutorials/first-run.md)
- Private deploy: [how-to/private-deploy.md](how-to/private-deploy.md)
- Product feature map (backlog): [mvp/CHECKLIST.md](../mvp/CHECKLIST.md)

## Tutorials

| Doc | Use when |
|-----|----------|
| [first-run.md](tutorials/first-run.md) | First local install and login |
| [demo-seed.md](tutorials/demo-seed.md) | Demo user + sample portfolio (re-run wipes demo data) |

## How-to index

| Doc | Use when |
|-----|----------|
| [add-api-endpoint.md](how-to/add-api-endpoint.md) | New REST endpoint |
| [add-prisma-model.md](how-to/add-prisma-model.md) | Schema / model change |
| [add-ui-page.md](how-to/add-ui-page.md) | New UI page |
| [run-tests-and-coverage.md](how-to/run-tests-and-coverage.md) | Verification gate |
| [account-settings.md](how-to/account-settings.md) | Profile, email, password |
| [budgets-and-categories.md](how-to/budgets-and-categories.md) | Category tree + tag cash txs |
| [shared-cost-pools.md](how-to/shared-cost-pools.md) | Split a flat or trip with someone who has no account |
| [internal-transfers.md](how-to/internal-transfers.md) | Move cash between owned accounts |
| [import-csv-column-map.md](how-to/import-csv-column-map.md) | Map arbitrary CSV columns + description category suggest on account Upload |
| [dashboard-and-statistics.md](how-to/dashboard-and-statistics.md) | Home net worth / rolling 12m; period KPIs, chart, category breakdown |
| [markets-watchlist.md](how-to/markets-watchlist.md) | Allowlist seed, history/quotes sync, `/markets` catalog add + watchlist |
| [brokerage-asset-trades.md](how-to/brokerage-asset-trades.md) | BUY/SELL on brokerage accounts, holdings MTM, FIFO |
| [corporate-actions.md](how-to/corporate-actions.md) | Stock splits + audit-only merger/spinoff on holdings |
| [position-transfers.md](how-to/position-transfers.md) | Move open qty between owned BROKERAGE accounts (FIFO cost preserved) |
| [tax-calendar.md](how-to/tax-calendar.md) | Tax-year filing checklist + informal deadline blurb |
| [treasury-bonds.md](how-to/treasury-bonds.md) | Polish retail SP bond lots on TREASURY_BONDS, valuation, capital gains tax estimate |
| [precious-metals.md](how-to/precious-metals.md) | Investment bullion lots on PRECIOUS_METAL, Yahoo futures MTM |
| [tax-year-workflow.md](how-to/tax-year-workflow.md) | PIT-38 live/freeze/CSV tax year workflow |
| [write-integration-tests.md](how-to/write-integration-tests.md) | HTTP / integration tests |
| [private-deploy.md](how-to/private-deploy.md) | Private single-user deploy |

## Reference

| Doc | Use when |
|-----|----------|
| [api.md](reference/api.md) | REST route catalog |
| [domain.md](reference/domain.md) | Prisma models |
| [frontend.md](reference/frontend.md) | UI routes and API clients |
| [testing.md](reference/testing.md) | Test pyramid, coverage, CI |
| [requirements.md](reference/requirements.md) | Shipped FRs vs mvp backlog |
| [environment.md](reference/environment.md) | Env vars, rate limits |
| [scripts.md](reference/scripts.md) | CLI and migrate deploy |

## Explanation

| Doc | Use when |
|-----|----------|
| [architecture.md](explanation/architecture.md) | Auth and request flow |
| [holdings-market-architecture.md](explanation/holdings-market-architecture.md) | Holdings / lots / MTM architecture (as-built) |
| [tax-pl.md](explanation/tax-pl.md) | Polish capital-gains / PIT-38 / wrappers model + filing-grade rule matrix |
| [fifo-cost-basis.md](explanation/fifo-cost-basis.md) | Lot/LotClose FIFO ↔ PIT-38 cost basis |
| [fullstack-practices.md](explanation/fullstack-practices.md) | Fullstack practices rubric |

## Meta

| Doc | Use when |
|-----|----------|
| [code-map.md](meta/code-map.md) | Domain → primary code paths |
