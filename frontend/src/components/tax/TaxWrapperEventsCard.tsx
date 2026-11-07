import type { Account } from "../../api/accountsApi";
import type { TaxWrapperEvent } from "../../api/taxApi";
import { formatMoney } from "../../utils/format";

type Props = {
  contributionPln: number;
  withdrawalPln: number;
  note: string;
  wrapperAccounts: Account[];
  wrapperEvents: TaxWrapperEvent[] | null;
  accountsError: string | null;
  eventsError: string | null;
  wrapperBusy: boolean;
  wrapperKind: "CONTRIBUTION" | "WITHDRAWAL";
  wrapperAccountId: string;
  wrapperAmount: string;
  wrapperDate: string;
  onKindChange: (kind: "CONTRIBUTION" | "WITHDRAWAL") => void;
  onAccountChange: (id: string) => void;
  onAmountChange: (amount: string) => void;
  onDateChange: (date: string) => void;
  onAdd: () => void;
  onDelete: (id: number) => void;
};

export function TaxWrapperEventsCard(props: Props) {
  const {
    contributionPln,
    withdrawalPln,
    note,
    wrapperAccounts,
    wrapperEvents,
    accountsError,
    eventsError,
    wrapperBusy,
    wrapperKind,
    wrapperAccountId,
    wrapperAmount,
    wrapperDate,
    onKindChange,
    onAccountChange,
    onAmountChange,
    onDateChange,
    onAdd,
    onDelete,
  } = props;

  return (
    <section className="card" aria-label="IKE IKZE wrappers">
      <h2 className="section-title">IKE / IKZE wrappers</h2>
      <p>
        Contributions <strong>{formatMoney(contributionPln, "PLN")}</strong>
        {" · "}
        Withdrawals <strong>{formatMoney(withdrawalPln, "PLN")}</strong>
      </p>
      <p className="muted">{note}</p>
      {accountsError ? (
        <p className="error-banner" role="alert">
          Could not load accounts: {accountsError}
        </p>
      ) : null}
      {eventsError ? (
        <p className="error-banner" role="alert">
          Could not load wrapper events: {eventsError}
        </p>
      ) : null}
      <div className="form-grid">
        <label>
          Account
          <select
            className="field-control"
            value={wrapperAccountId}
            onChange={(e) => onAccountChange(e.target.value)}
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
              onKindChange(e.target.value as "CONTRIBUTION" | "WITHDRAWAL")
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
            onChange={(e) => onAmountChange(e.target.value)}
          />
        </label>
        <label>
          Date
          <input
            className="field-control"
            type="date"
            value={wrapperDate}
            onChange={(e) => onDateChange(e.target.value)}
          />
        </label>
      </div>
      <p>
        <button
          type="button"
          className="btn-primary"
          disabled={wrapperBusy}
          onClick={onAdd}
        >
          Add event
        </button>
      </p>
      {wrapperEvents && wrapperEvents.length > 0 ? (
        <ul>
          {wrapperEvents.map((ev) => (
            <li key={ev.id}>
              {ev.occurredAt.slice(0, 10)} · {ev.kind} · {ev.accountName} ·{" "}
              {formatMoney(ev.amount, "PLN")}{" "}
              <button
                type="button"
                className="btn-secondary"
                disabled={wrapperBusy}
                onClick={() => onDelete(ev.id)}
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
  );
}
