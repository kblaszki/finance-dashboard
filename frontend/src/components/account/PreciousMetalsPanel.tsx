import { useCallback, useState, type FormEvent } from "react";
import {
  createMetalPosition,
  deleteMetalPosition,
  fetchMetalPositions,
  type MetalForm,
  type MetalKind,
} from "../../api/metalPositionsApi";
import { useAsyncData } from "../../hooks/useAsyncData";
import { formatMoney } from "../../utils/format";
import { StatusBlock } from "../ui/StatusBlock";
import {
  dateInputToIso,
  defaultOccurredAtValue,
  formatOccurredAt,
} from "./occurredAt";

const METALS: MetalKind[] = ["GOLD", "SILVER", "PLATINUM", "PALLADIUM"];
const FORMS: MetalForm[] = ["BULLION_BAR", "INVESTMENT_COIN"];
const TROY_OZ_G = 31.1034768;

type Props = {
  accountId: number;
  currency: string;
  onChanged: () => void;
};

export function PreciousMetalsPanel(props: Props) {
  const { accountId, currency, onChanged } = props;
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [metal, setMetal] = useState<MetalKind>("GOLD");
  const [form, setForm] = useState<MetalForm>("BULLION_BAR");
  const [quantity, setQuantity] = useState("1");
  const [unitMassGrams, setUnitMassGrams] = useState(String(TROY_OZ_G));
  const [purity, setPurity] = useState("0.9999");
  const [purchasedAt, setPurchasedAt] = useState(defaultOccurredAtValue);
  const [unitCost, setUnitCost] = useState("8000");
  const [costCurrency, setCostCurrency] = useState(currency || "PLN");
  const [notes, setNotes] = useState("");

  const load = useCallback(() => fetchMetalPositions(accountId), [accountId]);
  const { data, error, loading, reload } = useAsyncData(load);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const qty = Number(quantity);
    const mass = Number(unitMassGrams);
    const pur = Number(purity);
    const cost = Number(unitCost);
    if (!Number.isFinite(qty) || qty <= 0) {
      setFormError("quantity must be positive");
      return;
    }
    if (!Number.isFinite(mass) || mass <= 0) {
      setFormError("unitMassGrams must be positive");
      return;
    }
    if (!Number.isFinite(pur) || pur <= 0 || pur > 1) {
      setFormError("purity must be between 0 and 1");
      return;
    }
    if (!Number.isFinite(cost) || cost < 0) {
      setFormError("unitCost must be ≥ 0");
      return;
    }

    let purchasedAtIso: string;
    try {
      purchasedAtIso = dateInputToIso(purchasedAt);
    } catch {
      setFormError("purchasedAt must be a valid date");
      return;
    }

    setBusy(true);
    setFormError(null);
    try {
      await createMetalPosition(accountId, {
        metal,
        form,
        quantity: qty,
        unitMassGrams: mass,
        purity: pur,
        purchasedAt: purchasedAtIso,
        unitCost: cost,
        costCurrency,
        notes: notes.trim() || null,
      });
      setNotes("");
      reload();
      onChanged();
    } catch (e: unknown) {
      setFormError(e instanceof Error ? e.message : "Create failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(id: number) {
    setBusy(true);
    setFormError(null);
    try {
      await deleteMetalPosition(accountId, id);
      reload();
      onChanged();
    } catch (e: unknown) {
      setFormError(e instanceof Error ? e.message : "Delete failed");
    } finally {
      setBusy(false);
    }
  }

  const positions = data?.positions ?? [];
  const totals = data?.totals;

  return (
    <section className="card-section">
      <h2 className="section-title">Precious metals</h2>
      <p className="muted">
        Investment bullion lots valued from Yahoo futures (USD/oz: GC=F, SI=F,
        PL=F, PA=F) via NBP FX. Not dealer spot or tax advice.
      </p>

      <StatusBlock loading={loading} error={error} />

      {!loading && !error ? (
        <>
          {totals?.priceMissing ? (
            <p className="error-banner">
              Market price missing for one or more metals — run market sync or
              wait for Yahoo EOD.
            </p>
          ) : null}
          {totals?.fxMissing ? (
            <p className="error-banner">
              NBP FX mid missing for one or more metals — sync FX rates
              (`fx:sync`) so USD/oz closes convert to account currency.
            </p>
          ) : null}
          {totals ? (
            <p className="muted">
              Totals · fine {totals.fineMassGrams.toFixed(3)} g · gross{" "}
              {formatMoney(totals.grossValue, currency)} · cost{" "}
              {formatMoney(totals.costBasis, currency)} · uP&amp;L{" "}
              {formatMoney(totals.unrealizedPnl, currency)}
            </p>
          ) : null}
          {positions.length === 0 ? (
            <p className="muted">No metal positions yet.</p>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Metal</th>
                    <th>Form</th>
                    <th className="num">Qty</th>
                    <th className="num">Fine g</th>
                    <th className="num">USD/oz</th>
                    <th className="num">Gross</th>
                    <th className="num">Cost</th>
                    <th className="num">uP&amp;L</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {positions.map((p) => (
                    <tr key={p.id}>
                      <td className="col-text">
                        {p.metal}
                        <span className="muted">
                          {" "}
                          · {p.yahooSymbol ?? "—"}
                        </span>
                      </td>
                      <td>{p.form}</td>
                      <td className="num">{p.quantity}</td>
                      <td className="num">
                        {p.valuation.fineMassGrams.toFixed(3)}
                      </td>
                      <td className="num">
                        {p.valuation.priceMissing
                          ? "—"
                          : p.valuation.priceUsdPerOz}
                      </td>
                      <td className="num">
                        {p.valuation.grossValueAccountCcy == null
                          ? "—"
                          : formatMoney(
                              p.valuation.grossValueAccountCcy,
                              currency,
                            )}
                      </td>
                      <td className="num">
                        {p.valuation.costBasisAccountCcy == null
                          ? "—"
                          : formatMoney(
                              p.valuation.costBasisAccountCcy,
                              currency,
                            )}
                      </td>
                      <td className="num">
                        {p.valuation.unrealizedPnlAccountCcy == null
                          ? "—"
                          : formatMoney(
                              p.valuation.unrealizedPnlAccountCcy,
                              currency,
                            )}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn-link"
                          disabled={busy}
                          onClick={() => void handleDelete(p.id)}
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
        </>
      ) : null}

      {formError ? <p className="error-banner">{formError}</p> : null}

      <h3 className="section-title">Add position</h3>
      <form className="form-grid" onSubmit={(e) => void handleSubmit(e)}>
        <label>
          Metal
          <select
            className="field-control"
            value={metal}
            onChange={(e) => setMetal(e.target.value as MetalKind)}
          >
            {METALS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </label>
        <label>
          Form
          <select
            className="field-control"
            value={form}
            onChange={(e) => setForm(e.target.value as MetalForm)}
          >
            {FORMS.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </label>
        <label>
          Quantity
          <input
            className="field-control"
            type="number"
            min="0"
            step="any"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            required
          />
        </label>
        <label>
          Unit mass (g)
          <input
            className="field-control"
            type="number"
            min="0"
            step="any"
            value={unitMassGrams}
            onChange={(e) => setUnitMassGrams(e.target.value)}
            required
          />
          <button
            type="button"
            className="btn-link"
            onClick={() => setUnitMassGrams(String(TROY_OZ_G))}
          >
            Set 1 troy oz
          </button>
        </label>
        <label>
          Purity (0–1)
          <input
            className="field-control"
            type="number"
            min="0"
            max="1"
            step="any"
            value={purity}
            onChange={(e) => setPurity(e.target.value)}
            required
          />
        </label>
        <label>
          Purchased
          <input
            className="field-control"
            type="date"
            value={purchasedAt}
            onChange={(e) => setPurchasedAt(e.target.value)}
            required
          />
        </label>
        <label>
          Unit cost
          <input
            className="field-control"
            type="number"
            min="0"
            step="0.01"
            value={unitCost}
            onChange={(e) => setUnitCost(e.target.value)}
            required
          />
        </label>
        <label>
          Cost currency
          <select
            className="field-control"
            value={costCurrency}
            onChange={(e) => setCostCurrency(e.target.value)}
          >
            {["PLN", "EUR", "USD"].map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <label className="span-2">
          Notes
          <input
            className="field-control"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={500}
          />
        </label>
        <div className="form-actions span-2">
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? "Saving…" : "Add metal position"}
          </button>
        </div>
      </form>
      {positions[0] ? (
        <p className="muted">
          Example purchase date in table:{" "}
          {formatOccurredAt(positions[0].purchasedAt)}
        </p>
      ) : null}
    </section>
  );
}
