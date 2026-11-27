// Dhan Darpan card: your live fund value + NPS + PF, projected to retirement.
import { useState, useEffect } from "react";
import { cleanPlan, planReady, project, milestones, levers, monthlyIncome, inrShort } from "./lib/darpan.js";

const KEY = "td_darpan";
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch (_) { return null; } };
const small = { fontSize: 10.5, color: "var(--text3)", lineHeight: 1.45 };
const title = { fontSize: 11, fontWeight: 700, margin: "14px 0 4px" };

const FIELDS = [
  ["You", [["age", "Your age"], ["retireAge", "Retire at"], ["inflation", "Inflation %"]]],
  ["Mutual funds (today's value comes from your portfolio)", [["sip", "Monthly SIP ₹"], ["sipStep", "SIP step-up % a year"], ["mfReturn", "Return %"]]],
  ["NPS", [["nps", "Balance ₹"], ["npsMonthly", "Monthly, yours + employer ₹"], ["npsReturn", "Return %"]]],
  ["PF", [["pf", "Balance ₹"], ["pfMonthly", "Monthly, yours + employer ₹"], ["pfReturn", "Return %"], ["flowStep", "NPS & PF yearly rise %"]]],
];

function Table({ heads, rows }) {
  const cell = (i) => ({ padding: "5px 0 5px 8px", textAlign: i ? "right" : "left", paddingLeft: i ? 8 : 0 });
  return (
    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11.5 }}>
      <thead><tr>{heads.map((h, i) => <th key={h} style={{ ...cell(i), fontSize: 10, color: "var(--text3)", fontWeight: 600 }}>{h}</th>)}</tr></thead>
      <tbody>{rows.map((r) => <tr key={r[0]} style={{ borderTop: "1px solid var(--border)" }}>{r.map((c, i) => <td key={i} style={{ ...cell(i), fontFamily: i ? "var(--mono)" : undefined }}>{c}</td>)}</tr>)}</tbody>
    </table>
  );
}

function PlanForm({ plan, onSave }) {
  const [d, setD] = useState(() => Object.fromEntries(Object.entries(plan).map(([k, v]) => [k, v == null ? "" : String(v)])));
  const next = cleanPlan(Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v.replace(/[,₹\s]/g, "")])));
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (planReady(next)) onSave({ ...next, asOf: d.asOf || new Date().toISOString().slice(0, 10) }); }}
      style={{ border: "1px dashed var(--border2)", borderRadius: 10, padding: 10, margin: "8px 0" }}>
      {FIELDS.map(([group, fields]) => (
        <div key={group}>
          <div style={{ ...title, marginTop: 6 }}>{group}</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            {fields.map(([k, label]) => (
              <label key={k} style={small}>{label}
                <input inputMode="decimal" value={d[k]} onChange={(e) => setD({ ...d, [k]: e.target.value })} style={{ width: "100%" }} />
              </label>
            ))}
          </div>
        </div>
      ))}
      <label style={{ ...small, display: "block", marginTop: 8 }}>NPS / PF balances as on
        <input type="date" value={d.asOf} onChange={(e) => setD({ ...d, asOf: e.target.value })} style={{ width: "100%" }} />
      </label>
      <button type="submit" className="chip" disabled={!planReady(next)} style={{ marginTop: 10 }}>Show my future</button>
      {!planReady(next) && <div style={{ ...small, marginTop: 6 }}>Enter your age. The retirement age must be higher.</div>}
    </form>
  );
}

