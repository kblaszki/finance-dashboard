---
diataxis: explanation
use_when: Understanding Polish personal capital-gains tax model, PIT-38 vs withheld-at-source, wrappers, filing-grade rule matrix
audience: both
related_docs:
  - docs/how-to/tax-year-workflow.md
  - docs/explanation/fifo-cost-basis.md
  - docs/explanation/holdings-market-architecture.md
  - mvp/CHECKLIST.md
related_code:
  - backend/src/domain/taxRuleset.ts
  - backend/src/domain/pit38.ts
  - backend/src/domain/pit38FormFields.ts
  - backend/src/domain/taxLossCarryforward.ts
  - backend/src/domain/corporateActions.ts
  - backend/src/domain/positionTransfers.ts
  - backend/src/domain/preSellSimulator.ts
  - backend/src/domain/taxSnapshot.ts
  - backend/src/domain/lots.ts
  - backend/src/domain/fx.ts
---

# Polish personal tax model (capital markets)

Hub: [docs/README.md](../README.md). How-to: [tax-year-workflow.md](../how-to/tax-year-workflow.md). FIFO mapping: [fifo-cost-basis.md](fifo-cost-basis.md).

## Disclaimer

This product is a **versioned ledger helper**: PIT-38 applies a documented ruleset to brokerage FIFO lots; PIT/ZG, crypto, and rental are **lean** estimates. It is **not** a full tax return, legal advice, or an e-Deklaracje client. The taxpayer remains responsible for the return filed with the tax office.

Use the official name **podatek od zysków kapitałowych** / **PIT-38**. Do not use the colloquial “Belka” in product copy.

## Regimes we model

| Regime | Typical form / rate | In-app source | Phase |
|--------|---------------------|---------------|-------|
| Securities capital gains | PIT-38, **19%** flat | `AssetTrade` SELL + `Lot`/`LotClose` on `BROKERAGE` | 1 |
| Interest / coupons / PL dividends / domestic fund redemptions | 19% zryczałtowany, usually **withheld at source** | Outside tax report for now (backlog FR-027) | backlog |
| IKE / IKZE / PPK wrappers | Generally outside PIT-38 until withdrawal | Account type + later withdrawal events | 1 lite / 6 full (`MVP-060`) |
| Crypto | PIT-38 część E (lean) | CRYPTO account FIFO sells + overview/CSV | 5 lean (`FR-043`) |
| Rental | PIT-36 / ryczałt helpers | REAL_ESTATE cash + rentalTaxMethod | 5 lean (`FR-026`) |
| Foreign-source aggregates | PIT/ZG helper | `CashTransaction.sourceCountry` INCOME lean + overview/CSV | 5 lean (`FR-028`) |

## Ruleset versioning

Code and snapshots stamp `rulesetVersion` as `pl-tax-{YYYY}.{n}` (e.g. `pl-tax-2026.13`). Changing a Phase 1–5 rule bumps `n` for that calendar year. Frozen `TaxYearSnapshot` rows keep the version used at freeze time. Patch `.13` = remove Belka lean section; capital-gains naming only.

## Rule matrix (Phase 1–5 lean implemented)

Citations refer to **Ustawa z dnia 26 lipca 1991 r. o podatku dochodowym od osób fizycznych** (ustawa o PIT), as commonly applied to capital gains. Article numbers are anchors for implementers; always verify the consolidated text for the tax year.

