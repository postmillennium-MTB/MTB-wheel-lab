// Computes every figure quoted in this folder's README, from the current hubs
// (src/data.js) and the pinned engine:
//
//   node figures.js
//
// The wheel model is Matthew Ford's Mode Matrix method (bike-wheel-calc, MIT)
// via wheel-physics-core. test/regression.test.js compares the README with
// these values. regression.py is still the source of the clustered p-values.
const { buildRows } = require('./build_dataset');
const { ALL_HUBS } = require('./hubs');

// The nine predictors of the reported fit, as in regression.py.
const BETAS = ['tension_ratio', 'flange_width', 'pcd_mean', 'standard_157',
  'rim_stiffness_index', 'spoke_diameter', 'spoke_count', 'tension_kgf', 'wheel_erd'];

const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
const median = (a) => {
  const s = [...a].sort((x, y) => x - y), n = s.length;
  return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
};
const stats = (a) => ({ median: median(a), min: Math.min(...a), max: Math.max(...a) });
const pct = (hi, lo) => (hi / lo - 1) * 100;

// ── Linear algebra for ordinary least squares ───────────────────────────
function solve(A, b) {
  const n = b.length, M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = c + 1; r < n; r++) {
      const f = M[r][c] / M[c][c];
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  const x = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = M[r][n];
    for (let k = r + 1; k < n; k++) s -= M[r][k] * x[k];
    x[r] = s / M[r][r];
  }
  return x;
}
// Fits y on the named columns. Columns are z-scored first, so the
// coefficients are standardized betas when y is z-scored too.
function fit(rows, names, yName) {
  const column = (name) => {
    const v = rows.map((r) => r[name]), m = mean(v);
    const sd = Math.sqrt(v.reduce((s, x) => s + (x - m) ** 2, 0) / (v.length - 1));
    return { z: v.map((x) => (x - m) / sd), sd };
  };
  const X = names.map(column), y = column(yName);
  const XtX = X.map((a) => X.map((b) => a.z.reduce((s, v, i) => s + v * b.z[i], 0)));
  const Xty = X.map((a) => a.z.reduce((s, v, i) => s + v * y.z[i], 0));
  const beta = names.length ? solve(XtX, Xty) : [];
  let ssRes = 0, ssTot = 0;
  for (let i = 0; i < rows.length; i++) {
    let fitted = 0;
    for (let k = 0; k < X.length; k++) fitted += beta[k] * X[k].z[i];
    ssRes += (y.z[i] - fitted) ** 2;
    ssTot += y.z[i] ** 2;
  }
  return {
    r2: 1 - ssRes / ssTot,
    std: Object.fromEntries(names.map((n, k) => [n, beta[k]])),
    raw: Object.fromEntries(names.map((n, k) => [n, (beta[k] * y.sd) / X[k].sd])),
  };
}
function corr(rows, a, b) {
  return fit(rows, [a], b).std[a];
}

