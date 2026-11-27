// Pure helpers for "My fund portfolio": newest NAV, one-NAV change, summary and sorting.

/** Add the AMFI list's NAV when it is newer than the fund's history. row: [code, name, house, cat, nav, date] */
export function withLatest(navs, row) {
  const last = navs?.[navs.length - 1];
  return last && row && row[4] > 0 && row[5] > last[0] ? [...navs, [row[5], row[4]]] : navs;
}

/** Change from the previous NAV to the newest one. */
export function navMove(navs) {
  const last = navs?.[navs.length - 1], prev = navs?.[navs.length - 2];
  if (!last || !prev || !(prev[1] > 0)) return { pct: null, prevDate: null };
  return { pct: (last[1] / prev[1] - 1) * 100, prevDate: prev[0] };
}

export const newestDate = (dates) => dates.filter(Boolean).sort().pop() || null;

/**
 * rows: [{ code, name, value, invested, dayChg, dayPct, date }]
 * The day change only adds funds priced on the newest date, so different days are never mixed.
 */
export function summarise(rows, newest) {
  const fresh = rows.filter((r) => r.date >= newest && r.dayPct != null);
  const change = fresh.reduce((a, r) => a + r.dayChg, 0);
  const before = fresh.reduce((a, r) => a + r.value - r.dayChg, 0);
  const byMove = [...fresh].sort((a, b) => b.dayPct - a.dayPct);
  const best = byMove[0], worst = byMove[byMove.length - 1];
  return {
    count: fresh.length, change, pct: before > 0 ? (change / before) * 100 : null,
    best: best && best.dayPct > 0 ? best : null,
    worst: worst && worst.dayPct < 0 ? worst : null,
  };
}

const gainPct = (r) => (r.invested > 0 ? (r.value / r.invested - 1) * 100 : null);
export const SORTS = { value: (r) => r.value, day: (r) => r.dayPct, gain: gainPct };

/** Highest first; rows without a number go last. */
export function sortRows(rows, key) {
  const get = SORTS[key] || SORTS.value;
  const num = (r) => { const v = get(r); return v == null || !Number.isFinite(v) ? -Infinity : v; };
  return [...rows].sort((a, b) => (num(a) === num(b) ? 0 : num(b) > num(a) ? 1 : -1));
}
