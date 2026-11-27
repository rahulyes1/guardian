import test from "node:test";
import assert from "node:assert/strict";
import { withLatest, navMove, newestDate, summarise, sortRows } from "../lib/portfolioView.js";

const navs = [["2026-01-01", 100], ["2026-01-02", 101]];

test("a newer list NAV is added; an older or same one is not", () => {
  assert.equal(withLatest(navs, [1, "A", "H", 0, 103, "2026-01-05"]).length, 3);
  assert.equal(withLatest(navs, [1, "A", "H", 0, 103, "2026-01-02"]), navs);
  assert.equal(withLatest(navs, undefined), navs);
});

test("one-NAV change", () => {
  assert.ok(Math.abs(navMove(navs).pct - 1) < 1e-9);
  assert.equal(navMove(navs).prevDate, "2026-01-01");
  assert.equal(navMove([navs[0]]).pct, null);
});

test("summary never mixes dates", () => {
  const rows = [
    { name: "a", value: 110, dayChg: 10, dayPct: 10, date: "2026-01-02" },
    { name: "b", value: 95, dayChg: -5, dayPct: -5, date: "2026-01-02" },
    { name: "old", value: 500, dayChg: 50, dayPct: 11, date: "2026-01-01" },
  ];
  const s = summarise(rows, newestDate(rows.map((r) => r.date)));
  assert.equal(s.count, 2); assert.equal(s.change, 5); assert.equal(s.pct, 2.5);
  assert.equal(s.best.name, "a"); assert.equal(s.worst.name, "b");
});

test("sorting puts missing numbers last", () => {
  const rows = [{ id: 1, value: 10, invested: 0, dayPct: null }, { id: 2, value: 30, invested: 20, dayPct: -1 }, { id: 3, value: 20, invested: 10, dayPct: 2 }];
  assert.deepEqual(sortRows(rows, "value").map((r) => r.id), [2, 3, 1]);
  assert.deepEqual(sortRows(rows, "day").map((r) => r.id), [3, 2, 1]);
  assert.deepEqual(sortRows(rows, "gain").map((r) => r.id), [3, 2, 1]);
});
