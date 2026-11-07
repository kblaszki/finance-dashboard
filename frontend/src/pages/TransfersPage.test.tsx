import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TransfersPage } from "./TransfersPage";
import { CurrencyProvider } from "../state/currency";

vi.mock("../api/accountsApi", () => ({
  fetchAccounts: vi.fn(),
}));

vi.mock("../api/categoriesApi", async () => {
  const actual = await vi.importActual<typeof import("../api/categoriesApi")>(
    "../api/categoriesApi",
  );
  return {
    ...actual,
    fetchCategories: vi.fn(),
  };
});

vi.mock("../api/transfersApi", async () => {
  const actual = await vi.importActual<typeof import("../api/transfersApi")>(
    "../api/transfersApi",
  );
  return {
    ...actual,
    fetchTransfers: vi.fn(),
    createTransfer: vi.fn(),
    updateTransfer: vi.fn(),
    deleteTransfer: vi.fn(),
    exportTransfersCsv: vi.fn(),
    previewTransfersImport: vi.fn(),
    importTransfersCsv: vi.fn(),
  };
});

import { fetchAccounts } from "../api/accountsApi";
import { fetchCategories } from "../api/categoriesApi";
import {
  createTransfer,
  deleteTransfer,
  exportTransfersCsv,
  fetchTransfers,
  importTransfersCsv,
  previewTransfersImport,
} from "../api/transfersApi";

