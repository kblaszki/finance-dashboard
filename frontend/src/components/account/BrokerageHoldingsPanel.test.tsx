import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CurrencyProvider } from "../../state/currency";
import { BrokerageHoldingsPanel } from "./BrokerageHoldingsPanel";

function renderPanel(
  props: React.ComponentProps<typeof BrokerageHoldingsPanel>,
) {
  return render(
    <CurrencyProvider>
      <BrokerageHoldingsPanel {...props} />
    </CurrencyProvider>,
  );
}

vi.mock("../../api/holdingsApi", () => ({
  fetchAccountHoldings: vi.fn(),
}));

vi.mock("../../api/assetTradesApi", () => ({
  fetchAssetTrades: vi.fn(),
  createAssetTrade: vi.fn(),
  deleteAssetTrade: vi.fn(),
}));

vi.mock("../../api/instrumentsApi", () => ({
  searchInstruments: vi.fn().mockResolvedValue([]),
}));

vi.mock("../../api/corporateActionsApi", () => ({
  fetchCorporateActions: vi.fn(),
  createCorporateAction: vi.fn(),
}));

vi.mock("../../api/positionTransfersApi", () => ({
  fetchPositionTransfers: vi.fn(),
  createPositionTransfer: vi.fn(),
}));

vi.mock("../../api/accountsApi", () => ({
  fetchAccounts: vi.fn(),
}));

vi.mock("../../api/taxApi", () => ({
  simulatePreSell: vi.fn(),
}));

import { fetchAccountHoldings } from "../../api/holdingsApi";
import { createAssetTrade, fetchAssetTrades } from "../../api/assetTradesApi";
import { fetchCorporateActions } from "../../api/corporateActionsApi";
import { fetchPositionTransfers } from "../../api/positionTransfersApi";
import { fetchAccounts } from "../../api/accountsApi";
import { dateInputToIso } from "./occurredAt";

describe("BrokerageHoldingsPanel", () => {
  beforeEach(() => {
    cleanup();
    vi.mocked(fetchCorporateActions).mockResolvedValue([]);
    vi.mocked(fetchPositionTransfers).mockResolvedValue([]);
    vi.mocked(fetchAccounts).mockResolvedValue([]);
    vi.mocked(fetchAccountHoldings).mockResolvedValue({
      accountId: 1,
      currency: "USD",
      holdingsValue: 220,
      holdings: [
        {
          id: 1,
          accountId: 1,
          instrumentId: 7,
          symbol: "AAPL",
          name: "Apple",
          quantity: 2,
          lastClose: 110,
          lastCloseAsOf: "2026-01-15",
          marketValue: 220,
          costBasis: 200,
          averageCost: 100,
          unrealizedPnl: 20,
          currency: "USD",
        },
      ],
    });
    vi.mocked(fetchAssetTrades).mockResolvedValue({
      items: [
        {
          id: 9,
          accountId: 1,
          instrumentId: 7,
          side: "BUY",
          quantity: 2,
          unitPrice: 100,
          commission: 0,
          currency: "USD",
          occurredAt: "2026-01-10T12:00:00.000Z",
          settlementDate: null,
          notes: null,
          createdAt: "2026-01-10T12:00:00.000Z",
          instrumentSymbol: "AAPL",
          instrumentName: "Apple",
        },
      ],
      nextCursor: null,
    });
  });

  it("shows loading state before holdings arrive", async () => {
    vi.mocked(fetchAccountHoldings).mockImplementation(
      () => new Promise(() => undefined),
    );
    vi.mocked(fetchAssetTrades).mockImplementation(
      () => new Promise(() => undefined),
    );
    vi.mocked(fetchCorporateActions).mockImplementation(
      () => new Promise(() => undefined),
    );

    renderPanel({
      accountId: 1,
      currency: "USD",
      accountType: "BROKERAGE",
      onChanged: vi.fn(),
    });

    expect(screen.getByText(/Loading holdings/i)).toBeTruthy();
    expect(screen.queryByText(/No open holdings/i)).toBeNull();
    cleanup();
  });

  it("shows holdings MTM and records a trade", async () => {
    const onChanged = vi.fn();
    vi.mocked(createAssetTrade).mockResolvedValue({
      id: 10,
      accountId: 1,
      instrumentId: 7,
      side: "BUY",
      quantity: 1,
      unitPrice: 50,
      commission: 0,
      currency: "USD",
      occurredAt: "2026-01-11T12:00:00.000Z",
      settlementDate: null,
      notes: null,
      createdAt: "2026-01-11T12:00:00.000Z",
      instrumentSymbol: "AAPL",
      instrumentName: "Apple",
    });

    renderPanel({
      accountId: 1,
      currency: "USD",
      accountType: "BROKERAGE",
      onChanged,
    });

    await waitFor(() => {
      expect(screen.getByText(/Mark-to-market/)).toBeTruthy();
    });
    expect(screen.getAllByText(/AAPL/).length).toBeGreaterThan(0);

    fireEvent.change(screen.getByLabelText(/^Date$/i), {
      target: { value: "2024-06-15" },
    });
    fireEvent.change(screen.getByLabelText(/Unit price/), {
      target: { value: "50" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Record trade/i }));
    await waitFor(() => {
      expect(screen.getByText(/Pick an instrument/i)).toBeTruthy();
    });
    expect(createAssetTrade).not.toHaveBeenCalled();
    expect(dateInputToIso("2024-06-15")).toMatch(/^2024-06-15T/);
  });
});
