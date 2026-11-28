# Finance Dashboard — Complete Visual Redesign ("Cobalt & Alabaster")

Complete static HTML/CSS visual skeleton covering **all 18 shipped subpages** of Finance Dashboard under one unified, modern design system.

## Design System Direction

- **Palette**: Crisp architectural alabaster canvas (`#F5F7FB`), elevated white cards (`#FFFFFF`), midnight navy depth hero (`#0C162B → #1E3A6D`), Electric Cobalt primary accent (`#2563EB`), and accessible semantic signals (Emerald `#059669`, Rose `#DC2626`, Amber `#D97706`, Sky `#0284C7`). Full paired **Dark Mode** (`[data-theme="dark"]`) persisted via `localStorage`.
- **Typography**: `Plus Jakarta Sans` (display & headings), `Inter` (UI body & tables), `JetBrains Mono` with `tabular-nums` (money, rates, dates, counts).
- **Navigation Architecture**:
  - 5 primary sidebar destinations (`Dashboard`, `Cashflow`, `Wealth`, `Organize`, `Settings`) + quick `Transfers` utility link.
  - Hub pill tabs for **Wealth** (`Accounts · Markets · Tax`) and **Organize** (`Categories · Tags · Shared`), plus sub-tabs for **Tax** (`Overview · PIT-38 · Calendar`).
  - Responsive sticky topbar with global reporting currency pill (`PLN / EUR / USD`) and live theme switch.

## All 18 Subpages Included

| Group | Page | Route | File |
|---|---|---|---|
| **Guest** | Landing | `/` | [`landing.html`](landing.html) |
| | Login | `/login` | [`login.html`](login.html) |
| | Register | `/register` | [`register.html`](register.html) |
| **Daily** | Dashboard | `/dashboard` | [`dashboard.html`](dashboard.html) |
| | Cashflow & Statistics | `/cashflow` | [`cashflow.html`](cashflow.html) |
| | Internal Transfers | `/transfers` | [`transfers.html`](transfers.html) |
| **Wealth** | Accounts | `/accounts` | [`accounts.html`](accounts.html) |
| | Account Detail (Brokerage / Bonds / Metals + Ledger + CSV) | `/accounts/:id` | [`account-detail.html`](account-detail.html) |
| | Markets & Watchlist | `/markets` | [`markets.html`](markets.html) |
| | Instrument Detail | `/markets/:instrumentId` | [`instrument-detail.html`](instrument-detail.html) |
| | Tax Overview | `/tax/:year/overview` | [`tax-overview.html`](tax-overview.html) |
| | Tax PIT-38 | `/tax/:year` | [`tax-pit38.html`](tax-pit38.html) |
| | Tax Calendar | `/tax/calendar` | [`tax-calendar.html`](tax-calendar.html) |
| **Organize** | Categories & Description Rules | `/organize/categories` | [`categories.html`](categories.html) |
| | Tags | `/organize/tags` | [`tags.html`](tags.html) |
| | Shared Cost Pools | `/organize/shared` | [`shared-pools.html`](shared-pools.html) |
| | Shared Pool Detail | `/organize/shared/:id` | [`shared-pool-detail.html`](shared-pool-detail.html) |
| **System** | Settings | `/settings` | [`settings.html`](settings.html) |

## Open Locally

Open [`index.html`](index.html) directly in a browser, or run `npx serve ui-concepts` and open `/redesign/`.
