// Dhan Darpan: projects mutual funds + NPS + PF to retirement.
// Same maths as the Dhan Darpan engine: monthly compounding at rate/12, money added at the start
// of each month, contributions stepped up once a year. Percent inputs are whole numbers (12 = 12%).
// No personal figures live here: the person types theirs in the app.

export const DARPAN_DEFAULTS = {
  age: null, retireAge: 60,
  sip: 0, sipStep: 5, mfReturn: 12,
  nps: 0, npsMonthly: 0, npsReturn: 12,
  pf: 0, pfMonthly: 0, pfReturn: 8,
  flowStep: 8, inflation: 6, asOf: null,
};

const LIMITS = {
  age: [18, 75], retireAge: [30, 80], sip: [0, 1e7], sipStep: [0, 25], mfReturn: [0, 25],
  nps: [0, 1e10], npsMonthly: [0, 1e7], npsReturn: [0, 25],
  pf: [0, 1e10], pfMonthly: [0, 1e7], pfReturn: [0, 15], flowStep: [0, 25], inflation: [0, 15],
};

/** Saved or typed values → a safe, complete set. Blank or bad values fall back to the default. */
export function cleanPlan(input) {
  const out = { ...DARPAN_DEFAULTS };
  for (const [k, [lo, hi]] of Object.entries(LIMITS)) {
    const raw = input?.[k];
    if (raw === "" || raw == null || !Number.isFinite(Number(raw))) continue;
    out[k] = Math.min(hi, Math.max(lo, Number(raw)));
  }
  out.asOf = /^\d{4}-\d{2}-\d{2}$/.test(input?.asOf || "") ? input.asOf : null;
  return out;
}

export const planReady = (p) => p.age != null && p.retireAge > p.age;

function grow(pool, years) {
  const i = pool.rate / 100 / 12;
  let bal = pool.start, amt = pool.monthly, added = 0;
  const byYear = [bal];
  for (let m = 0; m < years * 12; m++) {
    if (m > 0 && m % 12 === 0) amt *= 1 + pool.step / 100;
    if (m >= (pool.delay || 0) * 12) { bal += amt; added += amt; }
    bal *= 1 + i;
    if ((m + 1) % 12 === 0) byYear.push(bal);
  }
  return { end: bal, added, byYear };
}

/** shift moves the market-linked returns (funds and NPS); PF's rate stays as entered. */
export function project(plan, mfValue, { shift = 0, delay = 0 } = {}) {
  const years = Math.max(0, Math.round(plan.retireAge - plan.age));
  const rate = (r) => Math.max(0, r + shift);
  const mf = grow({ start: mfValue, monthly: plan.sip, step: plan.sipStep, rate: rate(plan.mfReturn), delay }, years);
  const nps = grow({ start: plan.nps, monthly: plan.npsMonthly, step: plan.flowStep, rate: rate(plan.npsReturn) }, years);
  const pf = grow({ start: plan.pf, monthly: plan.pfMonthly, step: plan.flowStep, rate: plan.pfReturn }, years);
  const total = mf.end + nps.end + pf.end;
  const real = (v, y) => v / Math.pow(1 + plan.inflation / 100, y);
  return {
    years, total, real: real(total, years),
    mf: mf.end, nps: nps.end, pf: pf.end,
    today: mfValue + plan.nps + plan.pf,
    added: mf.added + nps.added + pf.added,
    path: mf.byYear.map((v, y) => {
      const t = v + nps.byYear[y] + pf.byYear[y];
      return { age: plan.age + y, total: t, real: real(t, y) };
    }),
  };
}

/** First age (whole years) at which the total reaches each target; null if not by retirement. */
export const milestones = (run, targets = [1e7, 5e7, 10e7]) =>
  targets.map((target) => ({ target, age: run.path.find((p) => p.total >= target)?.age ?? null }));

/** Change one thing at a time and rank by how much it moves the corpus (in today's rupees). */
export function levers(plan, mfValue) {
  const base = project(plan, mfValue).real;
  const rows = [
    { label: "Add ₹5,000 more to the monthly SIP", run: project({ ...plan, sip: plan.sip + 5000 }, mfValue) },
    { label: "Raise the yearly SIP step-up by 5 points", run: project({ ...plan, sipStep: plan.sipStep + 5 }, mfValue) },
    { label: "Retire 2 years later", run: project({ ...plan, retireAge: plan.retireAge + 2 }, mfValue) },
    { label: "Market returns 2 points lower", run: project(plan, mfValue, { shift: -2 }) },
  ];
  if (plan.sip > 0) rows.push({ label: "Pause the SIP for the first 3 years", run: project(plan, mfValue, { delay: 3 }) });
  return rows.map((r) => ({ label: r.label, change: r.run.real - base })).sort((a, b) => Math.abs(b.change) - Math.abs(a.change));
}

/** First-month income that uses up the corpus over `years`, rising with inflation. */
export function monthlyIncome(corpus, annualReturn, inflation, years) {
  const i = annualReturn / 100 / 12;
  let pv = 0, w = 1, d = 1; // present value of an income that starts at ₹1 a month
  for (let m = 0; m < years * 12; m++) {
    if (m > 0 && m % 12 === 0) w *= 1 + inflation / 100;
    d /= 1 + i;
    pv += w * d;
  }
  return pv > 0 ? corpus / pv : 0;
}

export function inrShort(v) {
  const a = Math.abs(v), s = v < 0 ? "−" : "";
  if (a >= 1e7) return `${s}₹${(a / 1e7).toFixed(2)} Cr`;
  if (a >= 1e5) return `${s}₹${(a / 1e5).toFixed(2)} L`;
  return `${s}₹${Math.round(a).toLocaleString("en-IN")}`;
}
