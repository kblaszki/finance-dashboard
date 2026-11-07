import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  createAssetTrade,
  deleteAssetTrade,
  fetchAssetTrades,
  type AssetTrade,
  type AssetTradeSide,
  type CreateAssetTradeInput,
} from "../../api/assetTradesApi";
import { fetchAccounts, type Account } from "../../api/accountsApi";
import {
  createCorporateAction,
  fetchCorporateActions,
  type CorporateActionKind,
} from "../../api/corporateActionsApi";
import {
  fetchAccountHoldings,
  type AccountHolding,
} from "../../api/holdingsApi";
import { searchInstruments, type Instrument } from "../../api/instrumentsApi";
import {
  createPositionTransfer,
  fetchPositionTransfers,
} from "../../api/positionTransfersApi";
import {
  simulatePreSell,
  type PreSellSimulatorResult,
} from "../../api/taxApi";
import { useAsyncData } from "../../hooks/useAsyncData";
import { formatMoney } from "../../utils/format";
import { StatusBlock } from "../ui/StatusBlock";
import {
  dateInputToIso,
  defaultOccurredAtValue,
  formatOccurredAt,
} from "./occurredAt";

type Props = {
  accountId: number;
  currency: string;
  /** Account type; pre-sell + position transfers are BROKERAGE-only. */
  accountType: string;
  onChanged: () => void;
};

