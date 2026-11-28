import { type FormEvent, useCallback, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  createSharedPool,
  deleteSharedPool,
  fetchSharedPools,
  type ShareMode,
} from "../api/sharedPoolsApi";
import { PageHeader } from "../components/ui/PageHeader";
import { StatusBlock } from "../components/ui/StatusBlock";
import { useAsyncData } from "../hooks/useAsyncData";
import { formatMoney } from "../utils/format";

const CURRENCIES = ["PLN", "EUR", "USD"] as const;

function balanceLabel(net: number | null, currency: string, ready: boolean): string {
  if (!ready || net == null) return "FX missing";
  if (net === 0) return "Settled";
  if (net > 0) return `You are owed ${formatMoney(net, currency)}`;
  return `You owe ${formatMoney(-net, currency)}`;
}

export function SharedPoolsPage() {
  const navigate = useNavigate();
  const load = useCallback(() => fetchSharedPools(), []);
  const { data, error, loading, reload } = useAsyncData(load);
  const [name, setName] = useState("");
  const [currency, setCurrency] = useState<(typeof CURRENCIES)[number]>("PLN");
  const [shareMode, setShareMode] = useState<ShareMode>("EQUAL");
  const [busy, setBusy] = useState(false);
  const [actionErr, setActionErr] = useState<string | null>(null);

  async function onCreate(event: FormEvent) {
    event.preventDefault();
    setActionErr(null);
    const trimmed = name.trim();
    if (!trimmed) {
      setActionErr("Name required");
      return;
    }
    setBusy(true);
    try {
      const created = await createSharedPool({ name: trimmed, currency, shareMode });
      setName("");
      navigate(`/organize/shared/${created.id}`);
    } catch (err) {
      setActionErr(err instanceof Error ? err.message : "Create failed");
      setBusy(false);
    }
  }

  async function onDelete(id: number, poolName: string) {
    if (!window.confirm(`Delete shared pool “${poolName}”?`)) return;
    setActionErr(null);
    try {
      await deleteSharedPool(id);
      reload();
    } catch (err) {
      setActionErr(err instanceof Error ? err.message : "Delete failed");
    }
  }

  const rows = data ?? [];

  return (
    <>
      <PageHeader
        title="Shared"
        subtitle="Split a flat or a trip. Your expenses come from the ledger. Other people are entered by hand and do not change account balances."
      />
      {actionErr ? <p className="error-banner">{actionErr}</p> : null}
      <StatusBlock loading={loading} error={error} empty={false} loadingMessage="Loading shared pools…" />

      {!loading && !error && rows.length === 0 ? (
        <p className="empty-state" role="status">
          No shared pools yet. Add one below for a flat, a trip, or any cost you split with someone else.
        </p>
      ) : null}

      {!loading && !error && rows.length > 0 ? (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Currency</th>
                <th>Total</th>
                <th>Your balance</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((pool) => (
                <tr key={pool.id}>
                  <td>
                    <Link to={`/organize/shared/${pool.id}`}>{pool.name}</Link>
                  </td>
                  <td>{pool.currency}</td>
                  <td>
                    {pool.settlementReady && pool.total != null
                      ? formatMoney(pool.total, pool.currency)
                      : "—"}
                  </td>
                  <td>{balanceLabel(pool.yourNet, pool.currency, pool.settlementReady)}</td>
                  <td className="col-actions">
                    <button
                      type="button"
                      className="btn-danger"
                      onClick={() => void onDelete(pool.id, pool.name)}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      <h3 className="section-title">New pool</h3>
      <form className="form-grid" onSubmit={(event) => void onCreate(event)}>
        <label>
          Name
          <input
            className="field-control"
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-label="New pool name"
          />
        </label>
        <label>
          Currency
          <select
            className="field-control"
            value={currency}
            onChange={(event) => setCurrency(event.target.value as (typeof CURRENCIES)[number])}
            aria-label="Pool currency"
          >
            {CURRENCIES.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </select>
        </label>
        <label>
          Split
          <select
            className="field-control"
            value={shareMode}
            onChange={(event) => setShareMode(event.target.value as ShareMode)}
            aria-label="Split mode"
          >
            <option value="EQUAL">Equal</option>
            <option value="WEIGHTS">Weights</option>
          </select>
        </label>
        <div className="form-actions-row">
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? "…" : "Add pool"}
          </button>
        </div>
      </form>
    </>
  );
}
