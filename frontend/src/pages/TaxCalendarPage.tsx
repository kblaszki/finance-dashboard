import { useCallback, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  fetchTaxChecklist,
  fetchTaxOverview,
  setTaxChecklistItem,
  type TaxChecklistItem,
} from "../api/taxApi";
import { StatusBlock } from "../components/ui/StatusBlock";
import { useAsyncData } from "../hooks/useAsyncData";

function currentWarsawYear(): number {
  const ymd = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Warsaw",
    year: "numeric",
  }).format(new Date());
  return Number(ymd);
}

export function TaxCalendarPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const year = useMemo(() => {
    const n = Number(searchParams.get("year"));
    if (Number.isInteger(n) && n >= 2000 && n <= 2100) return n;
    return currentWarsawYear();
  }, [searchParams]);

  const [busy, setBusy] = useState(false);
  const [actionErr, setActionErr] = useState<string | null>(null);

  const loadChecklist = useCallback(() => fetchTaxChecklist(year), [year]);
  const { data, error, loading, reload } = useAsyncData(loadChecklist);

  const loadOverview = useCallback(
    () => fetchTaxOverview(year, "live"),
    [year],
  );
  const { data: overview } = useAsyncData(loadOverview);

  async function onToggle(item: TaxChecklistItem) {
    setBusy(true);
    setActionErr(null);
    try {
      await setTaxChecklistItem(year, item.itemKey, !item.done);
      reload();
    } catch (err: unknown) {
      setActionErr(
        err instanceof Error ? err.message : "Failed to update checklist",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page-stack">
      <header className="page-header">
        <h1 className="page-title">Tax calendar · {year}</h1>
        <p className="muted">
          Filing checklist for the selected tax year. Deadlines below are
          informal reminders — confirm against official MF calendars.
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
              if (Number.isInteger(next)) {
                navigate(`/tax/calendar?year=${next}`);
              }
            }}
          />
        </label>
        <p className="muted">
          Typical PIT annual filing window (PL):{" "}
          <strong>1 Feb – 30 Apr</strong> of the year after the tax year
          (verify each year). See{" "}
          <Link to={`/tax/${year}/overview`}>tax overview</Link>.
        </p>
      </div>

      {overview?.stale ? (
        <div className="error-banner" role="status">
          <p>
            Frozen PIT-38/Belka snapshot for {year} is stale. Review{" "}
            <Link to={`/tax/${year}/overview`}>overview</Link> or{" "}
            <Link to={`/tax/${year}`}>PIT-38</Link> and re-freeze. Soft reminder:
            uncheck/re-check <em>review PIT-38</em> on the checklist after
            corrections.
          </p>
        </div>
      ) : null}

      {actionErr ? (
        <p className="error-banner" role="alert">
          {actionErr}
        </p>
      ) : null}

      <StatusBlock
        loading={loading && !data}
        error={error}
        loadingMessage="Loading checklist…"
      />

      {data ? (
        <section className="card" aria-label="Filing checklist">
          <h2 className="section-title">Checklist</h2>
          <ul className="setup-checklist__list">
            {data.items.map((item) => (
              <li key={item.itemKey}>
                <label
                  className={
                    item.done
                      ? "setup-checklist__item setup-checklist__item--done"
                      : "setup-checklist__item"
                  }
                >
                  <input
                    type="checkbox"
                    checked={item.done}
                    disabled={busy}
                    onChange={() => void onToggle(item)}
                  />
                  <span>{item.label}</span>
                </label>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
