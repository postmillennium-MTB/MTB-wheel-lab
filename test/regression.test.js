// Keeps analysis/wheel-strength-regression/ in step with the app: same engine
// pin, same hubs, and README figures that match the data. The wheel model is
// Matthew Ford's Mode Matrix method via wheel-physics-core.
//
// If this fails after a hub, rim or engine change, follow "Running it" in
// analysis/wheel-strength-regression/README.md.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";

const require = createRequire(import.meta.url);
const dir = new URL("../analysis/wheel-strength-regression/", import.meta.url);
const read = (name) => readFileSync(new URL(name, dir), "utf8");

const { buildRows } = require("../analysis/wheel-strength-regression/build_dataset.js");
const { figures } = require("../analysis/wheel-strength-regression/figures.js");
const rows = buildRows();

// Numbers to 1e-9 (V8 may differ in the last digit between runs), text exactly.
function same(actual, expected, what) {
  if (typeof expected === "number") {
    assert.ok(Math.abs(Number(actual) - expected) <= 1e-9 * Math.max(1, Math.abs(expected)), `${what}: ${actual}, expected ${expected}`);
  } else {
    assert.equal(actual, expected, what);
  }
}

describe("wheel-strength regression", () => {
  test("pins the same engine commit as the app", () => {
    const pin = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8")).dependencies["wheel-physics-core"];
    assert.equal(pin("../analysis/wheel-strength-regression/package.json"), pin("../package.json"));
  });

  test("dataset.json matches the engine and hubs (node build_dataset.js > dataset.json)", () => {
    const stored = JSON.parse(read("dataset.json"));
    assert.equal(stored.length, rows.length, "row count");
    rows.forEach((row, i) => {
      for (const [k, v] of Object.entries(row)) same(stored[i][k], v, `row ${i} ${k}`);
    });
  });

  test("wheel_strength_dataset.csv matches the dataset (python3 regression.py)", () => {
    const [header, ...lines] = read("wheel_strength_dataset.csv").trim().split(/\r?\n/);
    const columns = header.split(",");
    assert.equal(lines.length, rows.length, "row count");
    lines.forEach((line, i) => {
      const cells = line.split(",");
      columns.forEach((c, j) => same(typeof rows[i][c] === "number" ? Number(cells[j]) : cells[j], rows[i][c], `row ${i} ${c}`));
    });
  });

  test("explorer.html carries the current data (node build_explorer.js)", () => {
    const html = read("explorer.html");
    const block = (name) => {
      const m = html.match(new RegExp(`// BEGIN GENERATED ${name}[^\\n]*\\n\\s*const ${name} = ([\\s\\S]*?);\\n\\s*// END GENERATED ${name}`));
      assert.ok(m, `${name} block not found`);
      return vm.runInNewContext(`(${m[1]})`);
    };
    const data = block("DATA");
    assert.equal(data.length, rows.length, "row count");
    // The chip labels are typed by hand: each must name every level in the data.
    for (const [id, show] of [["wheel_erd", (v) => `(${v})`], ["spoke_diameter", (v) => v.toFixed(1)], ["spoke_count", String], ["tension_kgf", String]]) {
      const label = html.match(new RegExp(`id: "${id}",[^\\n]*sub: "((?:[^"\\\\]|\\\\.)*)"`));
      assert.ok(label, `${id} chip not found`);
      for (const level of new Set(rows.map((r) => r[id]))) {
        assert.ok(label[1].includes(show(level)), `${id} chip says "${label[1]}" but the data has ${level}`);
      }
    }
    data.forEach((d, i) => {
      const { hub, rim, ...rest } = d;
      same(hub, rows[i].hub_name, `DATA ${i} hub`);
      same(rim, rows[i].rim_name, `DATA ${i} rim`);
      for (const [k, v] of Object.entries(rest)) same(v, rows[i][k], `DATA ${i} ${k}`);
    });
    for (const [factor, entries] of Object.entries(block("CARBON_ADJ"))) {
      const alt = buildRows(Number(factor));
      assert.equal(Object.keys(entries).length, alt.filter((r) => r.rim_material === "carbon").length, `CARBON_ADJ ${factor} rows`);
      for (const [i, [lateral, index]] of Object.entries(entries)) {
        same(lateral, alt[i].F_lat, `CARBON_ADJ ${factor} row ${i} F_lat`);
        same(index, alt[i].rim_stiffness_index, `CARBON_ADJ ${factor} row ${i} index`);
      }
    }
  });

  test("README figures match the data (node figures.js)", () => {
    const f = figures();
    // One line of plain text, so re-wrapping a paragraph does not matter.
    const readme = read("README.md").replace(/&minus;/g, "-").replace(/&rarr;/g, "->").replace(/&times;/g, "x").replace(/\s+/g, " ");
    const wrong = [];
    // Each captured number is compared at the precision the README writes it.
    const expect = (label, pattern, values) => {
      const m = readme.match(pattern);
      if (!m) return wrong.push(`${label}: sentence not found (update the pattern in this test)`);
      values.forEach((v, i) => {
        const written = m[i + 1].replace(/^\+/, "");
        const actual = v.toFixed((written.split(".")[1] || "").length);
        if (written !== actual) wrong.push(`${label}: README says ${written}, the data gives ${actual}`);
      });
    };
    const n = "([+-]?[\\d.]+)";
    const re = (s) => new RegExp(s.replace(/#/g, n));
    const b = f.beta;

    expect("R^2", re("R\\^2 = #, adj\\. R\\^2 = # \\(SEs"), [f.r2, f.adjR2]);
    for (const [name, v] of Object.entries(b)) {
      const partial = v.partialR2 < 0.00005 ? "<0\\.0001" : "#";
      expect(`beta row ${name}`, re(`\\| \`${name}\` \\| # \\| [<\\d.]+ \\| # \\| ${partial} \\|`),
        partial === "#" ? [v.std, v.vif, v.partialR2] : [v.std, v.vif]);
    }
    expect("tension prose", re("Build tension leads\\*\\* \\(std beta #, partial R² #\\)"), [b.tension_kgf.std, b.tension_kgf.partialR2]);
    expect("symmetry prose", re("is second\\*\\* \\(std beta #\\), ahead of flange width \\(#\\)"), [b.tension_ratio.std, b.flange_width.std]);
    expect("rim prose", re("is third\\*\\* \\(std beta #, partial R² #\\)"), [b.rim_stiffness_index.std, b.rim_stiffness_index.partialR2]);
    expect("spoke count prose", re("moderate effect\\*\\* \\(std beta #\\)"), [b.spoke_count.std]);
    expect("wheel size prose", re("against you as it grows\\*\\* \\(std beta #\\)"), [b.wheel_erd.std]);
    expect("gauge prose", re("\\(std beta #\\): at the same tension a stiffer spoke"), [b.spoke_diameter.std]);
    expect("VIF prose", re("carry a # and # VIF"), [b.flange_width.vif, b.standard_157.vif]);
    assert.ok(f.maxBucklingPct <= 50, `a build is at ${f.maxBucklingPct.toFixed(1)}% of buckling; the README says none passes 50%`);
    expect("averages", re("Lateral averages about # kgf and radial about # kgf"), [f.meanLat, f.meanRad]);

    expect("148 -> 157 row", re("\\(14 pairs\\) \\| #% \\(range # to #%\\) \\| #% \\(# to #%\\)"),
      [f.pairs.lat.median, f.pairs.lat.min, f.pairs.lat.max, f.pairs.rad.median, f.pairs.rad.min, f.pairs.rad.max]);
    assert.deepEqual([f.pairs.count, f.pairs.gainingLat, f.pairs.gainingRad], [14, 14, 14], "all 14 pairs gain on both axes");
    expect("best vs worst row", re("same build \\| #x \\| #x"), [f.spread.lat.median, f.spread.rad.median]);
    expect("tension row", re("Tension 90 -> 120 kgf \\| #% \\(# to #%\\) \\| #%"),
      [f.tension.lat.median, f.tension.lat.min, f.tension.lat.max, f.tension.rad.median]);
    expect("wheel size row", re("29\" -> 27\\.5\" \\| #% \\| #%"), [f.wheel.lat.median, f.wheel.rad.median]);
    expect("spoke count row", re("28 -> 32 spokes \\| #% \\| #%"), [f.spokes.lat.median, f.spokes.rad.median]);
    expect("gauge row", re("14g \\(2\\.0 mm\\) spokes \\| #% \\| #%"), [f.gauge.lat.median, f.gauge.rad.median]);

    const names = (list) => list.map((h) => h.name).sort();
    assert.deepEqual(names(f.hubsLat.slice(-2)), ["DMR Zone Centerlock 148x12", "e*thirteen Sidekick 148x12"], "weakest hubs named in the README");
    assert.deepEqual(names(f.hubsLat.slice(0, 3)), ["KOM Xeno 157x12", "Project 321 G3 157x12", "Spank Hex J-Type 157x12"], "strongest hubs named in the README");
    assert.deepEqual(names(f.hubsRad.slice(0, 2)), ["KOM Xeno 157x12", "Project 321 G3 157x12"], "best radial hubs named in the README");
    const vsMean = (list, name) => list.find((h) => h.name === name).vsMean;
    expect("weakest hubs", re("about #% below average"), [-f.hubsLat.at(-1).vsMean]);
    expect("strongest hubs", re("# to #% above average; all three"), [f.hubsLat[2].vsMean, f.hubsLat[0].vsMean]);
    expect("tension effect", re("adds # to #% lateral strength in every build"), [f.tension.lat.min, f.tension.lat.max]);
    assert.ok(f.tensionByMaterial.carbon.median > f.tensionByMaterial.alloy.median, "tension adds more on carbon rims");
    expect("wheel size effect", re("27\\.5\" is # to #% stronger than 29\" laterally and about #% stronger radially"),
      [f.wheel.lat.min, f.wheel.lat.max, f.wheel.rad.median]);
    expect("29er advice", re("27\\.5\" is about #% stronger laterally than 29\""), [f.wheel.lat.median]);
    expect("spoke count effect", re("add about #% lateral"), [f.spokes.lat.median]);
    expect("gauge and buckling", re("tension-to-buckling ratio by about #%"), [-f.gauge.buckling.median]);
    expect("radial leaders", re("\\(# to #% above average\\) because"), [f.hubsRad[1].vsMean, f.hubsRad[0].vsMean]);
    expect("KOM Xeno 148", re("best 148 radially \\(#%\\) but only middling laterally \\(#%\\)"),
      [vsMean(f.hubsRad, "KOM Xeno 148x12"), vsMean(f.hubsLat, "KOM Xeno 148x12")]);
    const rim = (factor, name) => f.rims[factor][name];
    expect("carbon edge", re("Carbon rims come out # to #% stronger laterally"),
      [rim("1.35", "We Are One Convert"), rim("1.35", "ENVE M730")]);
    expect("carbon at 1.0", re("shrinks to #% \\(We Are One Convert\\) and #% \\(ENVE M730\\)"),
      [rim("1", "We Are One Convert"), rim("1", "ENVE M730")]);
    assert.ok(rim("0.75", "We Are One Convert") < 0 && rim("0.75", "ENVE M730") < 0, "at 0.75 both carbon rims fall below the XM 481");
    expect("Flow S2", re("Stan's Flow S2 about #% below"), [-rim("1.35", "Stan's Flow S2")]);
    expect("collinearity", re("width correlation #, 157 vs balance #\\)"), [f.corr157.flangeWidth, f.corr157.ratio]);
    expect("157 coefficient", re("it is worth # kgf\\. .* coefficient drops to # kgf"), [f.coef157.alone, f.coef157.full]);

    assert.deepEqual(wrong, [], wrong.join("\n"));
  });
});
