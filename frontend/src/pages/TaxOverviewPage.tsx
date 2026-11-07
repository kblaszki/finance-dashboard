import { useCallback, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { fetchAccounts } from "../api/accountsApi";
import {
  createWrapperEvent,
  deleteWrapperEvent,
  downloadCryptoPitCsv,
  downloadPitZgCsv,
  downloadRentalCsv,
  fetchTaxOverview,
  fetchWrapperEvents,
  freezeCryptoPit,
  freezePit38Report,
  freezePitZg,
  type TaxWrapperEvent,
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

export function TaxOverviewPage() {
  const params = useParams();
  const navigate = useNavigate();
  const year = useMemo(() => {
    const n = Number(params.year);
    if (Number.isInteger(n) && n >= 2000 && n <= 2100) return n;
    return currentWarsawYear();
  }, [params.year]);

  const [mode, setMode] = useState<"live" | "frozen">("live");
  const [csvBusy, setCsvBusy] = useState(false);
  const [csvError, setCsvError] = useState<string | null>(null);
  const [freezeBusy, setFreezeBusy] = useState(false);
  const [freezeError, setFreezeError] = useState<string | null>(null);
  const [pitZgFreezeBusy, setPitZgFreezeBusy] = useState(false);
  const [cryptoBusy, setCryptoBusy] = useState(false);
  const [wrapperBusy, setWrapperBusy] = useState(false);
  const [wrapperKind, setWrapperKind] = useState<"CONTRIBUTION" | "WITHDRAWAL">(
    "CONTRIBUTION",
  );
  const [wrapperAccountId, setWrapperAccountId] = useState("");
  const [wrapperAmount, setWrapperAmount] = useState("");
  const [wrapperDate, setWrapperDate] = useState(`${year}-01-01`);

  const load = useCallback(
    () => fetchTaxOverview(year, mode),
    [year, mode],
  );
  const { data, error, loading, reload } = useAsyncData(load);

  const loadAccounts = useCallback(() => fetchAccounts(), []);
  const { data: accounts } = useAsyncData(loadAccounts);
  const wrapperAccounts = useMemo(
    () =>
      (accounts ?? []).filter((a) =>
        ["IKE", "IKZE"].includes(String(a.accountType).toUpperCase()),
      ),
    [accounts],
  );

  const loadEvents = useCallback(() => fetchWrapperEvents(), []);
  const {
    data: wrapperEvents,
    reload: reloadEvents,
  } = useAsyncData(loadEvents);

  async function onDownloadPitZgCsv() {
    setCsvBusy(true);
    setCsvError(null);
    try {
      const blob = await downloadPitZgCsv(year, mode);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `pit-zg-${year}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e: unknown) {
      setCsvError(e instanceof Error ? e.message : "CSV download failed");
    } finally {
      setCsvBusy(false);
    }
  }

  async function onFreeze() {
    setFreezeBusy(true);
    setFreezeError(null);
    try {
      await freezePit38Report(year);
      reload();
    } catch (e: unknown) {
      setFreezeError(e instanceof Error ? e.message : "Freeze failed");
    } finally {
      setFreezeBusy(false);
    }
  }

  async function onFreezePitZg() {
    setPitZgFreezeBusy(true);
    setFreezeError(null);
    try {
      await freezePitZg(year);
      reload();
    } catch (e: unknown) {
      setFreezeError(e instanceof Error ? e.message : "PIT/ZG freeze failed");
    } finally {
      setPitZgFreezeBusy(false);
    }
  }

  async function onFreezeCrypto() {
    setCryptoBusy(true);
    setFreezeError(null);
    try {
      await freezeCryptoPit(year);
      reload();
    } catch (e: unknown) {
      setFreezeError(
        e instanceof Error ? e.message : "Crypto PIT freeze failed",
      );
    } finally {
      setCryptoBusy(false);
    }
  }

  async function onDownloadCryptoCsv() {
    setCsvBusy(true);
    setCsvError(null);
    try {
      const blob = await downloadCryptoPitCsv(year, mode);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `crypto-pit-${year}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e: unknown) {
      setCsvError(e instanceof Error ? e.message : "CSV download failed");
    } finally {
      setCsvBusy(false);
    }
  }

  return (
    <div className="page-stack">
      <header className="page-header">
        <h1 className="page-title">Tax overview · {year}</h1>
        <p className="muted">
          Year hub for PIT-38, Belka, PIT/ZG, crypto scale, and rental cash
          helper.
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
              if (Number.isInteger(next)) navigate(`/tax/${next}/overview`);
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
            disabled={freezeBusy}
            onClick={() => void onFreeze()}
          >
            {freezeBusy ? "Freezing…" : "Freeze year"}
          </button>
        </div>
      </div>

      <StatusBlock
        loading={loading && !data}
        error={error}
        loadingMessage="Loading tax overview…"
      />
      {freezeError ? (
        <p className="error-banner" role="alert">
          {freezeError}
        </p>
      ) : null}

      {data ? (
        <>
          <p className="muted">
            Ruleset {data.rulesetVersion}
            {data.frozenAt
              ? ` · frozen ${new Date(data.frozenAt).toLocaleString()}`
              : ""}
          </p>
          {data.stale ? (
            <div className="error-banner" role="status">
              <p>
                PIT-38/Belka snapshot is stale relative to current trades or
                Belka-mapped income. Review{" "}
                <Link to={`/tax/${year}`}>live PIT-38</Link> and re-freeze if
                appropriate. Calendar checklist: re-check{" "}
                <em>review PIT-38</em>.
              </p>
            </div>
          ) : null}
          <p className="muted">{data.disclaimer}</p>

          {data.derivativesNotice?.show ? (
            <div className="error-banner" role="status">
              <p>
                Possible derivative-like instruments detected. Informational only
                — no automatic PIT-38 inclusion of unsupported derivative
                P&amp;L.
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

          <section className="card" aria-label="PIT-38 summary">
            <h2 className="section-title">PIT-38</h2>
            <p>
              Taxable gain{" "}
              <strong>{formatMoney(data.pit38.taxableGainPln, "PLN")}</strong>
              {" · "}
              Tax due{" "}
              <strong>{formatMoney(data.pit38.taxDuePln, "PLN")}</strong>
            </p>
            <p className="muted">
              Realized P&amp;L {formatMoney(data.pit38.realizedPnlPln, "PLN")} ·
              carryforward applied{" "}
              {formatMoney(data.pit38.carryforwardAppliedPln, "PLN")} ·{" "}
              {data.pit38.sellCount} sell
              {data.pit38.sellCount === 1 ? "" : "s"}
            </p>
            <p>
              <Link to={`/tax/${year}`}>Open PIT-38 report</Link>
            </p>
          </section>

          <section className="card" aria-label="Belka summary">
            <h2 className="section-title">Belka</h2>
            <p>
              Base{" "}
              <strong>{formatMoney(data.belka.basePln, "PLN")}</strong>
              {" · "}
              Tax due estimate{" "}
              <strong>{formatMoney(data.belka.taxDuePln, "PLN")}</strong>
            </p>
            <p className="muted">
              {data.belka.rowCount} mapped income row
              {data.belka.rowCount === 1 ? "" : "s"} (see PIT-38 Belka section)
            </p>
          </section>

          <section className="card" aria-label="PIT/ZG foreign income">
            <h2 className="section-title">PIT/ZG foreign income</h2>
            <p>
              Foreign income base{" "}
              <strong>{formatMoney(data.pitZg.basePln, "PLN")}</strong>
              {" · "}
              {data.pitZg.rowCount} row
              {data.pitZg.rowCount === 1 ? "" : "s"}
            </p>
            {data.pitZg.byCountry.length > 0 ? (
              <ul>
                {data.pitZg.byCountry.map((c) => (
                  <li key={c.country}>
                    {c.country}: {formatMoney(c.amountPln, "PLN")} ({c.count}{" "}
                    row{c.count === 1 ? "" : "s"})
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">
                No foreign-source income with a non-PL country code this year.
                Set country on INCOME ledger rows to include them.
              </p>
            )}
            {data.pitZg.unassignedIncomeCount > 0 ? (
              <p className="muted">
                {data.pitZg.unassignedIncomeCount} income row
                {data.pitZg.unassignedIncomeCount === 1 ? "" : "s"} without a
                source country (omitted from country totals).
              </p>
            ) : null}
            {data.pitZg.stale ? (
              <p className="error-banner" role="status">
                PIT/ZG snapshot is stale relative to current foreign income.
                Re-freeze after review.
              </p>
            ) : null}
            {data.pitZg.frozenAt ? (
              <p className="muted">
                PIT/ZG frozen{" "}
                {new Date(data.pitZg.frozenAt).toLocaleString()}
              </p>
            ) : null}
            <p className="form-actions-row">
              <button
                type="button"
                className="btn-primary"
                disabled={pitZgFreezeBusy}
                onClick={() => void onFreezePitZg()}
              >
                {pitZgFreezeBusy ? "Freezing…" : "Freeze PIT/ZG"}
              </button>
              <button
                type="button"
                className="btn-secondary"
                disabled={csvBusy}
                onClick={() => void onDownloadPitZgCsv()}
              >
                {csvBusy ? "Downloading…" : "Download PIT/ZG CSV"}
              </button>
            </p>
            {csvError ? <p className="error-banner">{csvError}</p> : null}
            <p className="muted">
              Separate freeze from PIT-38/Belka. IKE/IKZE income is excluded.
            </p>
          </section>

          <section className="card" aria-label="Crypto PIT scale">
            <h2 className="section-title">Crypto (PIT scale)</h2>
            <p>
              Realized base{" "}
              <strong>{formatMoney(data.cryptoPit.basePln, "PLN")}</strong>
              {" · "}
              Tax due estimate{" "}
              <strong>{formatMoney(data.cryptoPit.taxDuePln, "PLN")}</strong>
            </p>
            <p className="muted">
              {data.cryptoPit.sellCount} CRYPTO-account sell
              {data.cryptoPit.sellCount === 1 ? "" : "s"} (not merged into
              PIT-38). Record trades on a CRYPTO account.
            </p>
            {data.cryptoPit.stale ? (
              <p className="error-banner" role="status">
                Crypto PIT snapshot is stale. Re-freeze after review.
              </p>
            ) : null}
            <p className="form-actions-row">
              <button
                type="button"
                className="btn-primary"
                disabled={cryptoBusy}
                onClick={() => void onFreezeCrypto()}
              >
                {cryptoBusy ? "Freezing…" : "Freeze crypto PIT"}
              </button>
              <button
                type="button"
                className="btn-secondary"
                disabled={csvBusy}
                onClick={() => void onDownloadCryptoCsv()}
              >
                Download crypto CSV
              </button>
            </p>
          </section>

          <section className="card" aria-label="Rental helper">
            <h2 className="section-title">Rental (PIT-36 / ryczałt)</h2>
            <p>
              Income{" "}
              <strong>{formatMoney(data.rental.incomePln, "PLN")}</strong>
              {" · "}
              Expense{" "}
              <strong>{formatMoney(data.rental.expensePln, "PLN")}</strong>
              {" · "}
              Net <strong>{formatMoney(data.rental.netPln, "PLN")}</strong>
            </p>
            <p className="muted">
              {data.rental.accountCount} REAL_ESTATE account
              {data.rental.accountCount === 1 ? "" : "s"}. {data.rental.note}
            </p>
            <p>
              <button
                type="button"
                className="btn-secondary"
                disabled={csvBusy}
                onClick={() => {
                  void (async () => {
                    setCsvBusy(true);
                    setCsvError(null);
                    try {
                      const blob = await downloadRentalCsv(year);
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = `rental-${year}.csv`;
                      a.click();
                      URL.revokeObjectURL(url);
                    } catch (e: unknown) {
                      setCsvError(
                        e instanceof Error ? e.message : "CSV download failed",
                      );
                    } finally {
                      setCsvBusy(false);
                    }
                  })();
                }}
              >
                Download rental CSV
              </button>
            </p>
          </section>

          <section className="card" aria-label="IKE IKZE wrappers">
            <h2 className="section-title">IKE / IKZE wrappers</h2>
            <p>
              Contributions{" "}
              <strong>
                {formatMoney(data.wrappers.contributionPln, "PLN")}
              </strong>
              {" · "}
              Withdrawals{" "}
              <strong>
                {formatMoney(data.wrappers.withdrawalPln, "PLN")}
              </strong>
            </p>
            <p className="muted">{data.wrappers.note}</p>
            <div className="form-grid">
              <label>
                Account
                <select
                  className="field-control"
                  value={wrapperAccountId}
                  onChange={(e) => setWrapperAccountId(e.target.value)}
                >
                  <option value="">Select…</option>
                  {wrapperAccounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.accountType})
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Kind
                <select
                  className="field-control"
                  value={wrapperKind}
                  onChange={(e) =>
                    setWrapperKind(
                      e.target.value as "CONTRIBUTION" | "WITHDRAWAL",
                    )
                  }
                >
                  <option value="CONTRIBUTION">Contribution</option>
                  <option value="WITHDRAWAL">Withdrawal</option>
                </select>
              </label>
              <label>
                Amount
                <input
                  className="field-control"
                  value={wrapperAmount}
                  onChange={(e) => setWrapperAmount(e.target.value)}
                />
              </label>
              <label>
                Date
                <input
                  className="field-control"
                  type="date"
                  value={wrapperDate}
                  onChange={(e) => setWrapperDate(e.target.value)}
                />
              </label>
            </div>
            <p>
              <button
                type="button"
                className="btn-primary"
                disabled={wrapperBusy}
                onClick={() => {
                  void (async () => {
                    setWrapperBusy(true);
                    setFreezeError(null);
                    try {
                      await createWrapperEvent({
                        accountId: Number(wrapperAccountId),
                        kind: wrapperKind,
                        amount: Number(wrapperAmount),
                        occurredAt: wrapperDate,
                      });
                      setWrapperAmount("");
                      reload();
                      reloadEvents();
                    } catch (e: unknown) {
                      setFreezeError(
                        e instanceof Error
                          ? e.message
                          : "Failed to add wrapper event",
                      );
                    } finally {
                      setWrapperBusy(false);
                    }
                  })();
                }}
              >
                Add event
              </button>
            </p>
            {wrapperEvents && wrapperEvents.length > 0 ? (
              <ul>
                {wrapperEvents.map((ev: TaxWrapperEvent) => (
                  <li key={ev.id}>
                    {ev.occurredAt.slice(0, 10)} · {ev.kind} · {ev.accountName}{" "}
                    · {formatMoney(ev.amount, "PLN")}{" "}
                    <button
                      type="button"
                      className="btn-secondary"
                      disabled={wrapperBusy}
                      onClick={() => {
                        void (async () => {
                          setWrapperBusy(true);
                          try {
                            await deleteWrapperEvent(ev.id);
                            reload();
                            reloadEvents();
                          } catch (e: unknown) {
                            setFreezeError(
                              e instanceof Error
                                ? e.message
                                : "Failed to delete",
                            );
                          } finally {
                            setWrapperBusy(false);
                          }
                        })();
                      }}
                    >
                      Delete
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">No wrapper events recorded yet.</p>
            )}
          </section>

          {data.placeholders.map((p) => (
            <section
              key={p.key}
              className="card"
              aria-label={`${p.title} placeholder`}
            >
              <h2 className="section-title">{p.title}</h2>
              <p className="muted">{p.note}</p>
            </section>
          ))}
        </>
      ) : null}
    </div>
  );
}