// ── The figures ─────────────────────────────────────────────────────────
function figures() {
  // The dataset rows, plus radial strength and buckling use for each build.
  const extended = (carbonFactor) => buildRows(carbonFactor, (out) => ({ F_rad: out.F_rad, buckling_pct: out.T_safety }));
  const rows = extended();

  const full = fit(rows, BETAS, 'F_lat');
  const n = rows.length;
  const beta = Object.fromEntries(BETAS.map((b) => {
    const others = BETAS.filter((x) => x !== b);
    return [b, {
      std: full.std[b],
      partialR2: full.r2 - fit(rows, others, 'F_lat').r2,
      vif: 1 / (1 - fit(rows, others, b).r2),
    }];
  }));

  // Twin builds: rows that differ in one input only.
  const key = (r) => [r.hub_id, r.rim_id, r.spoke_diameter, r.spoke_count, r.tension_kgf, r.wheel_erd].join('|');
  const byKey = new Map(rows.map((r) => [key(r), r]));
  const twins = (field, from, to, filter = () => true) => {
    const pairs = rows.filter((r) => r[field] === from && filter(r))
      .map((r) => [r, byKey.get(key({ ...r, [field]: to }))]);
    return {
      lat: stats(pairs.map(([a, b]) => pct(b.F_lat, a.F_lat))),
      rad: stats(pairs.map(([a, b]) => pct(b.F_rad, a.F_rad))),
      buckling: stats(pairs.map(([a, b]) => pct(b.buckling_pct, a.buckling_pct))),
    };
  };
  const tension = twins('tension_kgf', 90, 120);
  const wheel = twins('wheel_erd', 605, 567);
  const spokes = twins('spoke_count', 28, 32);
  const gauge = twins('spoke_diameter', 1.8, 2.0);
  const tensionByMaterial = {
    alloy: twins('tension_kgf', 90, 120, (r) => r.rim_material === 'alloy').lat,
    carbon: twins('tension_kgf', 90, 120, (r) => r.rim_material === 'carbon').lat,
  };

  // Same-brand 148 -> 157: per pair, the median gain over its matched builds.
  const brand = (name) => name.replace(/ 1(48|57)x12$/, '').replace(/ Pro$/, '')
    .replace('Hydra Mountain', 'Hydra').replace('Onyx MFU', 'Onyx').trim();
  const pairs = ALL_HUBS.filter((h) => h.standard === 148).flatMap((a) => {
    const b = ALL_HUBS.find((h) => h.standard === 157 && brand(h.name) === brand(a.name));
    if (!b) return [];
    const gain = (field) => median(rows.filter((r) => r.hub_id === a.id)
      .map((r) => pct(byKey.get(key({ ...r, hub_id: b.id }))[field], r[field])));
    return [{ brand: brand(a.name), lat: gain('F_lat'), rad: gain('F_rad') }];
  });

  // Best over worst hub within each of the 80 build combinations.
  const builds = new Map();
  for (const r of rows) {
    const k = key({ ...r, hub_id: '' });
    if (!builds.has(k)) builds.set(k, []);
    builds.get(k).push(r);
  }
  const spread = (field) => stats([...builds.values()].map((g) => {
    const v = g.map((r) => r[field]);
    return Math.max(...v) / Math.min(...v);
  }));

  // Each hub's mean over its 80 builds, as a percentage above the dataset mean.
  const hubRank = (field) => {
    const overall = mean(rows.map((r) => r[field]));
    return ALL_HUBS.map((h) => ({
      name: h.name, standard: h.standard, ds: h.ds,
      vsMean: pct(mean(rows.filter((r) => r.hub_id === h.id).map((r) => r[field])), overall),
      ratio: mean(rows.filter((r) => r.hub_id === h.id).map((r) => r.tension_ratio)),
    })).sort((a, b) => b.vsMean - a.vsMean);
  };

  // Each rim against the DT Swiss XM 481 (r1), at each carbon factor.
  const rimVsReference = (factor) => {
    const set = factor === undefined ? rows : buildRows(factor);
    const m = new Map(set.map((r) => [key(r), r]));
    return Object.fromEntries(['r2', 'r3', 'r4', 'r5'].map((rim) => {
      const own = set.filter((r) => r.rim_id === rim);
      return [own[0].rim_name, median(own.map((r) => pct(r.F_lat, m.get(key({ ...r, rim_id: 'r1' })).F_lat)))];
    }));
  };

  return {
    n,
    r2: full.r2,
    adjR2: 1 - ((1 - full.r2) * (n - 1)) / (n - BETAS.length - 1),
    beta,
    meanLat: mean(rows.map((r) => r.F_lat)),
    meanRad: mean(rows.map((r) => r.F_rad)),
    maxBucklingPct: Math.max(...rows.map((r) => r.buckling_pct)),
    tension, tensionByMaterial, wheel, spokes, gauge,
    pairs: { count: pairs.length, lat: stats(pairs.map((p) => p.lat)), rad: stats(pairs.map((p) => p.rad)),
      gainingLat: pairs.filter((p) => p.lat > 0).length, gainingRad: pairs.filter((p) => p.rad > 0).length },
    spread: { lat: spread('F_lat'), rad: spread('F_rad') },
    hubsLat: hubRank('F_lat'),
    hubsRad: hubRank('F_rad'),
    rims: { '1.35': rimVsReference(), '1': rimVsReference(1.0), '0.75': rimVsReference(0.75) },
    corr157: { flangeWidth: corr(rows, 'standard_157', 'flange_width'), ratio: corr(rows, 'standard_157', 'tension_ratio') },
    coef157: { alone: fit(rows, ['standard_157'], 'F_lat').raw.standard_157, full: full.raw.standard_157 },
  };
}

module.exports = { figures, BETAS };

if (require.main === module) console.log(JSON.stringify(figures(), null, 1));
