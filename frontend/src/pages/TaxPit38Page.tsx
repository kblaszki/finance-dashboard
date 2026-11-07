import { useCallback, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  downloadPit38Csv,
  fetchPit38Report,
  freezePit38Report,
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

  const load = useCallback(
    () => fetchPit38Report(year, mode),
    [year, mode],
  );
  const { data, error, loading, reload } = useAsyncData(load);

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

  return (
    <div className="page-stack">
      <header className="page-header">
        <h1 className="page-title">PIT-38 · {year}</h1>
        <p className="muted">
          Filing-grade capital-gains helper from brokerage FIFO lots. See{" "}
          <Link to="/accounts">Accounts</Link> for trades. Ruleset docs: tax-pl.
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
        <div className="form-actions">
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
            {data.frozenAt ? ` · frozen ${new Date(data.frozenAt).toLocaleString()}` : ""}
            {data.stale ? " · stale (trades changed since freeze)" : ""}
          </p>
          {data.stale ? (
            <p className="error-banner">
              Snapshot is stale relative to current trades. Review live mode and
              re-freeze if appropriate.
            </p>
          ) : null}

          <section className="panel">
            <h2 className="section-title">Totals (PLN)</h2>
            <p>
              Realized P&amp;L {formatMoney(data.totals.realizedPnlPln, "PLN")} ·
              Taxable {formatMoney(data.totals.taxableGainPln, "PLN")} · Tax due
              (19%) {formatMoney(data.totals.taxDuePln, "PLN")}
            </p>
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
                      <th>Symbol</th>
                      <th>Account</th>
                      <th className="num">Qty</th>
                      <th className="num">P&amp;L PLN</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.sells.map((s) => (
                      <tr key={s.tradeId}>
                        <td>{s.warsawTradeDate}</td>
                        <td className="col-text">
                          {s.symbol}
                          <span className="muted"> · {s.name}</span>
                        </td>
                        <td>{s.accountName}</td>
                        <td className="num">{s.quantity}</td>
                        <td
                          className={
                            s.realizedPnlPln >= 0
                              ? "num positive"
                              : "num negative"
                          }
                        >
                          {formatMoney(s.realizedPnlPln, "PLN")}
                        </td>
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
        </>
      ) : null}
    </div>
  );
}
