// Recomputes the twin-build medians quoted in README.md's "What the wheel
// strength regressor actually tells you" table and the hub percentages
// below it. Same 2,400-build factorial as build_dataset.js, also keeping
// F_rad and the tension-to-buckling ratio (T_safety), which the regression
// dataset does not store. All physics is Matthew Ford's Mode Matrix method
// (Ford, M.T. (2018), Reinventing the Wheel: Stress Analysis, Stability, and
// Optimization of the Bicycle Wheel, PhD thesis, Northwestern University),
// via wheel-physics-core's validated calc().
//
// Run: node takeaways.js   (after npm install)
const { calc } = require('wheel-physics-core');
const { ALL_HUBS } = require('./hubs');

// Rims and base constants as in build_dataset.js (rim_stiffness_index =
// geometry vs the DT Swiss XM 481's 30 x 21 mm, x1.35 for carbon).
const RIMS = [["r1", 30, 21, 0], ["r2", 30, 20, 0], ["r3", 30, 18.2, 0], ["r4", 35, 21, 1], ["r5", 30, 27, 1]]
  .map(([id, w, d, carbon]) => ({ id, idx: +((w * d) / (30 * 21) * (carbon ? 1.35 : 1)).toFixed(3) }));
const EIL = 260, EIR = 211, GJ = 75, EA = 72e5, MODES = 24;

const rows = [];
for (const h of ALL_HUBS) for (const r of RIMS) for (const dia of [1.8, 2.0]) for (const n of [28, 32])
  for (const t of [90, 120]) for (const erd of [567, 605]) {
    const x = calc(erd, h, dia, dia, t, EIL * r.idx, EIR * r.idx, GJ * r.idx, EA * r.idx, n, MODES);
    rows.push({ hub: h.id, name: h.name, rim: r.id, dia, n, t, erd, lat: x.F_lat, rad: x.F_rad, safety: x.T_safety });
  }

const DIMS = ['hub', 'rim', 'dia', 'n', 't', 'erd'];
const key = (o, omit) => DIMS.filter((k) => k !== omit).map((k) => o[k]).join('|');
const median = (a) => { a = [...a].sort((x, y) => x - y); const m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
const pct = (v) => (v >= 0 ? '+' : '') + (v * 100).toFixed(1) + '%';
const spread = (g) => `${pct(median(g))} (${pct(Math.min(...g))} to ${pct(Math.max(...g))})`;
const twins = (dim, from, to, f) => {
  const base = new Map(rows.filter((r) => r[dim] === from).map((r) => [key(r, dim), r]));
  return rows.filter((r) => r[dim] === to).map((r) => f(r) / f(base.get(key(r, dim))) - 1);
};
// Same-brand 148 -> 157 pairs (the 14 used since 2026-11-21).
const PAIRS = [["h1", "h2"], ["h5", "h4"], ["h6", "h7"], ["h8", "h9"], ["h10", "h11"], ["h12", "h13"], ["h15", "h16"],
  ["h17", "h18"], ["h20", "h19"], ["h21", "h22"], ["h23", "h24"], ["h27", "h26"], ["h28", "h29"], ["h30", "h31"]];
const byKey = new Map(rows.map((r) => [key(r), r]));
const builds = new Map();
for (const r of rows) { const k = key(r, 'hub'); if (!builds.has(k)) builds.set(k, []); builds.get(k).push(r); }

for (const axis of ['lat', 'rad']) {
  const f = (r) => r[axis];
  console.log(`\n== ${axis === 'lat' ? 'Lateral (F_lat)' : 'Radial (F_rad)'} strength, median of twin builds (range) ==`);
  const pairMedians = PAIRS.map(([a, b]) => median(rows.filter((r) => r.hub === a).map((r) => f(byKey.get(key({ ...r, hub: b }))) / f(r) - 1)));
  console.log('Same brand 148 -> 157:', spread(pairMedians), pairMedians.every((v) => v > 0) ? '(all pairs gain)' : '(NOT all gain)');
  console.log('Best vs worst hub, same build:', median([...builds.values()].map((g) => Math.max(...g.map(f)) / Math.min(...g.map(f)))).toFixed(2) + 'x');
  console.log('Tension 90 -> 120 kgf:', spread(twins('t', 90, 120, f)));
  console.log('29" -> 27.5":', spread(twins('erd', 605, 567, f)));
  console.log('28 -> 32 spokes:', spread(twins('n', 28, 32, f)));
  console.log('1.8 -> 2.0 mm spokes:', spread(twins('dia', 1.8, 2.0, f)));
  const rel = {};
  for (const g of builds.values()) { const m = g.reduce((s, r) => s + f(r), 0) / g.length; for (const r of g) (rel[r.name] ||= []).push(f(r) / m - 1); }
  console.log('Hub vs build average:', Object.entries(rel).map(([h, v]) => [h, median(v)]).sort((a, b) => a[1] - b[1]).map(([h, v]) => `${h} ${pct(v)}`).join('; '));
  console.log('Dataset average:', (rows.reduce((s, r) => s + f(r), 0) / rows.length).toFixed(1), 'kgf');
}
console.log('\nHighest tension-to-buckling ratio:', Math.max(...rows.map((r) => r.safety)).toFixed(1) + '%');
console.log('2.0 vs 1.8 mm spokes, tension-to-buckling ratio:', spread(twins('dia', 1.8, 2.0, (r) => r.safety)));
