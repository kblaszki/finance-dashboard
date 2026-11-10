import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { taxOverviewFixture } from "../api/fixtures/apiContracts";
import { CurrencyProvider } from "../state/currency";
import { TaxOverviewPage } from "./TaxOverviewPage";

vi.mock("../api/taxApi", () => ({
  fetchTaxOverview: vi.fn(),
  fetchWrapperEvents: vi.fn(),
  freezePit38Report: vi.fn(),
  freezePitZg: vi.fn(),
  freezeCryptoPit: vi.fn(),
  downloadPitZgCsv: vi.fn(),
  downloadCryptoPitCsv: vi.fn(),
  downloadRentalCsv: vi.fn(),
  createWrapperEvent: vi.fn(),
  deleteWrapperEvent: vi.fn(),
}));

vi.mock("../api/accountsApi", () => ({
  fetchAccounts: vi.fn(),
}));

import { fetchAccounts } from "../api/accountsApi";
import { fetchTaxOverview, fetchWrapperEvents } from "../api/taxApi";

function renderOverview(year = 2025) {
  return render(
    <CurrencyProvider>
      <MemoryRouter initialEntries={[`/tax/${year}/overview`]}>
        <Routes>
          <Route path="/tax/:year/overview" element={<TaxOverviewPage />} />
        </Routes>
      </MemoryRouter>
    </CurrencyProvider>,
  );
}

describe("TaxOverviewPage", () => {
  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
    vi.mocked(fetchTaxOverview).mockResolvedValue({
      ...taxOverviewFixture,
      stale: true,
      derivativesNotice: {
        show: true,
        instruments: [
          {
            instrumentId: 9,
            symbol: "OPT1",
            name: "Option One",
            assetClass: "OPTION",
            reason: "derivative-like",
          },
        ],
      },
    });
    vi.mocked(fetchWrapperEvents).mockResolvedValue([]);
    vi.mocked(fetchAccounts).mockResolvedValue([]);
  });

  it("renders pit38Form table and banners from overview payload", async () => {
    renderOverview(2025);

    await waitFor(() => {
      expect(fetchTaxOverview).toHaveBeenCalledWith(2025, "live");
    });

    expect(
      await screen.findByRole("heading", { name: /tax overview · 2025/i }),
    ).toBeTruthy();
    expect(
      screen.getByRole("heading", { name: /pit-38 – do zapłaty/i }),
    ).toBeTruthy();
    expect(screen.getByText(/podatek należny \(papiery\)/i)).toBeTruthy();
    expect(screen.getByText(/razem do zapłaty/i)).toBeTruthy();
    expect(
      screen.getByText(/pit-38 snapshot is stale relative to current trades/i),
    ).toBeTruthy();
    expect(
      screen.getByText(/possible derivative-like instruments detected/i),
    ).toBeTruthy();
    expect(screen.getByText(/OPT1/)).toBeTruthy();
  });
});