export function BrokerageHoldingsPanel(props: Props) {
  const { accountId, currency, accountType, onChanged } = props;
  const isBrokerage =
    String(accountType).trim().toUpperCase() === "BROKERAGE";
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [taxEstimate, setTaxEstimate] = useState<PreSellSimulatorResult | null>(
    null,
  );

  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<Instrument[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [instrumentId, setInstrumentId] = useState<number | null>(null);
  const [instrumentLabel, setInstrumentLabel] = useState("");
  const [side, setSide] = useState<AssetTradeSide>("BUY");
  const [quantity, setQuantity] = useState("1");
  const [unitPrice, setUnitPrice] = useState("");
  const [commission, setCommission] = useState("0");
  const [occurredAt, setOccurredAt] = useState(defaultOccurredAtValue);

  const [caKind, setCaKind] = useState<CorporateActionKind>("SPLIT");
  const [caInstrumentId, setCaInstrumentId] = useState("");
  const [caRatioNum, setCaRatioNum] = useState("2");
  const [caRatioDen, setCaRatioDen] = useState("1");
  const [caEffectiveAt, setCaEffectiveAt] = useState(defaultOccurredAtValue);
  const [caNotes, setCaNotes] = useState("");

  const [xferInstrumentId, setXferInstrumentId] = useState("");
  const [xferToAccountId, setXferToAccountId] = useState("");
  const [xferQuantity, setXferQuantity] = useState("");
  const [xferEffectiveAt, setXferEffectiveAt] = useState(
    defaultOccurredAtValue,
  );
  const [xferNotes, setXferNotes] = useState("");

  const loadHoldings = useCallback(() => fetchAccountHoldings(accountId), [
    accountId,
  ]);
  const {
    data: holdingsData,
    error: holdingsError,
    loading: holdingsLoading,
    reload: reloadHoldings,
  } = useAsyncData(loadHoldings);

  const loadTrades = useCallback(
    () => fetchAssetTrades(accountId, { limit: 50 }),
    [accountId],
  );
  const {
    data: tradesPage,
    error: tradesError,
    loading: tradesLoading,
    reload: reloadTrades,
  } = useAsyncData(loadTrades);

  const loadCa = useCallback(
    () => fetchCorporateActions(accountId),
    [accountId],
  );
  const {
    data: caRows,
    error: caError,
    loading: caLoading,
    reload: reloadCa,
  } = useAsyncData(loadCa);

  const loadXfers = useCallback(
    () => fetchPositionTransfers(accountId),
    [accountId],
  );
  const {
    data: xferRows,
    error: xferError,
    loading: xferLoading,
    reload: reloadXfers,
  } = useAsyncData(loadXfers);

  const loadAccounts = useCallback(() => fetchAccounts(), []);
  const { data: accountsData } = useAsyncData(loadAccounts);

  function reloadPanel() {
    reloadHoldings();
    reloadTrades();
    reloadCa();
    reloadXfers();
  }

  useEffect(() => {
    const q = query.trim();
    if (q.length < 1) {
      setHits([]);
      setSearchError(null);
      return;
    }
    const handle = window.setTimeout(() => {
      void searchInstruments({ q, limit: 8, scope: "catalog" })
        .then((rows) => {
          setHits(rows);
          setSearchError(null);
        })
        .catch((err: unknown) => {
          setHits([]);
          setSearchError(
            err instanceof Error ? err.message : "Instrument search failed",
          );
        });
    }, 250);
    return () => window.clearTimeout(handle);
  }, [query]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (instrumentId == null) {
      setFormError("Pick an instrument");
      return;
    }
    const qty = Number(quantity);
    const price = Number(unitPrice);
    const fee = Number(commission);
    if (!Number.isFinite(qty) || qty <= 0) {
      setFormError("quantity must be positive");
      return;
    }
    if (!Number.isFinite(price) || price <= 0) {
      setFormError("unitPrice must be positive");
      return;
    }
    if (!Number.isFinite(fee) || fee < 0) {
      setFormError("commission must be ≥ 0");
      return;
    }

    let occurredAtIso: string;
    try {
      occurredAtIso = dateInputToIso(occurredAt);
    } catch {
      setFormError("Invalid date");
      return;
    }

    const input: CreateAssetTradeInput = {
      instrumentId,
      side,
      quantity: qty,
      unitPrice: price,
      commission: fee,
      occurredAt: occurredAtIso,
    };
    setBusy(true);
    setFormError(null);
    setTaxEstimate(null);
    try {
      await createAssetTrade(accountId, input);
      setQuantity("1");
      setUnitPrice("");
      setCommission("0");
      setOccurredAt(defaultOccurredAtValue());
      reloadPanel();
      onChanged();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Trade failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleEstimateTax() {
    if (instrumentId == null) {
      setFormError("Pick an instrument");
      return;
    }
    if (side !== "SELL") {
      setFormError("Tax estimate is for SELL only");
      return;
    }
    const qty = Number(quantity);
    const price = Number(unitPrice);
    const fee = Number(commission);
    if (!Number.isFinite(qty) || qty <= 0) {
      setFormError("quantity must be positive");
      return;
    }
    if (!Number.isFinite(price) || price <= 0) {
      setFormError("unitPrice must be positive");
      return;
    }
    if (!Number.isFinite(fee) || fee < 0) {
      setFormError("commission must be ≥ 0");
      return;
    }
    let occurredAtIso: string;
    try {
      occurredAtIso = dateInputToIso(occurredAt);
    } catch {
      setFormError("Invalid date");
      return;
    }
    setBusy(true);
    setFormError(null);
    try {
      const result = await simulatePreSell({
        accountId,
        instrumentId,
        quantity: qty,
        unitPrice: price,
        commission: fee,
        occurredAt: occurredAtIso,
      });
      setTaxEstimate(result);
    } catch (err) {
      setTaxEstimate(null);
      setFormError(
        err instanceof Error ? err.message : "Tax estimate failed",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(trade: AssetTrade) {
    if (
      !window.confirm(
        `Delete ${trade.side} ${trade.quantity} ${trade.instrumentSymbol ?? ""}?`,
      )
    ) {
      return;
    }
    setBusy(true);
    setFormError(null);
    try {
      await deleteAssetTrade(accountId, trade.id);
      reloadPanel();
      onChanged();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleCorporateAction(event: FormEvent) {
    event.preventDefault();
    const instrumentId = Number(caInstrumentId);
    if (!Number.isInteger(instrumentId) || instrumentId < 1) {
      setFormError("Pick a holding instrument for the corporate action");
      return;
    }
    let effectiveAtIso: string;
    try {
      effectiveAtIso = dateInputToIso(caEffectiveAt);
    } catch {
      setFormError("Invalid corporate action date");
      return;
    }
    const body: Parameters<typeof createCorporateAction>[1] = {
      kind: caKind,
      instrumentId,
      effectiveAt: effectiveAtIso,
      notes: caNotes.trim() ? caNotes.trim() : null,
    };
    if (caKind === "SPLIT") {
      const ratioNum = Number(caRatioNum);
      const ratioDen = Number(caRatioDen);
      if (!Number.isInteger(ratioNum) || ratioNum < 1) {
        setFormError("ratio numerator must be a positive integer");
        return;
      }
      if (!Number.isInteger(ratioDen) || ratioDen < 1) {
        setFormError("ratio denominator must be a positive integer");
        return;
      }
      body.ratioNum = ratioNum;
      body.ratioDen = ratioDen;
    }
    setBusy(true);
    setFormError(null);
    try {
      await createCorporateAction(accountId, body);
      setCaNotes("");
      reloadPanel();
      onChanged();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Corporate action failed",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handlePositionTransfer(event: FormEvent) {
    event.preventDefault();
    const instrumentId = Number(xferInstrumentId);
    const toAccountId = Number(xferToAccountId);
    const quantity = Number(xferQuantity);
    if (!Number.isInteger(instrumentId) || instrumentId < 1) {
      setFormError("Pick a holding instrument to transfer");
      return;
    }
    if (!Number.isInteger(toAccountId) || toAccountId < 1) {
      setFormError("Pick a destination brokerage account");
      return;
    }
    if (!(quantity > 0)) {
      setFormError("Quantity must be a positive number");
      return;
    }
    let effectiveAtIso: string;
    try {
      effectiveAtIso = dateInputToIso(xferEffectiveAt);
    } catch {
      setFormError("Invalid transfer date");
      return;
    }
    setBusy(true);
    setFormError(null);
    try {
      await createPositionTransfer(accountId, {
        toAccountId,
        instrumentId,
        quantity,
        effectiveAt: effectiveAtIso,
        notes: xferNotes.trim() ? xferNotes.trim() : null,
      });
      setXferQuantity("");
      setXferNotes("");
      reloadPanel();
      onChanged();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Position transfer failed",
      );
    } finally {
      setBusy(false);
    }
  }

  const holdings: AccountHolding[] = holdingsData?.holdings ?? [];
  const holdingsValue = holdingsData?.holdingsValue ?? 0;
  const trades = tradesPage?.items ?? [];
  const corporateActions = caRows ?? [];
  const positionTransfers = xferRows ?? [];
  const peerBrokerages: Account[] = (accountsData ?? []).filter(
    (a) =>
      a.id !== accountId &&
      String(a.accountType).toUpperCase() === "BROKERAGE" &&
      a.currency === currency,
  );

  return (
    <section className="card" aria-label="Holdings and trades">
      <h2 className="section-title">Holdings</h2>
      <StatusBlock
        loading={holdingsLoading && !holdingsData}
        error={holdingsError}
        loadingMessage="Loading holdings…"
      />
      {holdingsData ? (
        <>
          <p>
            Mark-to-market{" "}
            <strong>{formatMoney(holdingsValue, currency)}</strong>
          </p>
          {holdings.length === 0 ? (
            <p className="empty-state" role="status">
              No open holdings.
            </p>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                <tr>
                  <th>Symbol</th>
                  <th className="num">Qty</th>
                  <th className="num">Last close</th>
                  <th className="num">Cost</th>
                  <th className="num">Value</th>
                  <th className="num">Unrealized</th>
                </tr>
              </thead>
              <tbody>
                {holdings.map((h) => (
                  <tr key={h.id}>
                    <td className="col-text">
                      {h.symbol ?? h.instrumentId}
                      {h.name ? ` · ${h.name}` : ""}
                    </td>
                    <td className="num">{h.quantity}</td>
                    <td className="num">
                      {h.lastClose != null
                        ? formatMoney(h.lastClose, h.currency)
                        : "—"}
                      {h.lastCloseAsOf ? ` (${h.lastCloseAsOf})` : ""}
                    </td>
                    <td className="num">
                      {formatMoney(h.costBasis, h.currency)}
                      {h.averageCost != null
                        ? ` · avg ${formatMoney(h.averageCost, h.currency)}`
                        : ""}
                    </td>
                    <td className="num">
                      {h.marketValue != null
                        ? formatMoney(h.marketValue, h.currency)
                        : "—"}
                    </td>
                    <td
                      className={
                        h.unrealizedPnl == null
                          ? "num"
                          : h.unrealizedPnl >= 0
                            ? "num positive"
                            : "num negative"
                      }
                    >
                      {h.unrealizedPnl != null
                        ? formatMoney(h.unrealizedPnl, h.currency)
                        : "—"}
                    </td>
                  </tr>
                ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      ) : null}

      {formError ? <p className="error-banner">{formError}</p> : null}
      {searchError ? <p className="error-banner">{searchError}</p> : null}

      <h3 className="section-title">New trade</h3>
      <form className="form-grid" onSubmit={handleSubmit}>
        <label>
          Instrument
          <input
            className="field-control"
            value={query || instrumentLabel}
            onChange={(e) => {
              setQuery(e.target.value);
              setInstrumentId(null);
              setInstrumentLabel("");
            }}
            placeholder="Search symbol…"
            autoComplete="off"
          />
        </label>
        {hits.length > 0 && instrumentId == null && (
          <ul className="suggest-list">
            {hits.map((hit) => (
              <li key={hit.id}>
                <button
                  type="button"
                  className="btn-link"
                  onClick={() => {
                    setInstrumentId(hit.id);
                    setInstrumentLabel(
                      `${hit.symbol} · ${hit.name} (${hit.currency})`,
                    );
                    setQuery("");
                    setHits([]);
                    setSearchError(null);
                  }}
                >
                  {hit.symbol} · {hit.name} ({hit.currency})
                </button>
              </li>
            ))}
          </ul>
        )}
        <label>
          Date
          <input
            className="field-control"
            type="date"
            value={occurredAt}
            onChange={(e) => setOccurredAt(e.target.value)}
            required
          />
        </label>
        <label>
          Side
          <select
            className="field-control"
            value={side}
            onChange={(e) => setSide(e.target.value as AssetTradeSide)}
          >
            <option value="BUY">BUY</option>
            <option value="SELL">SELL</option>
          </select>
        </label>
        <label>
          Quantity
          <input
            className="field-control"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            inputMode="decimal"
            required
          />
        </label>
        <label>
          Unit price
          <input
            className="field-control"
            value={unitPrice}
            onChange={(e) => setUnitPrice(e.target.value)}
            inputMode="decimal"
            required
          />
        </label>
        <label>
          Commission
          <input
            className="field-control"
            value={commission}
            onChange={(e) => setCommission(e.target.value)}
            inputMode="decimal"
          />
        </label>
        <div className="form-actions-row">
          <button type="submit" className="btn-primary" disabled={busy}>
            Record trade
          </button>
          {isBrokerage && side === "SELL" ? (
            <button
              type="button"
              className="btn-secondary"
              disabled={busy}
              onClick={() => void handleEstimateTax()}
            >
              Estimate tax
            </button>
          ) : null}
        </div>
      </form>
      {isBrokerage && taxEstimate ? (
        <p className="muted" role="status">
          Pre-sell estimate: P&amp;L{" "}
          {formatMoney(taxEstimate.realizedPnlPln, "PLN")} · marginal tax{" "}
          {formatMoney(taxEstimate.incrementalTaxPln, "PLN")} (
          {taxEstimate.rulesetVersion}). {taxEstimate.note}
        </p>
      ) : null}

      <h3 className="section-title">Corporate actions</h3>
      <p className="muted">
        Stock splits scale open lots (qty↑, unit cost↓) without realizing gain.
        Merger/spinoff are audit-only — no automatic lot changes. Cannot undo.
      </p>
      <StatusBlock
        loading={caLoading && !caRows}
        error={caError}
        loadingMessage="Loading corporate actions…"
      />
      <form
        className="form-grid"
        onSubmit={(e) => void handleCorporateAction(e)}
      >
        <label>
          Instrument
          <select
            className="field-control"
            value={caInstrumentId}
            onChange={(e) => setCaInstrumentId(e.target.value)}
            required
          >
            <option value="">Select holding…</option>
            {holdings.map((h) => (
              <option key={h.id} value={h.instrumentId}>
                {h.symbol ?? h.instrumentId}
                {h.name ? ` · ${h.name}` : ""}
              </option>
            ))}
          </select>
        </label>
        <label>
          Kind
          <select
            className="field-control"
            value={caKind}
            onChange={(e) =>
              setCaKind(e.target.value as CorporateActionKind)
            }
          >
            <option value="SPLIT">Split</option>
            <option value="MERGER_AUDIT">Merger (audit only)</option>
            <option value="SPINOFF_AUDIT">Spinoff (audit only)</option>
          </select>
        </label>
        {caKind === "SPLIT" ? (
          <>
            <label>
              Ratio numerator
              <input
                className="field-control"
                type="number"
                min={1}
                step={1}
                value={caRatioNum}
                onChange={(e) => setCaRatioNum(e.target.value)}
                required
              />
            </label>
            <label>
              Ratio denominator
              <input
                className="field-control"
                type="number"
                min={1}
                step={1}
                value={caRatioDen}
                onChange={(e) => setCaRatioDen(e.target.value)}
                required
              />
            </label>
          </>
        ) : null}
        <label>
          Effective date
          <input
            className="field-control"
            type="date"
            value={caEffectiveAt}
            onChange={(e) => setCaEffectiveAt(e.target.value)}
            required
          />
        </label>
        <label>
          Notes
          <input
            className="field-control"
            value={caNotes}
            onChange={(e) => setCaNotes(e.target.value)}
          />
        </label>
        <div className="form-actions-row">
          <button type="submit" className="btn-primary" disabled={busy}>
            Record corporate action
          </button>
        </div>
      </form>
      {corporateActions.length === 0 ? (
        <p className="muted">No corporate actions yet.</p>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>When</th>
                <th>Kind</th>
                <th>Instrument</th>
                <th>Ratio</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              {corporateActions.map((row) => (
                <tr key={row.id}>
                  <td>{formatOccurredAt(row.effectiveAt)}</td>
                  <td>{row.kind}</td>
                  <td className="col-text">
                    {row.instrumentSymbol ?? row.instrumentId}
                    {row.instrumentName ? (
                      <div className="muted">{row.instrumentName}</div>
                    ) : null}
                  </td>
                  <td>
                    {row.ratioNum != null && row.ratioDen != null
                      ? `${row.ratioNum}:${row.ratioDen}`
                      : "—"}
                  </td>
                  <td>{row.notes ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {isBrokerage ? (
        <>
      <h3 className="section-title">Position transfers</h3>
      <p className="muted">
        Move open quantity to another owned brokerage account with the same
        currency. FIFO cost basis is preserved; no SELL and no cash movement.
        Cannot undo.
      </p>
      <StatusBlock
        loading={xferLoading && !xferRows}
        error={xferError}
        loadingMessage="Loading position transfers…"
      />
      <form
        className="form-grid"
        onSubmit={(e) => void handlePositionTransfer(e)}
      >
        <label>
          Instrument
          <select
            className="field-control"
            value={xferInstrumentId}
            onChange={(e) => setXferInstrumentId(e.target.value)}
            required
          >
            <option value="">Select holding…</option>
            {holdings.map((h) => (
              <option key={h.id} value={h.instrumentId}>
                {h.symbol ?? h.instrumentId}
                {h.name ? ` · ${h.name}` : ""}
              </option>
            ))}
          </select>
        </label>
        <label>
          To account
          <select
            className="field-control"
            value={xferToAccountId}
            onChange={(e) => setXferToAccountId(e.target.value)}
            required
          >
            <option value="">Select brokerage…</option>
            {peerBrokerages.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Quantity
          <input
            className="field-control"
            type="number"
            min={0}
            step="any"
            value={xferQuantity}
            onChange={(e) => setXferQuantity(e.target.value)}
            required
          />
        </label>
        <label>
          Effective date
          <input
            className="field-control"
            type="date"
            value={xferEffectiveAt}
            onChange={(e) => setXferEffectiveAt(e.target.value)}
            required
          />
        </label>
        <label>
          Notes
          <input
            className="field-control"
            value={xferNotes}
            onChange={(e) => setXferNotes(e.target.value)}
          />
        </label>
        <div className="form-actions-row">
          <button
            type="submit"
            className="btn-primary"
            disabled={busy || peerBrokerages.length === 0}
          >
            Transfer position
          </button>
        </div>
      </form>
      {peerBrokerages.length === 0 ? (
        <p className="muted">
          Add another brokerage account in the same currency to transfer.
        </p>
      ) : null}
      {positionTransfers.length === 0 ? (
        <p className="muted">No position transfers yet.</p>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>When</th>
                <th>Instrument</th>
                <th className="num">Qty</th>
                <th>From</th>
                <th>To</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              {positionTransfers.map((row) => (
                <tr key={row.id}>
                  <td>{formatOccurredAt(row.effectiveAt)}</td>
                  <td className="col-text">
                    {row.instrumentSymbol ?? row.instrumentId}
                    {row.instrumentName ? (
                      <div className="muted">{row.instrumentName}</div>
                    ) : null}
                  </td>
                  <td className="num">{row.quantity}</td>
                  <td>{row.fromAccountId}</td>
                  <td>{row.toAccountId}</td>
                  <td>{row.notes ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
        </>
      ) : null}

      <h3 className="section-title">Recent trades</h3>
      <StatusBlock
        loading={tradesLoading && !tradesPage}
        error={tradesError}
        loadingMessage="Loading trades…"
      />
      {tradesPage ? (
        trades.length === 0 ? (
          <p className="empty-state" role="status">
            No trades yet.
          </p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>When</th>
                  <th>Side</th>
                  <th>Instrument</th>
                  <th className="num">Qty</th>
                  <th className="num">Price</th>
                  <th className="num">Commission</th>
                  <th className="col-actions" />
                </tr>
              </thead>
              <tbody>
                {trades.map((t) => (
                  <tr key={t.id}>
                    <td>{formatOccurredAt(t.occurredAt)}</td>
                    <td>{t.side}</td>
                    <td className="col-text">
                      {t.instrumentSymbol ?? t.instrumentId}
                      {t.instrumentName ? (
                        <div className="muted">{t.instrumentName}</div>
                      ) : null}
                    </td>
                    <td className="num">{t.quantity}</td>
                    <td className="num">
                      {formatMoney(t.unitPrice, t.currency)}
                    </td>
                    <td className="num">
                      {formatMoney(t.commission, t.currency)}
                    </td>
                    <td className="col-actions">
                      <button
                        type="button"
                        className="btn-link"
                        disabled={busy}
                        onClick={() => void handleDelete(t)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : null}
    </section>
  );
}