| RuleId | Product rule | Legal / practice anchor | Implemented in | Tax years |
|--------|--------------|-------------------------|----------------|-----------|
| `PIT38-RATE` | Tax due = **19%** × max(0, year net capital gain after applied carryforward) | Ustawa o PIT — zryczałtowany podatek od zysków z kapitałów pieniężnych (m.in. art. **30b**; przychody z art. **17** ust. 1 pkt 6) | `taxRuleset.ts`, `pit38.ts` | 2024+ via ruleset |
| `PIT38-YEAR` | Tax year = calendar year; trade bucketing uses **Europe/Warsaw** calendar date of `AssetTrade.occurredAt` | Rok podatkowy = rok kalendarzowy | `pit38.ts` | all |
| `FIFO-SAME-INSTR` | Cost matching FIFO per holding (`accountId`+`instrumentId`) via `Lot`/`LotClose` — no LIFO/average | Ustalona praktyka FIFO dla rozchodu tych samych instrumentów w ewidencji | `lots.ts` + `pit38.ts` | all |
| `COST-BASIS` | Cost = Σ(qty×unitCost + pro-rated commissionOpen); sell costs = SELL commission | Koszty uzyskania przychodu: cena nabycia + koszty nabycia/zbycia | `lots.realizedPnl`, `pit38.ts` | all |
| `PROCEEDS` | Proceeds = qty×unitPrice (gross); net P&L via `realizedPnl` | Przychód ze zbycia papierów wartościowych | `pit38.ts` | all |
| `FX-NBP-D-1` | Non-PLN → PLN using NBP mid from last quoted day **on or before the calendar day preceding** the FX as-of Warsaw date; missing mid → fail-closed | Ustawa o PIT — przeliczanie walut obcych kursem średnim NBP z ostatniego dnia roboczego poprzedzającego dzień uzyskania przychodu / poniesienia kosztu (m.in. art. **11a**) | `taxFx.ts` + `fxRates.getMidOnOrBefore` | all |
| `FX-COST-ACQ` | **Cost** slices convert at D-1 of each lot’s `openedAt` Warsaw date; **proceeds** and **sell commission** use disposal FX as-of | art. **11a** (separate revenue vs cost dates) | `taxFx.costSlicesToPln`, `pit38.ts`, `cryptoPit.ts`, `preSellSimulator.ts` | `.12`+ |
| `TRADE-DATE` | Year bucketing from Warsaw date of `occurredAt` (no silent year moves via settlement) | Product rule | `pit38.ts` | all |
| `FX-DATE-SETTLEMENT` | Disposal FX as-of Warsaw date of `settlementDate` when set; else `occurredAt` | Product clarification for proceeds/fees | `pit38.ts` (`fxWarsawYmd`) | Phase 2+ |
| `LOSS-CF-5Y` | Prior-year capital losses usable in the following **5** tax years | art. **9** ust. 3 | `taxLossCarryforward.ts` | Phase 2+ |
| `LOSS-CF-50PCT` | Default: in one tax year, from a given origin year’s loss, deduct ≤ **50%** of that year’s **original** loss amount | art. **9** ust. 3 | `taxLossCarryforward.ts` | Phase 2+ |
| `LOSS-CF-LUMP` | Optional user election `lumpSumTaxYear`: in that year only, deduct up to **min(remaining, 5_000_000 PLN, gain)** instead of the 50% cap | art. **9** ust. 3 alternative | `taxLossCarryforward.ts` | `.12`+ |
| `LOSS-CF-FIFO-YEAR` | Apply remaining balances **oldest `originYear` first** against positive `realizedPnlPln` before `taxDue` | Product + practice | `taxLossCarryforward.ts`, `pit38.ts` | Phase 2+ |
| `WRAPPER-EXCLUDE` | Sells on `IKE`/`IKZE` excluded from PIT-38 totals; listed under `exclusions` | Dochody w IKE/IKZE zasadniczo poza PIT-38 do wypłaty (ustawy o IKE/IKZE) | `pit38.ts` | Phase 1 lite |
| `SAME-CCY-V1` | Trades remain same-currency as brokerage v1; FX still converts account ccy → PLN | Align with holdings architecture | trade gate + `pit38.ts` | Phase 1 |
| `SNAPSHOT` | Freeze writes `TaxYearSnapshot` (hash + payload + rulesetVersion); live hash ≠ frozen → stale; hash covers SELL trades + CF rows; overview/calendar show correction banners + re-freeze | Audyt / korekty (FR-048) | `taxSnapshot.ts`, TaxOverview/Calendar UI | Phase 1+6 lite |
| `SPLIT-LOT-SCALE` | Stock split: open lot `quantityOpen` × ratio, `unitCost` ÷ ratio; Σ(qty×cost) preserved; no realization | Non-taxable cost-basis reorganization | `corporateActions.ts` | Phase 4+ |
| `CA-AUDIT-ONLY` | Merger/spinoff Phase 4 = audit row only (no lot mutation) | Avoid silent wrong P&L | `corporateActions.ts` | Phase 4+ |
| `CA-NO-PIT38-SELL` | Corporate action never creates a taxable SELL | Distinct from disposal | `corporateActions.ts` | Phase 4+ |
| `POS-XFER-NO-SELL` | Inter-brokerage move of open qty is non-taxable; no PIT-38 sell row | Non-disposal transfer of cost basis | `positionTransfers.ts` | Phase 4b+ |
| `POS-XFER-FIFO-COST` | Destination lots inherit FIFO slice `unitCost`, `openedAt`, commission share | Preserve acquisition cost | `positionTransfers.ts` | Phase 4b+ |
| `DERIV-NOTICE` | Informational banner when holdings/sells look derivative-like; no pricing; no PIT-38 inclusion change | Product boundary vs unsupported instruments | `derivativesNotice.ts`, `pit38.ts` | Phase 5+ |
| `PITZG-BY-COUNTRY` | Foreign INCOME with `sourceCountry` set and ≠ `PL`, grouped by country in PLN (NBP D-1); missing country fail-soft via `unassignedIncomeCount`; IKE/IKZE excluded; freeze via `reportType=pit_zg` | PIT/ZG annex practice (country of source) | `pitZg.ts`, `taxSnapshot.ts`, `taxOverview.ts` | Phase 5 lean+ |
| `CRYPTO-PIT-FIFO` | CRYPTO-account SELL FIFO → separate crypto PIT section (19% estimate); **lean securities-style model** (not annual crypto revenues/costs + cost CF; crypto↔crypto not modeled); not merged into PIT-38 securities totals | Product boundary vs securities | `cryptoPit.ts` | Phase 5 lean+ |
| `RENTAL-CASH-LEAN` | REAL_ESTATE INCOME/EXPENSE cash → year helper; optional RYCZALT/SKALA note | Product lean vs FR-030/044 | `rental.ts` | Phase 5 lean+ |
| `NO-SUBMIT` | No e-Deklaracje / XML / e-Urząd | Product boundary | n/a | all |
| `PIT38-FORM-FIELDS` | Overview `pit38Form` maps securities → część C/D (poz. 20–35) and crypto → część E (poz. 36–45); all sells default to poz. 22/23 (no PIT-8C import); tax due sum = poz. 35 + poz. 45 with no cross-compensation | Broszura MF do PIT-38 (układ 2025) | `pit38FormFields.ts`, `taxOverview.ts` | `.13`+ |
| `PIT38-ROUND` | Form bases and tax (poz. 31/33/35 and 41/43/45) round to full złoty (half-up) | Broszura MF — zaokrąglenie do pełnych złotych | `pit38FormFields.roundToFullZl` | `.13`+ |

