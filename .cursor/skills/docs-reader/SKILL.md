---
name: docs-reader
description: >-
  Routes reading of finance-dashboard docs when the domain is unfamiliar or
  the user asks where code or docs live. Picks a minimal file list — never
  load all docs.
disable-model-invocation: true
---

# Docs reader (Diátaxis)

Read the smallest useful set, then open code. `AGENTS.md` is already in context — do not re-read it.

## Start order

1. [docs/README.md](../../../docs/README.md) — compass, when the quadrant is unclear
2. [docs/meta/code-map.md](../../../docs/meta/code-map.md) — when locating code
3. At most one page from `docs/tutorials|how-to|reference|explanation/`

Never load all of `docs/`.

| Need | Mode | Folder |
|------|------|--------|
| Facts (routes, models, thresholds) | reference | `docs/reference/` |
| Concrete task | how-to | `docs/how-to/` |
| Why / background | explanation | `docs/explanation/` |
| First-time learning | tutorial | `docs/tutorials/` |

Use each page's `use_when` front matter before reading the body. Only open pages under `docs/{tutorials,how-to,reference,explanation,meta}/` or the hub [`docs/README.md`](../../../docs/README.md).
