import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { fetchCategories } from "../api/categoriesApi";
import {
  createLossCarryforward,
  deleteLossCarryforward,
  downloadBelkaCsv,
  downloadPit38Csv,
  fetchBelkaCategories,
  fetchLossCarryforwards,
  fetchPit38Report,
  freezePit38Report,
  setBelkaCategories,
  type TaxLossCarryforward,
} from "../api/taxApi";
import { StatusBlock } from "../components/ui/StatusBlock";
import { useAsyncData } from "../hooks/useAsyncData";
import { formatMoney } from "../utils/format";

function currentWarsawYear(): number {
  const ymd = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Warsaw",
    year: "numeric",
  }).format(new Date());
  return Number(ymd);
}

export function TaxPit38Page() {
  const params = useParams();
  const navigate = useNavigate();
  const year = useMemo(() => {
    const n = Number(params.year);
    if (Number.isInteger(n) && n >= 2000 && n <= 2100) return n;
    return currentWarsawYear();
  }, [params.year]);

  const [mode, setMode] = useState<"live" | "frozen">("live");
  const [actionErr, setActionErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [cfOriginYear, setCfOriginYear] = useState(String(year - 1));
  const [cfOriginal, setCfOriginal] = useState("");
  const [cfRemaining, setCfRemaining] = useState("");
  const [cfLumpSumYear, setCfLumpSumYear] = useState("");
  const [cfNotes, setCfNotes] = useState("");
  const [belkaSelected, setBelkaSelected] = useState<number[]>([]);

  const load = useCallback(
    () => fetchPit38Report(year, mode),
    [year, mode],
  );
  const { data, error, loading, reload } = useAsyncData(load);

  const loadCf = useCallback(() => fetchLossCarryforwards(), []);
  const {
    data: cfRows,
    error: cfError,
    loading: cfLoading,
    reload: reloadCf,
  } = useAsyncData(loadCf);

  const loadIncomeCats = useCallback(async () => {
    const cats = await fetchCategories();
    return cats.filter((c) => c.ledgerType === "INCOME");
  }, []);
  const {
    data: incomeCats,
    error: incomeCatsError,
    loading: incomeCatsLoading,
  } = useAsyncData(loadIncomeCats);

  const loadBelkaMap = useCallback(() => fetchBelkaCategories(), []);
  const {
    data: belkaMap,
    error: belkaMapError,
    loading: belkaMapLoading,
    reload: reloadBelkaMap,
  } = useAsyncData(loadBelkaMap);

  useEffect(() => {
    if (belkaMap) {
      setBelkaSelected(belkaMap.map((m) => m.categoryId));
    }
  }, [belkaMap]);

  async function onFreeze() {
    setBusy(true);
    setActionErr(null);
    try {
      await freezePit38Report(year);
      setMode("frozen");
      reload();
    } catch (err: unknown) {
      setActionErr(err instanceof Error ? err.message : "Freeze failed");
    } finally {
      setBusy(false);
    }
  }

  async function onCsv() {
    setBusy(true);
    setActionErr(null);
    try {
      const blob = await downloadPit38Csv(year, mode);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `pit38-${year}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: unknown) {
      setActionErr(err instanceof Error ? err.message : "CSV download failed");
    } finally {
      setBusy(false);
    }
  }

  async function onBelkaCsv() {
    setBusy(true);
    setActionErr(null);
    try {
      const blob = await downloadBelkaCsv(year, mode);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `belka-${year}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: unknown) {
      setActionErr(
        err instanceof Error ? err.message : "Belka CSV download failed",
      );
    } finally {
      setBusy(false);
    }
  }

  function toggleBelkaCategory(id: number) {
    setBelkaSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  async function onSaveBelkaCategories() {
    setBusy(true);
    setActionErr(null);
    try {
      await setBelkaCategories(belkaSelected);
      reloadBelkaMap();
      reload();
    } catch (err: unknown) {
      setActionErr(
        err instanceof Error ? err.message : "Failed to save Belka categories",
      );
    } finally {
      setBusy(false);
    }
  }

  async function onCreateCf(event: FormEvent) {
    event.preventDefault();
    const originYear = Number(cfOriginYear);
    const originalAmountPln = Number(cfOriginal);
    const remainingAmountPln =
      cfRemaining.trim() === "" ? undefined : Number(cfRemaining);
    setBusy(true);
    setActionErr(null);
    try {
      const lumpSumTaxYear =
        cfLumpSumYear.trim() === "" ? null : Number(cfLumpSumYear);
      await createLossCarryforward({
        originYear,
        originalAmountPln,
        remainingAmountPln,
        lumpSumTaxYear,
        notes: cfNotes.trim() ? cfNotes.trim() : null,
      });
      setCfOriginal("");
      setCfRemaining("");
      setCfLumpSumYear("");
      setCfNotes("");
      reloadCf();
      reload();
    } catch (err: unknown) {
      setActionErr(
        err instanceof Error ? err.message : "Failed to create carryforward",
      );
    } finally {
      setBusy(false);
    }
  }

  async function onDeleteCf(row: TaxLossCarryforward) {
    if (!window.confirm(`Delete loss carryforward for ${row.originYear}?`)) {
      return;
    }
    setBusy(true);
    setActionErr(null);
    try {
      await deleteLossCarryforward(row.id);
      reloadCf();
      reload();
    } catch (err: unknown) {
      setActionErr(
        err instanceof Error ? err.message : "Failed to delete carryforward",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page-stack">
      <header className="page-header">
        <h1 className="page-title">PIT-38 · {year}</h1>
        <p className="muted">
          Versioned PIT-38 capital-gains helper from brokerage FIFO lots. See{" "}
          <Link to="/accounts">Accounts</Link> for trades.
        </p>
      </header>

      <div className="form-grid">
        <label>
          Tax year
          <input
            className="field-control"
            type="number"
            value={year}
            onChange={(e) => {
              const next = Number(e.target.value);
              if (Number.isInteger(next)) navigate(`/tax/${next}`);
            }}
          />
        </label>
        <label>
          Mode
          <select
            className="field-control"
            value={mode}
            onChange={(e) => setMode(e.target.value as "live" | "frozen")}
          >
            <option value="live">Live</option>
            <option value="frozen">Frozen snapshot</option>
          </select>
        </label>
        <div className="form-actions-row">
          <button
            type="button"
            className="btn-primary"
            disabled={busy}
            onClick={() => void onFreeze()}
          >
            Freeze year
          </button>
          <button
            type="button"
            className="btn-secondary"
            disabled={busy}
            onClick={() => void onCsv()}
          >
            Download CSV
          </button>
        </div>
      </div>

      <StatusBlock loading={loading} error={error} />
      {actionErr ? <p className="error-banner">{actionErr}</p> : null}

      {data ? (
        <>
          <p className="muted">{data.disclaimer}</p>
          <p className="muted">
            Ruleset <code>{data.rulesetVersion}</code>
            {data.frozenAt
              ? ` · frozen ${new Date(data.frozenAt).toLocaleString()}`
              : ""}
            {data.stale ? " · stale (trades changed since freeze)" : ""}
          </p>
          {data.stale ? (
            <p className="error-banner">
              Snapshot is stale relative to current trades. Review live mode and
              re-freeze if appropriate.
            </p>
          ) : null}
          {data.derivativesNotice?.show ? (
            <div className="error-banner" role="status">
              <p>
                Possible derivative-like instruments detected. This helper does
                not price or include unsupported derivative P&amp;L in PIT-38 —
                review manually.
              </p>
              <ul>
                {data.derivativesNotice.instruments.map((i) => (
                  <li key={i.instrumentId}>
                    {i.symbol} · {i.name} ({i.assetClass}) — {i.reason}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <section className="panel">
            <h2 className="section-title">Totals (PLN)</h2>
            <p>
              Realized P&amp;L {formatMoney(data.totals.realizedPnlPln, "PLN")} ·
              Carryforward applied{" "}
              {formatMoney(data.totals.carryforwardAppliedPln, "PLN")} · Taxable{" "}
              {formatMoney(data.totals.taxableGainPln, "PLN")} · Tax due (19%){" "}
              {formatMoney(data.totals.taxDuePln, "PLN")}
            </p>
            {data.carryforwardApplications.length > 0 ? (
              <ul className="muted">
                {data.carryforwardApplications.map((a) => (
                  <li key={a.originYear}>
                    From {a.originYear}: {formatMoney(a.amountPln, "PLN")}
                  </li>
                ))}
              </ul>
            ) : null}
          </section>

          <section className="panel">
            <h2 className="section-title">Taxable sells</h2>
            {data.sells.length === 0 ? (
              <p className="muted">No BROKERAGE sells in {year}.</p>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Settle</th>
                      <th>Symbol</th>
                      <th>Account</th>
                      <th className="num">Qty</th>
                      <th className="num">Price</th>
                      <th className="num">Proceeds PLN</th>
                      <th className="num">Cost PLN</th>
                      <th className="num">Fee PLN</th>
                      <th className="num">P&amp;L PLN</th>
                      <th className="num">Lots</th>
                      <th>FX as-of</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.sells.map((s) => (
                      <tr key={s.tradeId}>
                        <td>{s.warsawTradeDate}</td>
                        <td>
                          {s.settlementDate
                            ? s.settlementDate.slice(0, 10)
                            : "—"}
                        </td>
                        <td className="col-text">
                          {s.symbol}
                          <span className="muted"> · {s.name}</span>
                        </td>
                        <td>{s.accountName}</td>
                        <td className="num">{s.quantity}</td>
                        <td className="num">
                          {formatMoney(s.unitPrice, s.currency)}
                        </td>
                        <td className="num">
                          {formatMoney(s.proceedsPln, "PLN")}
                        </td>
                        <td className="num">
                          {formatMoney(s.costBasisPln, "PLN")}
                        </td>
                        <td className="num">
                          {formatMoney(s.sellCommissionPln, "PLN")}
                        </td>
                        <td
                          className={
                            s.realizedPnlPln >= 0
                              ? "num positive"
                              : "num negative"
                          }
                        >
                          {formatMoney(s.realizedPnlPln, "PLN")}
                        </td>
                        <td className="num">{s.lotCloseCount}</td>
                        <td>{s.fxAsOfYmd ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {data.exclusions.length > 0 ? (
            <section className="panel">
              <h2 className="section-title">Exclusions</h2>
              <ul>
                {data.exclusions.map((ex) => (
                  <li key={ex.tradeId}>
                    {ex.warsawTradeDate} · {ex.symbol} · {ex.accountType} —{" "}
                    {ex.reason}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section className="panel">
            <h2 className="section-title">Belka (interest / coupons)</h2>
            <p className="muted">
              19% estimate from INCOME cash rows in mapped categories — not the
              treasury bond card liquidation Belka. Banks often withhold at
              source.
            </p>
            <p>
              Base {formatMoney(data.belka.basePln, "PLN")} · Tax estimate{" "}
              {formatMoney(data.belka.taxDuePln, "PLN")}
            </p>
            <div className="form-actions-row">
              <button
                type="button"
                className="btn-secondary"
                disabled={busy}
                onClick={() => void onBelkaCsv()}
              >
                Download Belka CSV
              </button>
            </div>
            {data.belka.rows.length === 0 ? (
              <p className="muted">
                No mapped Belka income in {year}. Map categories below.
              </p>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Account</th>
                      <th>Category</th>
                      <th className="num">Amount</th>
                      <th className="num">PLN</th>
                      <th>FX as-of</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.belka.rows.map((r) => (
                      <tr key={r.cashTransactionId}>
                        <td>{r.warsawDate}</td>
                        <td>{r.accountName}</td>
                        <td>{r.categoryName}</td>
                        <td className="num">
                          {formatMoney(r.amount, r.currency)}
                        </td>
                        <td className="num">
                          {formatMoney(r.amountPln, "PLN")}
                        </td>
                        <td>{r.fxAsOfYmd ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {data.belka.exclusions.length > 0 ? (
              <ul className="muted">
                {data.belka.exclusions.map((ex) => (
                  <li key={ex.cashTransactionId}>
                    {ex.warsawDate} · {ex.accountType} — {ex.reason}
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        </>
      ) : null}

      <section className="panel">
        <h2 className="section-title">Belka categories</h2>
        <p className="muted">
          Select INCOME categories that count toward Belka (e.g. Interest
          credit). Dividends stay out unless you map them deliberately.
        </p>
        <StatusBlock
          loading={incomeCatsLoading || belkaMapLoading}
          error={incomeCatsError ?? belkaMapError}
        />
        {(incomeCats ?? []).length === 0 ? (
          <p className="muted">
            No INCOME categories yet. Create some under{" "}
            <Link to="/organize/categories">Categories</Link>.
          </p>
        ) : (
          <ul>
            {(incomeCats ?? []).map((c) => (
              <li key={c.id}>
                <label>
                  <input
                    type="checkbox"
                    checked={belkaSelected.includes(c.id)}
                    onChange={() => toggleBelkaCategory(c.id)}
                  />{" "}
                  {c.name}
                </label>
              </li>
            ))}
          </ul>
        )}
        <div className="form-actions-row">
          <button
            type="button"
            className="btn-primary"
            disabled={busy}
            onClick={() => void onSaveBelkaCategories()}
          >
            Save Belka categories
          </button>
        </div>
      </section>

      <section className="panel">
        <h2 className="section-title">Loss carryforward</h2>
        <p className="muted">
          User-asserted prior-year capital losses (PIT-8C / prior returns). Live
          report applies oldest-first within the 5-year window: default ≤50% of
          original per year, or optional one-time ≤5M PLN lump-sum in an elected
          year — without changing remaining balances on GET.
        </p>
        <StatusBlock loading={cfLoading} error={cfError} />
        {(cfRows ?? []).length === 0 ? (
          <p className="muted">No carryforward rows.</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Origin year</th>
                  <th className="num">Original</th>
                  <th className="num">Remaining</th>
                  <th>Lump-sum year</th>
                  <th>Notes</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {(cfRows ?? []).map((row) => (
                  <tr key={row.id}>
                    <td>{row.originYear}</td>
                    <td className="num">
                      {formatMoney(row.originalAmountPln, "PLN")}
                    </td>
                    <td className="num">
                      {formatMoney(row.remainingAmountPln, "PLN")}
                    </td>
                    <td>{row.lumpSumTaxYear ?? "—"}</td>
                    <td>{row.notes ?? "—"}</td>
                    <td>
                      <button
                        type="button"
                        className="btn-link"
                        disabled={busy}
                        onClick={() => void onDeleteCf(row)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <h3 className="section-title">Add carryforward</h3>
        <form className="form-grid" onSubmit={(e) => void onCreateCf(e)}>
          <label>
            Origin year
            <input
              className="field-control"
              type="number"
              value={cfOriginYear}
              onChange={(e) => setCfOriginYear(e.target.value)}
              required
            />
          </label>
          <label>
            Original amount PLN
            <input
              className="field-control"
              type="number"
              min="0"
              step="0.01"
              value={cfOriginal}
              onChange={(e) => setCfOriginal(e.target.value)}
              required
            />
          </label>
          <label>
            Remaining PLN
            <input
              className="field-control"
              type="number"
              min="0"
              step="0.01"
              value={cfRemaining}
              onChange={(e) => setCfRemaining(e.target.value)}
              placeholder="defaults to original"
            />
          </label>
          <label>
            Lump-sum tax year (optional)
            <input
              className="field-control"
              type="number"
              value={cfLumpSumYear}
              onChange={(e) => setCfLumpSumYear(e.target.value)}
              placeholder="e.g. 2026 for ≤5M path"
            />
          </label>
          <label>
            Notes
            <input
              className="field-control"
              value={cfNotes}
              onChange={(e) => setCfNotes(e.target.value)}
            />
          </label>
          <div className="form-actions-row">
            <button type="submit" className="btn-primary" disabled={busy}>
              Add loss
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