function Results({ plan, mfValue }) {
  const base = project(plan, mfValue), low = project(plan, mfValue, { shift: -2 }), high = project(plan, mfValue, { shift: 2 });
  const income = monthlyIncome(base.total, 8, plan.inflation, 30) / Math.pow(1 + plan.inflation / 100, base.years);
  const ages = [...new Set([35, 40, 45, 50, 55].filter((a) => a > plan.age && a < plan.retireAge).concat(plan.retireAge))];
  const moves = levers(plan, mfValue);
  const growth = Math.max(0, base.total - base.today - base.added);
  const stale = plan.asOf && Date.now() - Date.parse(plan.asOf) > 92 * 864e5;
  return (
    <>
      <div style={{ margin: "10px 0 4px" }}>
        <div style={{ fontSize: 10, color: "var(--text3)" }}>AT {plan.retireAge}, IN TODAY'S MONEY</div>
        <div style={{ fontFamily: "var(--mono)", fontSize: 22, fontWeight: 700 }}>{inrShort(base.real)}</div>
        <div style={{ fontSize: 11.5, color: "var(--text2)", lineHeight: 1.5 }}>
          The statement would show {inrShort(base.total)}. Of that, {inrShort(base.today)} is what you hold now, {inrShort(base.added)} is what you add and {inrShort(growth)} is growth.
          It could pay about {inrShort(income)} a month in today's money for 30 years, if it earns 8% after you retire.
        </div>
      </div>
      <div style={title}>Your path</div>
      <Table heads={["Age", "Corpus", "Today's money"]} rows={base.path.filter((p) => ages.includes(p.age)).map((p) => [p.age, inrShort(p.total), inrShort(p.real)])} />
      <div style={title}>Three futures at {plan.retireAge}</div>
      <Table heads={["Funds & NPS returns", "Corpus", "Today's money"]} rows={[["2 points lower", low], ["As entered", base], ["2 points higher", high]].map(([n, r]) => [n, inrShort(r.total), inrShort(r.real)])} />
      <div style={title}>What moves your future most</div>
      <Table heads={["Change one thing", "Today's money"]} rows={moves.map((m) => [m.label, `${m.change >= 0 ? "+" : ""}${inrShort(m.change)}`])} />
      <div style={title}>Milestones (statement value)</div>
      <Table heads={["Target", "Age"]} rows={milestones(base).map((m) => [inrShort(m.target), m.age ?? `after ${plan.retireAge}`])} />
      <div style={{ ...small, marginTop: 10 }}>
        At {plan.retireAge}: funds {inrShort(base.mf)} · NPS {inrShort(base.nps)} · PF {inrShort(base.pf)}.
        NPS and PF are the figures you typed{plan.asOf ? ` (as on ${plan.asOf})` : ""}.
        These are projections from your assumptions, not promises. Tax, fund charges not already in NAV, and NPS withdrawal and annuity rules are left out.
      </div>
      {stale && <div style={{ ...small, color: "var(--red)" }}>Your NPS and PF balances are over 3 months old. Update them.</div>}
    </>
  );
}

export default function DhanDarpan({ mfValue, mfPending, onSave }) {
  const [saved, setSaved] = useState(read);
  const [editing, setEditing] = useState(false);
  useEffect(() => { const on = () => setSaved(read()); window.addEventListener(KEY, on); return () => window.removeEventListener(KEY, on); }, []);
  const plan = cleanPlan(saved);
  const ready = planReady(plan);
  const save = (next) => {
    setSaved(next); setEditing(false);
    if (onSave) onSave(next);
    else { try { localStorage.setItem(KEY, JSON.stringify(next)); } catch (_) {} }
  };
  return (
    <div className="card" style={{ marginBottom: 12, paddingTop: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <div className="label">Dhan Darpan · wealth mirror</div>
        <button className="chip chip-sm" onClick={() => setEditing((v) => !v)}>{editing ? "Close" : ready ? "My numbers" : "Set up"}</button>
      </div>
      {editing && <PlanForm plan={plan} onSave={save} />}
      {!ready && !editing && <div style={{ ...small, fontSize: 12, paddingTop: 8 }}>See where your funds, NPS and PF could take you. Your fund value fills in from the portfolio above.</div>}
      {ready && !editing && (mfPending
        ? <div style={{ ...small, fontSize: 12, paddingTop: 8 }}>{mfPending}</div>
        : <Results plan={plan} mfValue={mfValue} />)}
    </div>
  );
}