**Carryforward register:** rows are **user-asserted** (broker PIT-8C / prior returns), not auto-inferred from app history. Live/frozen reports expose **computed** `carryforwardAppliedPln` / `carryforwardApplications[]`; remaining balances are edited only via CRUD (not auto-decremented on GET or freeze). Optional `lumpSumTaxYear` elects the ≤5M path for that origin in one year within the 5-year window.

**Pre-sell simulator:** dry-run FIFO against open lots; `incrementalTaxPln` = 19% × max(0, pnlPln) (marginal, not a full-year recompute). Domain: `preSellSimulator.ts`.

**Withheld at source (out of report):** bank interest, retail SP bond coupons/redemption, Polish dividends, domestic TFI redemptions — institution withholds; backlog FR-027 may later summarize amounts for awareness only.

**PIT/ZG lean:** optional `sourceCountry` on INCOME cash; `buildPitZgSection` + overview/`GET …/pit-zg` + CSV/freeze (`reportType=pit_zg`).

**Crypto PIT lean:** CRYPTO-account FIFO sells (securities-style lots); disclaimer states this is **not** the full Polish crypto annual cost model. Overview/`GET …/crypto-pit` + CSV/freeze (`reportType=crypto_pit`). Separate from securities PIT-38 totals (form część E).

**Rental helper lean:** REAL_ESTATE cash income/expense + optional `rentalTaxMethod`; overview/`GET …/rental` + CSV (live only).

**Multi-report freeze:** PIT-38, PIT/ZG, and crypto each freeze independently. Overview `mode=frozen` fails closed when any of those three snapshots is missing (no silent live fallback).

## Phase roadmap (rule extensions)

| Phase | Add to matrix | FR / MVP |
|-------|---------------|----------|
| 2 | *(shipped)* Loss carryforward ≤50%/year, 5-year window; settlementDate FX; pre-sell sim; sell-row polish | FR-042, FR-050, FR-023 polish |
| 3 | *(removed)* Belka lean from mapped INCOME — replaced by backlog FR-027 withheld-at-source summary | FR-027 backlog |
| 4 | *(shipped lean)* Stock splits + merger/spinoff audit | FR-040 |
| 4b | *(shipped)* Position transfers between owned BROKERAGE accounts | FR-041 |
| 5 lean | *(shipped)* Overview + checklist + derivatives + PIT/ZG + crypto PIT + rental helper + wrapper events lite | FR-046, FR-045, FR-025, FR-028, FR-043, FR-026, MVP-060 lite |
| 5 full | Property sales / richer rental still planned | FR-030, FR-044 |
| 6 | Wrapper withdrawal tax + PPK/limits still planned; FR-048 overview/calendar UX *(shipped lite)* | MVP-060 full, FR-048 |

## Related

- [holdings-market-architecture.md](holdings-market-architecture.md) — lots / trades as-built
- [mvp/features/tax/](../../mvp/features/tax/) — product checklist briefs
