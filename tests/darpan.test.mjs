import test from "node:test";
import assert from "node:assert/strict";
import { cleanPlan, planReady, project, milestones, levers, monthlyIncome, inrShort } from "../lib/darpan.js";

// made-up figures
const plan = cleanPlan({ age: 30, retireAge: 60, sip: 10000, sipStep: 0 });

test("matches the Dhan Darpan engine: ₹10k a month at 12% for 33 years", () => {
  const r = project(cleanPlan({ age: 27, retireAge: 60, sip: 10000, sipStep: 0 }), 0);
  // closed form for payments at the start of each month
  const i = 0.01, n = 396;
  assert.ok(Math.abs(r.total - 10000 * ((Math.pow(1 + i, n) - 1) / i) * (1 + i)) < 1);
});

test("blank and bad inputs fall back; age is required", () => {
  const p = cleanPlan({ age: "", retireAge: "abc", sip: -5, mfReturn: 99 });
  assert.equal(p.retireAge, 60); assert.equal(p.sip, 0); assert.equal(p.mfReturn, 25);
  assert.equal(planReady(p), false); assert.equal(planReady(plan), true);
  assert.equal(planReady(cleanPlan({ age: 65 })), false);
});

test("pools add up, path ends at the total, today's money is lower", () => {
  const r = project({ ...plan, nps: 100000, npsMonthly: 5000, pf: 50000, pfMonthly: 4000 }, 200000);
  assert.ok(Math.abs(r.mf + r.nps + r.pf - r.total) < 1e-6);
  assert.equal(r.today, 350000);
  assert.equal(r.path.length, 31);
  assert.ok(Math.abs(r.path.at(-1).total - r.total) < 1e-6);
  assert.ok(r.real < r.total);
});

test("scenario shift leaves PF alone; milestones and levers behave", () => {
  const p = { ...plan, pf: 100000 };
  assert.equal(project(p, 0, { shift: -2 }).pf, project(p, 0).pf);
  const [one, , huge] = milestones(project(plan, 0), [1e5, 1e7, 1e12]);
  assert.equal(one.age, 31); assert.equal(huge.age, null);
  const l = levers(plan, 100000);
  assert.equal(l.length, 5);
  for (let k = 1; k < l.length; k++) assert.ok(Math.abs(l[k - 1].change) >= Math.abs(l[k].change));
  assert.ok(l.find((x) => x.label.startsWith("Pause")).change < 0);
});

test("monthly income uses up the corpus", () => {
  assert.ok(Math.abs(monthlyIncome(1200000, 0, 0, 10) - 10000) < 1e-6);
  let bal = 1e7, w = monthlyIncome(1e7, 8, 6, 30);
  for (let m = 0; m < 360; m++) { if (m && m % 12 === 0) w *= 1.06; bal = bal * (1 + 0.08 / 12) - w; }
  assert.ok(Math.abs(bal) < 1);
});
