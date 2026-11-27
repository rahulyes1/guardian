import { test } from "node:test";
import assert from "node:assert/strict";
import { parseAmount, matchFund, parseFundPaste, mergeImport } from "../lib/fundImport.js";

const F = (code, name, nav = 100) => [code, name, "H", 0, nav, "2026-11-26"];
const funds = [F(1, "Nippon India Growth Mid Cap Fund", 200), F(2, "Nippon India Small Cap Fund"), F(3, "HDFC Mid Cap Fund"),
  F(4, "HDFC Nifty Midcap 150 Index Fund"), F(5, "HDFC Nifty Smallcap 250 Index Fund"), F(6, "Invesco India Smallcap Fund"), F(7, "HDFC Flexi Cap Fund")];

test("amounts in rupees, k and lakh", () => {
  assert.equal(parseAmount("₹1,04,161"), 104161);
  assert.equal(parseAmount("9.61k"), 9610);
  assert.equal(parseAmount("1.03L"), 103000);
  for (const bad of ["", "abc", "-5", "12x"]) assert.equal(parseAmount(bad), null);
});

test("matches the closest name and refuses ties or unknown funds", () => {
  assert.equal(matchFund("HDFC Mid Cap Fund", funds).fund[0], 3);
  assert.equal(matchFund("Invesco India Small Cap", funds).fund[0], 6);
  assert.equal(matchFund("HDFC Nifty Smallcap 250 Index Fund", funds).fund[0], 5);
  assert.ok(matchFund("Quant Small Cap", funds).error);
  assert.ok(matchFund("HDFC Cap", funds).error);
});

test("units come from current value / NAV; bad and repeated lines are reported", () => {
  const rows = parseFundPaste("Nippon India Growth Mid Cap | 104161 | 103755\nbad line\nNippon India Growth Midcap Fund | 1 | 1", funds);
  assert.equal(rows[0].units, 518.775);
  assert.ok(rows[1].error && rows[2].error);
});

test("import replaces the same fund and keeps the others", () => {
  const out = mergeImport([{ id: 1, code: 1, kind: "sip" }, { id: 2, code: 99 }], [{ code: 1, name: "A", units: 2, invested: 5 }, { error: "x" }], 10);
  assert.deepEqual(out.map((h) => h.code), [99, 1]);
  assert.equal(out[1].kind, "units");
});