const accounts = [
  {
    id: 1,
    userId: 1,
    accountType: "BANK" as const,
    name: "Checking",
    currency: "PLN",
    cashBalance: 1000,
    openingBalance: 1000,
    openingCashAsOf: null,
    description: null,
    rentalTaxMethod: null,
    totalBalance: 1000,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: 2,
    userId: 1,
    accountType: "BROKERAGE" as const,
    name: "Brokerage",
    currency: "PLN",
    cashBalance: 100,
    openingBalance: 100,
    openingCashAsOf: null,
    description: null,
    rentalTaxMethod: null,
    totalBalance: 100,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
];

function renderTransfers() {
  return render(
    <CurrencyProvider>
      <MemoryRouter initialEntries={["/transfers"]}>
        <Routes>
          <Route path="/transfers" element={<TransfersPage />} />
        </Routes>
      </MemoryRouter>
    </CurrencyProvider>,
  );
}

const transferRow = {
  id: 9,
  fromAccountId: 1,
  toAccountId: 2,
  fromCurrency: "PLN",
  toCurrency: "PLN",
  amountFrom: 25,
  amountTo: 25,
  fxRate: null as number | null,
  occurredAt: "2026-01-15T12:00:00.000Z",
  description: "Move",
  categoryId: null as number | null,
  createdAt: "2026-01-15T12:00:00.000Z",
};

describe("TransfersPage CRUD", () => {
  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
    vi.mocked(fetchAccounts).mockResolvedValue(accounts);
    vi.mocked(fetchCategories).mockResolvedValue([
      {
        id: 10,
        name: "Internal transfer",
        parentId: null,
        ledgerType: "TRANSFER",
        createdAt: "2026-01-01T00:00:00.000Z",
      },
    ]);
    vi.mocked(fetchTransfers).mockResolvedValue({
      items: [transferRow],
      nextCursor: null,
    });
    vi.mocked(createTransfer).mockResolvedValue(transferRow);
    vi.mocked(deleteTransfer).mockResolvedValue(undefined);
    vi.spyOn(window, "confirm").mockReturnValue(true);
  });

  it("creates a transfer from the create row and deletes an existing one", async () => {
    renderTransfers();
    expect(await screen.findByText("Move")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("New from account"), {
      target: { value: "1" },
    });
    fireEvent.change(screen.getByLabelText("New to account"), {
      target: { value: "2" },
    });
    fireEvent.change(screen.getByLabelText("New amount from"), {
      target: { value: "25" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add transfer" }));

    await waitFor(() => {
      expect(createTransfer).toHaveBeenCalled();
    });

    fireEvent.click(screen.getByRole("button", { name: "Delete transfer 9" }));
    await waitFor(() => {
      expect(deleteTransfer).toHaveBeenCalledWith(9);
    });
  });
});

describe("TransfersPage CSV import/export", () => {
  beforeEach(() => {
    cleanup();
    vi.mocked(fetchAccounts).mockResolvedValue(accounts);
    vi.mocked(fetchCategories).mockResolvedValue([
      {
        id: 10,
        name: "Internal transfer",
        parentId: null,
        ledgerType: "TRANSFER",
        createdAt: "2026-01-01T00:00:00.000Z",
      },
    ]);
    vi.mocked(fetchTransfers).mockResolvedValue({
      items: [],
      nextCursor: null,
    });
    vi.mocked(exportTransfersCsv).mockResolvedValue(new Blob(["csv"]));
    vi.mocked(previewTransfersImport).mockResolvedValue({
      rowCount: 1,
      accounts: [
        {
          name: "Alpha",
          currency: "PLN",
          rowCount: 1,
          suggestedAccountId: null,
        },
        {
          name: "Beta",
          currency: "PLN",
          rowCount: 1,
          suggestedAccountId: 2,
        },
      ],
      rows: [],
    });
    vi.mocked(importTransfersCsv).mockResolvedValue({
      created: 1,
      skipped: 1,
    });
    URL.createObjectURL = vi.fn(() => "blob:transfers");
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  });

  it("downloads transfers CSV", async () => {
    renderTransfers();
    await screen.findByText("Transfers");
    fireEvent.click(screen.getByRole("button", { name: "Download CSV" }));
    await waitFor(() => {
      expect(exportTransfersCsv).toHaveBeenCalled();
    });
  });

  it("maps accounts then imports with skipRows for duplicates", async () => {
    renderTransfers();
    await screen.findByText("Transfers");

    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File(["csv-body"], "transfers.csv", { type: "text/csv" });
    Object.defineProperty(file, "text", {
      value: () => Promise.resolve("csv-body"),
    });
    fireEvent.change(input, { target: { files: [file] } });

    expect(await screen.findByText("Map import accounts")).toBeTruthy();
    const continueBtn = screen.getByRole("button", {
      name: "Continue",
    }) as HTMLButtonElement;
    expect(continueBtn.disabled).toBe(true);

    fireEvent.change(screen.getByLabelText("Mapping for Alpha PLN"), {
      target: { value: "1" },
    });
    expect(continueBtn.disabled).toBe(false);

    vi.mocked(previewTransfersImport).mockResolvedValueOnce({
      rowCount: 2,
      accounts: [
        {
          name: "Alpha",
          currency: "PLN",
          rowCount: 2,
          suggestedAccountId: 1,
        },
        {
          name: "Beta",
          currency: "PLN",
          rowCount: 2,
          suggestedAccountId: 2,
        },
      ],
      rows: [
        {
          row: 1,
          occurredAt: "2024-05-01T12:00:00.000Z",
          fromAccountId: 1,
          toAccountId: 2,
          amountFrom: 100,
          amountTo: 100,
          description: "move",
          duplicate: true,
        },
        {
          row: 2,
          occurredAt: "2024-05-02T12:00:00.000Z",
          fromAccountId: 1,
          toAccountId: 2,
          amountFrom: 50,
          amountTo: 50,
          description: "new",
          duplicate: false,
        },
      ],
    });

    fireEvent.click(continueBtn);
    expect(await screen.findByText("Review transfers")).toBeTruthy();
    expect(screen.getByText("Duplicate")).toBeTruthy();

    const dupCheckbox = screen.getByLabelText(
      "Include row 1",
    ) as HTMLInputElement;
    expect(dupCheckbox.checked).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: "Import 1 transfer" }));
    await waitFor(() => {
      expect(importTransfersCsv).toHaveBeenCalledWith(
        "csv-body",
        [
          { name: "Alpha", currency: "PLN", accountId: 1 },
          { name: "Beta", currency: "PLN", accountId: 2 },
        ],
        [1],
      );
    });
    expect(
      await screen.findByText("Imported 1 transfer(s); skipped 1."),
    ).toBeTruthy();
  });
});
