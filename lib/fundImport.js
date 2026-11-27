// Paste import for the fund portfolio: one line per fund, "name | invested | current value".
// Units are estimated as current value ÷ latest NAV. Nothing here is stored or sent anywhere.

/** "₹1,04,161", "1.03L", "9.61k" → rupees; anything else → null. */
export function parseAmount(s) {
  const m = String(s ?? "").replace(/[₹,\s]/g, "").match(/^(\d+(?:\.\d+)?)(k|l|lakh|cr)?$/i);
  if (!m) return null;
  const mult = { k: 1e3, l: 1e5, lakh: 1e5, cr: 1e7 }[(m[2] || "").toLowerCase()] || 1;
  return Math.round(Number(m[1]) * mult * 100) / 100;
}

const SKIP = new Set(["fund", "scheme", "direct", "plan", "growth", "option", "the"]);
// "Growth" is part of some fund names, so it is ignored on both sides of the comparison
const words = (s) => String(s).toLowerCase()
  .replace(/(small|mid|large|flexi|multi|micro)\s*-?\s*cap/g, "$1 cap")
  .split(/[^a-z0-9]+/).filter((w) => w && !SKIP.has(w));

/** funds: [[code, name, house, catIndex, nav, navDate]] → { fund } or { error }. Never guesses between ties. */
export function matchFund(query, funds) {
  const q = words(query);
  if (q.length < 2) return { error: "fund name is too short" };
  const hits = [];
  for (const f of funds) {
    const w = new Set(words(f[1]));
    if (q.every((x) => w.has(x))) hits.push({ f, extra: w.size - new Set(q).size });
  }
  if (!hits.length) return { error: "no matching fund found" };
  const best = Math.min(...hits.map((h) => h.extra));
  const top = hits.filter((h) => h.extra === best);
  if (top.length > 1) return { error: `matches ${top.length} funds, write the full name` };
  return { fund: top[0].f };
}

/** Pasted text → [{ line, error } | { line, code, name, units, invested, current, nav, navDate }] */
export function parseFundPaste(text, funds) {
  const seen = new Set();
  return String(text || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((line) => {
    const parts = line.split(/\s*[|;\t]\s*/);
    if (parts.length !== 3) return { line, error: "use: name | invested | current value" };
    const invested = parseAmount(parts[1]), current = parseAmount(parts[2]);
    if (!(invested > 0) || !(current > 0)) return { line, error: "amounts must be numbers above 0" };
    const { fund, error } = matchFund(parts[0], funds || []);
    if (error) return { line, error };
    const [code, name, , , nav, navDate] = fund;
    if (!(nav > 0)) return { line, error: "no latest price for this fund" };
    if (seen.has(code)) return { line, error: "this fund is listed twice" };
    seen.add(code);
    return { line, code, name, units: Math.round((current / nav) * 1000) / 1000, invested, current, nav, navDate };
  });
}

/** Imported rows replace every earlier entry of the same fund; other holdings stay. */
export function mergeImport(holdings, rows, now = Date.now()) {
  const good = rows.filter((r) => !r.error);
  const codes = new Set(good.map((r) => r.code));
  const added = good.map((r, i) => ({ id: now + i, code: r.code, name: r.name, kind: "units", units: r.units, invested: r.invested, date: null }));
  return [...holdings.filter((h) => !codes.has(h.code)), ...added];
}
