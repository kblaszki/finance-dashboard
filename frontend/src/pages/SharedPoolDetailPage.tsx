import { type FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { fetchCategories, type Category } from "../api/categoriesApi";
import {
  clearSharedPoolTransaction,
  createSharedContribution,
  createSharedPerson,
  deleteSharedContribution,
  fetchSharedPeople,
  fetchSharedPool,
  setSharedPoolTransaction,
  updateSharedPool,
  type ShareMode,
  type SharedPoolDetail,
} from "../api/sharedPoolsApi";
import { fetchTags, type Tag } from "../api/tagsApi";
import { PageHeader } from "../components/ui/PageHeader";
import { StatusBlock } from "../components/ui/StatusBlock";
import { useAsyncData } from "../hooks/useAsyncData";
import { formatMoney } from "../utils/format";

const CURRENCIES = ["PLN", "EUR", "USD"] as const;

function expenseTree(categories: Category[]): Array<{ category: Category; depth: number }> {
  const expenses = categories.filter((category) => category.ledgerType === "EXPENSE");
  const byParent = new Map<number | null, Category[]>();
  for (const category of expenses) {
    const list = byParent.get(category.parentId) ?? [];
    list.push(category);
    byParent.set(category.parentId, list);
  }
  for (const list of byParent.values()) {
    list.sort((a, b) => a.name.localeCompare(b.name));
  }
  const rows: Array<{ category: Category; depth: number }> = [];
  const walk = (parentId: number | null, depth: number) => {
    for (const category of byParent.get(parentId) ?? []) {
      rows.push({ category, depth });
      walk(category.id, depth + 1);
    }
  };
  walk(null, 0);
  return rows;
}

function moneyOrDash(value: number | null, currency: string): string {
  return value == null ? "—" : formatMoney(value, currency);
}

function signedMoney(value: number | null, currency: string): string {
  if (value == null) return "—";
  const formatted = formatMoney(Math.abs(value), currency);
  if (value > 0) return `+${formatted}`;
  if (value < 0) return `−${formatted}`;
  return formatted;
}

export function SharedPoolDetailPage() {
  const params = useParams();
  const poolId = Number(params.id);
  const load = useCallback(async () => {
    const [pool, categories, tags, people] = await Promise.all([
      fetchSharedPool(poolId),
      fetchCategories(),
      fetchTags(),
      fetchSharedPeople(),
    ]);
    return { pool, categories, tags, people };
  }, [poolId]);
  const { data, error, loading, reload } = useAsyncData(load);
  const pool = data?.pool ?? null;

  const [actionErr, setActionErr] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [currency, setCurrency] = useState("PLN");
  const [shareMode, setShareMode] = useState<ShareMode>("EQUAL");
  const [ownerWeight, setOwnerWeight] = useState("1");
  const [startsOn, setStartsOn] = useState("");
  const [endsOn, setEndsOn] = useState("");
  const [notes, setNotes] = useState("");
  const [weights, setWeights] = useState<Record<number, string>>({});
  const [categoryIds, setCategoryIds] = useState<number[]>([]);
  const [tagIds, setTagIds] = useState<number[]>([]);
  const [personName, setPersonName] = useState("");
  const [existingPersonId, setExistingPersonId] = useState("");
  const [payer, setPayer] = useState("owner");
  const [payAmount, setPayAmount] = useState("");
  const [payCurrency, setPayCurrency] = useState("PLN");
  const [payDate, setPayDate] = useState("");
  const [payNote, setPayNote] = useState("");
  const [partials, setPartials] = useState<Record<number, string>>({});

  useEffect(() => {
    if (!pool) return;
    setName(pool.name);
    setCurrency(pool.currency);
    setShareMode(pool.shareMode);
    setOwnerWeight(String(pool.ownerWeight));
    setStartsOn(pool.startsOn ?? "");
    setEndsOn(pool.endsOn ?? "");
    setNotes(pool.notes ?? "");
    setWeights(Object.fromEntries(pool.members.map((member) => [member.personId, String(member.weight)])));
    setCategoryIds(
      pool.rules
        .filter((rule) => rule.kind === "CATEGORY" && rule.categoryId != null)
        .map((rule) => rule.categoryId as number),
    );
    setTagIds(
      pool.rules
        .filter((rule) => rule.kind === "TAG" && rule.tagId != null)
        .map((rule) => rule.tagId as number),
    );
    setPayCurrency(pool.currency);
    setPartials(
      Object.fromEntries(
        pool.ledgerLines.map((line) => [line.transactionId, String(line.attributedAmount)]),
      ),
    );
  }, [pool]);

  const tree = useMemo(() => expenseTree(data?.categories ?? []), [data?.categories]);
  const availablePeople = useMemo(() => {
    const memberIds = new Set(pool?.members.map((member) => member.personId) ?? []);
    return (data?.people ?? []).filter((person) => !memberIds.has(person.id));
  }, [data?.people, pool?.members]);

  async function run(action: () => Promise<unknown>) {
    setActionErr(null);
    try {
      await action();
      reload();
    } catch (err) {
      setActionErr(err instanceof Error ? err.message : "Save failed");
    }
  }

  function memberPayload(nextWeights = weights, extra?: { personId: number; weight: number }) {
    const members = (pool?.members ?? []).map((member) => ({
      personId: member.personId,
      weight: Number(nextWeights[member.personId] ?? member.weight),
    }));
    if (extra) members.push(extra);
    return members;
  }

  async function saveSettings(event: FormEvent) {
    event.preventDefault();
    if (!pool) return;
    const weight = Number(ownerWeight);
    if (!Number.isInteger(weight) || weight < 1) {
      setActionErr("Your weight must be a positive integer");
      return;
    }
    await run(() =>
      updateSharedPool(pool.id, {
        name: name.trim(),
        currency,
        shareMode,
        ownerWeight: weight,
        startsOn: startsOn || null,
        endsOn: endsOn || null,
        notes: notes.trim() || null,
      }),
    );
  }

  async function saveMembers(event: FormEvent) {
    event.preventDefault();
    if (!pool) return;
    await run(() => updateSharedPool(pool.id, { members: memberPayload() }));
  }

  async function addNewPerson(event: FormEvent) {
    event.preventDefault();
    if (!pool) return;
    const trimmed = personName.trim();
    if (!trimmed) {
      setActionErr("Name required");
      return;
    }
    await run(async () => {
      const created = await createSharedPerson({ name: trimmed });
      await updateSharedPool(pool.id, {
        members: memberPayload(weights, { personId: created.id, weight: 1 }),
      });
      setPersonName("");
    });
  }

  async function addExisting(event: FormEvent) {
    event.preventDefault();
    if (!pool || !existingPersonId) return;
    await run(async () => {
      await updateSharedPool(pool.id, {
        members: memberPayload(weights, { personId: Number(existingPersonId), weight: 1 }),
      });
      setExistingPersonId("");
    });
  }

  async function removeMember(personId: number) {
    if (!pool) return;
    await run(() =>
      updateSharedPool(pool.id, {
        members: pool.members
          .filter((member) => member.personId !== personId)
          .map((member) => ({
            personId: member.personId,
            weight: Number(weights[member.personId] ?? member.weight),
          })),
      }),
    );
  }

  async function saveRules(event: FormEvent) {
    event.preventDefault();
    if (!pool) return;
    await run(() =>
      updateSharedPool(pool.id, {
        rules: [
          ...categoryIds.map((categoryId) => ({ kind: "CATEGORY" as const, categoryId })),
          ...tagIds.map((tagId) => ({ kind: "TAG" as const, tagId })),
        ],
      }),
    );
  }

  function toggleId(list: number[], id: number, checked: boolean): number[] {
    if (checked) return list.includes(id) ? list : [...list, id];
    return list.filter((value) => value !== id);
  }

  async function savePartial(lineId: number) {
    if (!pool) return;
    const raw = partials[lineId];
    const amount = Number(raw);
    if (!Number.isFinite(amount) || amount <= 0) {
      setActionErr("Amount must be a positive number");
      return;
    }
    await run(() => setSharedPoolTransaction(pool.id, lineId, { excluded: false, amount }));
  }

  async function excludeLine(lineId: number, excluded: boolean) {
    if (!pool) return;
    await run(() => setSharedPoolTransaction(pool.id, lineId, { excluded }));
  }

  async function resetLine(lineId: number) {
    if (!pool) return;
    await run(() => clearSharedPoolTransaction(pool.id, lineId));
  }

  async function addPayment(event: FormEvent) {
    event.preventDefault();
    if (!pool) return;
    const amount = Number(payAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setActionErr("Amount must be a positive number");
      return;
    }
    if (!payDate) {
      setActionErr("Date required");
      return;
    }
    await run(async () => {
      await createSharedContribution(pool.id, {
        personId: payer === "owner" ? null : Number(payer),
        amount,
        currency: payCurrency,
        occurredAt: payDate,
        note: payNote.trim() || null,
      });
      setPayAmount("");
      setPayNote("");
    });
  }

  async function removePayment(contributionId: number) {
    if (!pool) return;
    await run(() => deleteSharedContribution(pool.id, contributionId));
  }

  return (
    <>
      <PageHeader
        title={pool?.name ?? "Shared pool"}
        subtitle="Your ledger expenses match the rules below. Payments by other people stay off the ledger."
        actions={<Link to="/organize/shared">All pools</Link>}
      />
      {actionErr ? <p className="error-banner">{actionErr}</p> : null}
      <StatusBlock
        loading={loading && !pool}
        error={error}
        empty={false}
        loadingMessage="Loading shared pool…"
      />
      {pool ? (
        <PoolBody
          pool={pool}
          tags={data?.tags ?? []}
          tree={tree}
          availablePeople={availablePeople}
          name={name}
          currency={currency}
          shareMode={shareMode}
          ownerWeight={ownerWeight}
          startsOn={startsOn}
          endsOn={endsOn}
          notes={notes}
          weights={weights}
          categoryIds={categoryIds}
          tagIds={tagIds}
          personName={personName}
          existingPersonId={existingPersonId}
          payer={payer}
          payAmount={payAmount}
          payCurrency={payCurrency}
          payDate={payDate}
          payNote={payNote}
          partials={partials}
          onName={setName}
          onCurrency={setCurrency}
          onShareMode={setShareMode}
          onOwnerWeight={setOwnerWeight}
          onStartsOn={setStartsOn}
          onEndsOn={setEndsOn}
          onNotes={setNotes}
          onWeight={(personId, value) => setWeights((current) => ({ ...current, [personId]: value }))}
          onPersonName={setPersonName}
          onExistingPersonId={setExistingPersonId}
          onPayer={setPayer}
          onPayAmount={setPayAmount}
          onPayCurrency={setPayCurrency}
          onPayDate={setPayDate}
          onPayNote={setPayNote}
          onPartial={(id, value) => setPartials((current) => ({ ...current, [id]: value }))}
          onSaveSettings={(event) => void saveSettings(event)}
          onSaveMembers={(event) => void saveMembers(event)}
          onAddNewPerson={(event) => void addNewPerson(event)}
          onAddExisting={(event) => void addExisting(event)}
          onRemoveMember={(personId) => void removeMember(personId)}
          onSaveRules={(event) => void saveRules(event)}
          onToggleCategory={(id, checked) => setCategoryIds((current) => toggleId(current, id, checked))}
          onToggleTag={(id, checked) => setTagIds((current) => toggleId(current, id, checked))}
          onSavePartial={(id) => void savePartial(id)}
          onExclude={(id, excluded) => void excludeLine(id, excluded)}
          onResetLine={(id) => void resetLine(id)}
          onAddPayment={(event) => void addPayment(event)}
          onRemovePayment={(id) => void removePayment(id)}
        />
      ) : null}
    </>
  );
}

function PoolBody(props: {
  pool: SharedPoolDetail;
  tags: Tag[];
  tree: Array<{ category: Category; depth: number }>;
  availablePeople: Array<{ id: number; name: string }>;
  name: string;
  currency: string;
  shareMode: ShareMode;
  ownerWeight: string;
  startsOn: string;
  endsOn: string;
  notes: string;
  weights: Record<number, string>;
  categoryIds: number[];
  tagIds: number[];
  personName: string;
  existingPersonId: string;
  payer: string;
  payAmount: string;
  payCurrency: string;
  payDate: string;
  payNote: string;
  partials: Record<number, string>;
  onName: (value: string) => void;
  onCurrency: (value: string) => void;
  onShareMode: (value: ShareMode) => void;
  onOwnerWeight: (value: string) => void;
  onStartsOn: (value: string) => void;
  onEndsOn: (value: string) => void;
  onNotes: (value: string) => void;
  onWeight: (personId: number, value: string) => void;
  onPersonName: (value: string) => void;
  onExistingPersonId: (value: string) => void;
  onPayer: (value: string) => void;
  onPayAmount: (value: string) => void;
  onPayCurrency: (value: string) => void;
  onPayDate: (value: string) => void;
  onPayNote: (value: string) => void;
  onPartial: (id: number, value: string) => void;
  onSaveSettings: (event: FormEvent) => void;
  onSaveMembers: (event: FormEvent) => void;
  onAddNewPerson: (event: FormEvent) => void;
  onAddExisting: (event: FormEvent) => void;
  onRemoveMember: (personId: number) => void;
  onSaveRules: (event: FormEvent) => void;
  onToggleCategory: (id: number, checked: boolean) => void;
  onToggleTag: (id: number, checked: boolean) => void;
  onSavePartial: (id: number) => void;
  onExclude: (id: number, excluded: boolean) => void;
  onResetLine: (id: number) => void;
  onAddPayment: (event: FormEvent) => void;
  onRemovePayment: (id: number) => void;
}) {
  const { pool } = props;
  return (
    <>
      {!pool.summary.settlementReady ? (
        <p className="error-banner" role="status">
          Settlement is on hold until every included amount can be converted into {pool.currency}. Exclude a row or add the missing NBP rate.
        </p>
      ) : null}

      <h3 className="section-title">Summary</h3>
      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th>Person</th>
              <th>Paid</th>
              <th>Share</th>
              <th>Balance</th>
            </tr>
          </thead>
          <tbody>
            {pool.summary.people.map((person) => (
              <tr key={person.personId ?? "owner"}>
                <td>{person.name}</td>
                <td>{moneyOrDash(person.paid, pool.currency)}</td>
                <td>{moneyOrDash(person.share, pool.currency)}</td>
                <td>{signedMoney(person.net, pool.currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pool.summary.settlementReady ? (
        <p>
          Total {moneyOrDash(pool.summary.total, pool.currency)}
          {pool.summary.settlements.length === 0
            ? ". Nothing to settle."
            : `. ${pool.summary.settlements
                .map(
                  (line) =>
                    `${line.fromName} pays ${line.toName} ${formatMoney(line.amount, pool.currency)}`,
                )
                .join(". ")}.`}
        </p>
      ) : null}

      <h3 className="section-title">Pool</h3>
      <form className="form-grid" onSubmit={props.onSaveSettings}>
        <label>
          Name
          <input className="field-control" value={props.name} onChange={(event) => props.onName(event.target.value)} />
        </label>
        <label>
          Currency
          <select className="field-control" value={props.currency} onChange={(event) => props.onCurrency(event.target.value)}>
            {CURRENCIES.map((code) => (
              <option key={code} value={code}>{code}</option>
            ))}
          </select>
        </label>
        <label>
          Split
          <select
            className="field-control"
            value={props.shareMode}
            onChange={(event) => props.onShareMode(event.target.value as ShareMode)}
          >
            <option value="EQUAL">Equal</option>
            <option value="WEIGHTS">Weights</option>
          </select>
        </label>
        {props.shareMode === "WEIGHTS" ? (
          <label>
            Your weight
            <input
              className="field-control"
              inputMode="numeric"
              value={props.ownerWeight}
              onChange={(event) => props.onOwnerWeight(event.target.value)}
            />
          </label>
        ) : null}
        <label>
          From
          <input className="field-control" type="date" value={props.startsOn} onChange={(event) => props.onStartsOn(event.target.value)} />
        </label>
        <label>
          To
          <input className="field-control" type="date" value={props.endsOn} onChange={(event) => props.onEndsOn(event.target.value)} />
        </label>
        <label>
          Notes
          <input className="field-control" value={props.notes} onChange={(event) => props.onNotes(event.target.value)} />
        </label>
        <div className="form-actions-row">
          <button type="submit" className="btn-primary">Save pool</button>
        </div>
      </form>

      <h3 className="section-title">People</h3>
      <form onSubmit={props.onSaveMembers}>
        {pool.members.length === 0 ? <p className="muted">No other people yet.</p> : null}
        {pool.members.length > 0 ? (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  {props.shareMode === "WEIGHTS" ? <th>Weight</th> : null}
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {pool.members.map((member) => (
                  <tr key={member.personId}>
                    <td>{member.name}</td>
                    {props.shareMode === "WEIGHTS" ? (
                      <td>
                        <input
                          className="field-control"
                          inputMode="numeric"
                          aria-label={`Weight for ${member.name}`}
                          value={props.weights[member.personId] ?? String(member.weight)}
                          onChange={(event) => props.onWeight(member.personId, event.target.value)}
                        />
                      </td>
                    ) : null}
                    <td>
                      <button type="button" className="btn-danger" onClick={() => props.onRemoveMember(member.personId)}>
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        {props.shareMode === "WEIGHTS" && pool.members.length > 0 ? (
          <div className="form-actions-row">
            <button type="submit" className="btn-primary">Save weights</button>
          </div>
        ) : null}
      </form>
      <form className="form-grid" onSubmit={props.onAddNewPerson}>
        <label>
          New person
          <input
            className="field-control"
            value={props.personName}
            aria-label="New person name"
            onChange={(event) => props.onPersonName(event.target.value)}
          />
        </label>
        <div className="form-actions-row">
          <button type="submit" className="btn-primary">Add person</button>
        </div>
      </form>
      {props.availablePeople.length > 0 ? (
        <form className="form-grid" onSubmit={props.onAddExisting}>
          <label>
            Existing person
            <select
              className="field-control"
              value={props.existingPersonId}
              aria-label="Existing person"
              onChange={(event) => props.onExistingPersonId(event.target.value)}
            >
              <option value="">Select…</option>
              {props.availablePeople.map((person) => (
                <option key={person.id} value={person.id}>{person.name}</option>
              ))}
            </select>
          </label>
          <div className="form-actions-row">
            <button type="submit" className="btn-primary" disabled={!props.existingPersonId}>
              Add to pool
            </button>
          </div>
        </form>
      ) : null}

      <h3 className="section-title">Rules</h3>
      <form onSubmit={props.onSaveRules}>
        <p className="muted">Expense categories include their subcategories. A transaction that matches more than one rule is counted once.</p>
        <fieldset>
          <legend>Categories</legend>
          {props.tree.length === 0 ? <p className="muted">No expense categories yet.</p> : null}
          {props.tree.map((row) => (
            <label key={row.category.id} style={{ display: "block", paddingLeft: `${row.depth}rem` }}>
              <input
                type="checkbox"
                checked={props.categoryIds.includes(row.category.id)}
                onChange={(event) => props.onToggleCategory(row.category.id, event.target.checked)}
              />
              {row.category.name}
            </label>
          ))}
        </fieldset>
        <fieldset>
          <legend>Tags</legend>
          {props.tags.length === 0 ? <p className="muted">No tags yet.</p> : null}
          {props.tags.map((tag) => (
            <label key={tag.id} style={{ display: "block" }}>
              <input
                type="checkbox"
                checked={props.tagIds.includes(tag.id)}
                onChange={(event) => props.onToggleTag(tag.id, event.target.checked)}
              />
              {tag.name}
            </label>
          ))}
        </fieldset>
        <div className="form-actions-row">
          <button type="submit" className="btn-primary">Save rules</button>
        </div>
      </form>

      <h3 className="section-title">Your expenses</h3>
      {pool.ledgerLines.length === 0 ? (
        <p className="empty-state" role="status">No matching expenses yet.</p>
      ) : (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Description</th>
                <th>Account</th>
                <th>Amount</th>
                <th>In pool</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {pool.ledgerLines.map((line) => (
                <tr key={line.transactionId}>
                  <td>{line.occurredAt.slice(0, 10)}</td>
                  <td>{line.description || line.categoryName || "Expense"}</td>
                  <td>
                    <Link to={`/accounts/${line.accountId}`}>{line.accountName}</Link>
                  </td>
                  <td>{formatMoney(line.sourceAmount, line.sourceCurrency)}</td>
                  <td>
                    {line.excluded
                      ? "Excluded"
                      : line.fxMissing
                        ? "FX missing"
                        : moneyOrDash(line.poolAmount, pool.currency)}
                  </td>
                  <td className="col-actions">
                    <input
                      className="field-control"
                      aria-label={`Amount counted for ${line.description || "expense"}`}
                      value={props.partials[line.transactionId] ?? ""}
                      onChange={(event) => props.onPartial(line.transactionId, event.target.value)}
                    />
                    <button type="button" className="btn-primary" onClick={() => props.onSavePartial(line.transactionId)}>
                      Count
                    </button>
                    <button
                      type="button"
                      onClick={() => props.onExclude(line.transactionId, !line.excluded)}
                    >
                      {line.excluded ? "Include" : "Exclude"}
                    </button>
                    {line.excluded || line.attributedAmount !== line.sourceAmount ? (
                      <button type="button" onClick={() => props.onResetLine(line.transactionId)}>
                        Reset
                      </button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h3 className="section-title">Other payments</h3>
      {pool.contributions.length === 0 ? (
        <p className="muted">No manual payments yet.</p>
      ) : (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Person</th>
                <th>Amount</th>
                <th>In pool</th>
                <th>Note</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {pool.contributions.map((row) => (
                <tr key={row.id}>
                  <td>{row.occurredAt.slice(0, 10)}</td>
                  <td>{row.personName}</td>
                  <td>{formatMoney(row.amount, row.currency)}</td>
                  <td>{row.fxMissing ? "FX missing" : moneyOrDash(row.poolAmount, pool.currency)}</td>
                  <td>{row.note}</td>
                  <td>
                    <button type="button" className="btn-danger" onClick={() => props.onRemovePayment(row.id)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <form className="form-grid" onSubmit={props.onAddPayment}>
        <label>
          Paid by
          <select className="field-control" value={props.payer} onChange={(event) => props.onPayer(event.target.value)}>
            <option value="owner">You</option>
            {pool.members.map((member) => (
              <option key={member.personId} value={member.personId}>{member.name}</option>
            ))}
          </select>
        </label>
        <label>
          Amount
          <input
            className="field-control"
            inputMode="decimal"
            value={props.payAmount}
            aria-label="Payment amount"
            onChange={(event) => props.onPayAmount(event.target.value)}
          />
        </label>
        <label>
          Currency
          <select className="field-control" value={props.payCurrency} onChange={(event) => props.onPayCurrency(event.target.value)}>
            {CURRENCIES.map((code) => (
              <option key={code} value={code}>{code}</option>
            ))}
          </select>
        </label>
        <label>
          Date
          <input className="field-control" type="date" value={props.payDate} onChange={(event) => props.onPayDate(event.target.value)} />
        </label>
        <label>
          Note
          <input className="field-control" value={props.payNote} onChange={(event) => props.onPayNote(event.target.value)} />
        </label>
        <div className="form-actions-row">
          <button type="submit" className="btn-primary">Add payment</button>
        </div>
      </form>
    </>
  );
}
