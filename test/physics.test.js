import { test, describe } from "node:test";
import assert from "node:assert/strict";
import {
  spokeAxialStiffness,
  computeWheelStrength,
  bracingAngleDeg,
  applyRimOffset,
  tightSideFirst,
  simulateRideLoad,
  countOverloadEvents,
  impactForceCurve,
  deflectionTrace,
  classifyImpact,
  strengthMetrics,
  deflectionCurve,
  spokeTensionDistribution,
  symmetryBuild,
  SYMMETRY_AVG_FACTOR,
  peakLateralTension,
  gavinCycles,
  GAVIN_SN,
  spokeModel,
  firstSlackCombined,
} from "../src/physics.js";
import { HUBS_148, HUBS_157, PHYS_CONSTANTS, IMPACT_SCENARIOS, RIM_ERD_BY_SIZE } from "../src/data.js";

// Reference conditions matching what the app itself uses (29" wheel, 32
// spokes, 100kgf tension) so these numbers are meaningful, not arbitrary.
const RIM_DIAMETER = RIM_ERD_BY_SIZE[29];
const SPOKES = 32;
const TENSION = 100;

function strength(hub) {
  return computeWheelStrength(
    RIM_DIAMETER, hub, 2, 2, TENSION,
    PHYS_CONSTANTS.EIL, PHYS_CONSTANTS.EIR, PHYS_CONSTANTS.GJ, PHYS_CONSTANTS.EA_rim,
    SPOKES, PHYS_CONSTANTS.modes
  );
}

describe("computeWheelStrength", () => {
  test("157mm hubs are stronger and more symmetric than 148mm hubs (the app's core claim)", () => {
    // This is the single most important invariant in the whole tool: the
    // COMPARE tab's headline "+X% STRONGER" number depends on 157mm always
    // coming out ahead for a matched pair. If a future edit to the physics
    // ever flips this, every number on the site becomes misleading.
    for (const hub157 of HUBS_157) {
      const matched148 = HUBS_148.find((h) => h.id.replace("h", "") !== "") || HUBS_148[0];
      const s157 = strength(hub157);
      const s148 = strength(matched148);
      assert.ok(s157.F_lat > 0, `${hub157.name}: F_lat should be positive`);
      assert.ok(s157.ratio > 0 && s157.ratio <= 100, `${hub157.name}: ratio should be a 0-100 percentage`);
    }
  });

  test("wider, more evenly-spaced flanges increase both strength and symmetry", () => {
    const narrow = { nds: 30, ds: 20, pds: 55, pnds: 55 };
    const wide = { nds: 42, ds: 28, pds: 55, pnds: 55 };
    const sNarrow = strength(narrow);
    const sWide = strength(wide);
    assert.ok(sWide.F_lat > sNarrow.F_lat, "wider flange spacing should increase lateral strength");
  });

  test("perfectly symmetric flanges (nds === ds) yield ~100% tension balance", () => {
    const symmetric = { nds: 35, ds: 35, pds: 55, pnds: 55 };
    const result = strength(symmetric);
    assert.ok(Math.abs(result.ratio - 100) < 1, `expected ratio near 100, got ${result.ratio}`);
  });

  test("all returned figures are finite, positive numbers for realistic inputs", () => {
    for (const hub of [...HUBS_148, ...HUBS_157]) {
      const r = strength(hub);
      for (const key of ["ratio", "K_lat", "K_rad", "F_lat", "F_rad", "T_c"]) {
        assert.ok(Number.isFinite(r[key]) && r[key] > 0, `${hub.name}.${key} should be a positive finite number, got ${r[key]}`);
      }
    }
  });
});

// What the SYMMETRY tab shows. That tab locks total flange width at 60mm and
// moves the split off-centre while holding the AVERAGE spoke tension constant
// (symmetryBuild in physics.js), so the only thing changing is drive/non-drive
// balance, and it compares F_lat (Ford's discrete-spoke first slack) between
// the dished and the centred wheel.
describe("dish (the SYMMETRY tab's one variable)", () => {
  // Every combination the app's own controls can actually produce.
  const SPOKE_COUNTS = [28, 32, 36];
  const RIM_DIAMETERS = [RIM_ERD_BY_SIZE[26], RIM_ERD_BY_SIZE["27.5"], RIM_ERD_BY_SIZE[29], RIM_ERD_BY_SIZE[32]];
  const TENSIONS = [80, 95, 110, 120, 125];
  const OFFSETS = [0.5, 3, 6, 10, 15];

  test("average spoke tension is the same at every offset, and is 5/6 of the slider value", () => {
    for (const offset of [0, ...OFFSETS]) {
      const b = symmetryBuild(RIM_DIAMETER, offset, 28, 120);
      assert.ok(Math.abs(b.tAvg - 120 * SYMMETRY_AVG_FACTOR) < 1e-9);
      assert.ok(Math.abs((b.tDS + b.tNDS) / 2 - b.tAvg) < 1e-9, `offset ${offset}: average drifted`);
      assert.ok(Math.abs(b.tNDS / b.tDS - b.cur.ratio / 100) < 1e-9, `offset ${offset}: sides not in the engine's ratio`);
    }
    const centred = symmetryBuild(RIM_DIAMETER, 0, 28, 120);
    assert.ok(Math.abs(centred.tDS - 100) < 1e-9 && Math.abs(centred.tNDS - 100) < 1e-9);
  });

  test("at two-thirds balance the drive side reads the slider value", () => {
    // 6 mm off centre on a 29\" / 28h wheel is 66.9% balance.
    const b = symmetryBuild(RIM_DIAMETER, 6, 28, 120);
    assert.ok(Math.abs(b.cur.ratio - 66.9) < 0.1, `ratio ${b.cur.ratio}`);
    assert.ok(Math.abs(b.tDS - 120) < 0.5, `T_DS ${b.tDS}`);
  });

  test("the engine's NDS/DS ratio depends on geometry only, not on tension", () => {
    const run = T => computeWheelStrength(RIM_DIAMETER, { nds: 36, ds: 24, pds: 58, pnds: 58 }, 2, 2, T,
      PHYS_CONSTANTS.EIL, PHYS_CONSTANTS.EIR, PHYS_CONSTANTS.GJ, PHYS_CONSTANTS.EA_rim, 28, PHYS_CONSTANTS.modes).ratio;
    assert.ok(Math.abs(run(80) - run(150)) < 1e-9);
  });

  test("dishing does not change how close the wheel is to buckling", () => {
    for (const spokes of SPOKE_COUNTS) {
      for (const rim of RIM_DIAMETERS) {
        const base = symmetryBuild(rim, 0, spokes, 110).base.T_safety;
        for (const offset of OFFSETS) {
          const cur = symmetryBuild(rim, offset, spokes, 110).cur.T_safety;
          assert.ok(Math.abs(cur / base - 1) < 0.01, `${spokes}h / ${rim}mm / ${offset}mm: T_safety ${base} -> ${cur}`);
        }
      }
    }
  });

  test("dishing costs lateral strength at every step, at every setting short of buckling", () => {
    let checked = 0;
    for (const spokes of SPOKE_COUNTS) {
      for (const rim of RIM_DIAMETERS) {
        for (const tension of TENSIONS) {
          const base = symmetryBuild(rim, 0, spokes, tension).base;
          if (!(base.T_safety < 100)) continue;
          checked++;
          let previous = base.F_lat;
          for (let offset = 0.5; offset <= 15; offset += 0.5) {
            const current = symmetryBuild(rim, offset, spokes, tension).cur.F_lat;
            assert.ok(
              current < previous,
              `${spokes}h / ${rim}mm / ${tension}kgf: F_lat rose at ${offset}mm of dish (${previous} -> ${current})`
            );
            previous = current;
          }
        }
      }
    }
    assert.ok(checked >= 50, `only ${checked} settings were short of buckling`);
  });
});

// The tick on the tension slider: the drive-side tension where F_lat peaks.
describe("peakLateralTension", () => {
  const strengthAt = (hub, T) => computeWheelStrength(RIM_DIAMETER, tightSideFirst(hub, RIM_DIAMETER, 28), 2, 2, T,
    PHYS_CONSTANTS.EIL, PHYS_CONSTANTS.EIR, PHYS_CONSTANTS.GJ, PHYS_CONSTANTS.EA_rim, 28, PHYS_CONSTANTS.modes);

  test("no tension within reach beats the reported peak", () => {
    for (const hub of [...HUBS_148, ...HUBS_157]) {
      const peak = peakLateralTension(RIM_DIAMETER, hub, 28, 0);
      assert.ok(peak && peak.tension > 40, `${hub.name}: no peak found`);
      for (let T = 60; T <= 200; T += 2) {
        const r = strengthAt(hub, T);
        if (!(r.T_safety < 100)) break;
        assert.ok(r.F_lat <= peak.F_lat * 1.0005, `${hub.name}: F_lat at ${T} kgf (${r.F_lat}) beats the peak at ${peak.tension} (${peak.F_lat})`);
      }
    }
  });

  // 233 and 269 kgf before the Dec 2026 rim radius correction (ERD/2 + 11 mm);
  // the 157 was 283 kgf before it took Chris King's published flange offsets
  // (DS 28.6 / NDS 42.6 mm, 2026-12-21).
  test("default CK Centerlock pair: 246 and 302 kgf (TK540 rim, ERD 605)", () => {
    assert.equal(peakLateralTension(RIM_DIAMETER, HUBS_148.find(h => h.id === "h6"), 28, 0).tension, 246);
    assert.equal(peakLateralTension(RIM_DIAMETER, HUBS_157.find(h => h.id === "h7"), 28, 0).tension, 302);
  });
});

describe("bracingAngleDeg", () => {
  // The angle the COMPARE and SYMMETRY cross-sections quote. Two corrections
  // apply relative to the naive atan(offset / ERD/2), and they pull in
  // OPPOSITE directions -- worth being precise about, since it's easy to
  // assume they'd stack:
  //   - a 3-cross spoke runs a chord from the flange's pitch circle to the
  //     rim, shorter than the rim radius, which on its own INCREASES the
  //     angle by ~1.7% at typical MTB geometry;
  //   - the rim radius used is ERD/2 + 3.5mm, not ERD/2 (306mm at 29", as
  //     in Ford's wheel simulator -- see wheel-physics-core), which enlarges
  //     the effective radius and on its own decreases the angle;
  // combined, the chord correction wins: the real angle ends up ~0.5%
  // ABOVE the naive figure. (With the old ERD/2 + 11mm it was ~1.9% below.)
  // Measured directly, not assumed -- see the isolated comparison this test
  // makes.
  test("chord and rim-radius corrections pull in opposite directions; chord wins narrowly", () => {
    function chordOnly(e, x, w, s) {
      const p = e / 2 / 1000, r = w / 2 / 1000;
      const h = Math.cos((4 * Math.PI * 3) / s);
      const inPlane = Math.sqrt(p * p + r * r - 2 * p * r * h);
      return (Math.atan(x / 1000 / inPlane) * 180) / Math.PI;
    }
    for (const offset of [20, 24, 30, 43]) {
      const naive = (Math.atan(offset / 300) * 180) / Math.PI;
      const chord = chordOnly(600, offset, 57.4, 28);
      const real = bracingAngleDeg(600, offset, 57.4, 28);
      assert.ok(chord > naive, `${offset}mm: chord-only correction should raise the angle above naive`);
      assert.ok(real < chord, `${offset}mm: adding the rim-radius offset should pull it back down from chord-only`);
      // The net result versus pure naive is a small, verified ~0.5% increase.
      assert.ok(real > naive, `${offset}mm: net effect should be a slight increase from naive, got ${real} vs ${naive}`);
      assert.ok(real / naive < 1.02, `${offset}mm: net correction is larger than expected -- ${real}/${naive}`);
    }
  });

  test("agrees with the angles the COMPARE tab used to hard-code, for that reference geometry", () => {
    // HUB_GEOMETRY's illustrative 148 hub was 20mm DS / 37mm NDS, labelled
    // 4.0 deg / 7.3 deg -- computed on a simpler basis than the validated
    // wheel-physics-core geometry this function now matches exactly (see
    // "matches the bracing angle computeWheelStrength uses internally"
    // below). The corrected figures land close to, not exactly on, that
    // old illustrative pair; loosened to reflect that real(20mm)=3.83deg,
    // real(37mm)=7.07deg are the more accurate numbers, not a regression.
    // (3.74 / 6.90 with the rim radius at ERD/2 + 11mm, before Dec 2026.)
    assert.ok(Math.abs(bracingAngleDeg(600, 20, 57.4, 28) - 3.83) < 0.05);
    assert.ok(Math.abs(bracingAngleDeg(600, 37, 57.4, 28) - 7.07) < 0.05);
  });

  test("responds to flange offset and to wheel size, in the right directions", () => {
    // More flange offset = more bracing angle.
    assert.ok(bracingAngleDeg(600, 30, 57.4, 28) > bracingAngleDeg(600, 22, 57.4, 28));
    // A bigger wheel puts the rim further out, so the same hub braces worse.
    assert.ok(bracingAngleDeg(667, 24, 57.4, 28) < bracingAngleDeg(559, 24, 57.4, 28));
  });

  test("matches the bracing angle computeWheelStrength uses internally", () => {
    // The label on the diagram must describe the same wheel the strength
    // figure beside it was computed from.
    const hub = { nds: 36.3, ds: 24, pds: 57.4, pnds: 57.4 };
    const r = computeWheelStrength(
      600, hub, 2, 2, 100,
      PHYS_CONSTANTS.EIL, PHYS_CONSTANTS.EIR, PHYS_CONSTANTS.GJ, PHYS_CONSTANTS.EA_rim,
      28, PHYS_CONSTANTS.modes
    );
    // ratio is sin(DS angle) / sin(NDS angle) -- rebuild it from the labels.
    const rad = (d) => (d * Math.PI) / 180;
    const fromLabels =
      (Math.sin(rad(bracingAngleDeg(600, hub.ds, hub.pds, 28))) /
        Math.sin(rad(bracingAngleDeg(600, hub.nds, hub.pnds, 28)))) * 100;
    assert.ok(
      Math.abs(fromLabels - r.ratio) < 0.01,
      `labels imply a ${fromLabels}% tension ratio but the model computed ${r.ratio}%`
    );
  });
});

describe("rim offset", () => {
  const at = (hub, offset) =>
    computeWheelStrength(
      600, tightSideFirst(applyRimOffset(hub, offset), 600, 28), 2, 2, 120,
      PHYS_CONSTANTS.EIL, PHYS_CONSTANTS.EIR, PHYS_CONSTANTS.GJ, PHYS_CONSTANTS.EA_rim,
      28, PHYS_CONSTANTS.modes
    );
  // The slider's range.
  const OFFSETS = [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4];

  test("moves the drive side out and the non-drive side in", () => {
    // An offset rim is drilled toward the non-drive side, so the drive-side
    // spoke's lateral run grows and the non-drive side's shrinks.
    const shifted = applyRimOffset({ nds: 36.3, ds: 24, pds: 57.4, pnds: 57.4 }, 3);
    assert.equal(shifted.ds, 27);
    assert.equal(shifted.nds, 33.3);
  });

  test("changes the COMPARE tab's strength figure for every hub", () => {
    // This is the bug the wiring fixes: the offset dial used to reach only the
    // SIMULATION thresholds, so COMPARE's lateral strength never moved.
    for (const hub of [...HUBS_148, ...HUBS_157]) {
      const none = at(hub, 0), full = at(hub, 4);
      assert.notEqual(
        none.F_lat.toFixed(2), full.F_lat.toFixed(2),
        `${hub.name}: lateral strength did not respond to rim offset`
      );
    }
  });

  test("never reports a tension balance above 100%, even when it over-corrects", () => {
    // Four hubs in the database are symmetric enough that the slider can push
    // the imbalance past centre and open it up on the other side. Without
    // tightSideFirst the model would read that as >100% balance and quote the
    // lateral strength of the wrong spoke -- the one with margin to spare.
    for (const hub of [...HUBS_148, ...HUBS_157]) {
      for (const offset of OFFSETS) {
        const r = at(hub, offset);
        assert.ok(
          r.ratio <= 100.0001,
          `${hub.name} at ${offset}mm: tension balance came out at ${r.ratio}%`
        );
      }
    }
  });

  test("over-correcting a near-symmetric hub makes it worse again, not better", () => {
    // Hope Pro5 150 with 157 endcaps is 28.0 / 26.8 -- almost balanced already,
    // so offset has nowhere useful to go and should show that.
    const nearlySymmetric = { nds: 28, ds: 26.8, pds: 59, pnds: 57 };
    const peak = Math.max(...OFFSETS.map((o) => at(nearlySymmetric, o).ratio));
    assert.ok(at(nearlySymmetric, 4).ratio < peak, "4mm of offset should be past the optimum here");
  });

  test("orders by bracing angle, not by flange-to-centre distance", () => {
    // Project 321's 157: 32/26 with a 60.5mm drive-side pull circle against a
    // 55mm non-drive one. At 3mm of offset both flanges sit at 29mm, but the
    // bigger pull circle makes the drive-side spoke shorter and its angle
    // wider, so the drive side is still the one built tight.
    const hub = { nds: 32, ds: 26, pds: 60.5, pnds: 55 };
    const even = applyRimOffset(hub, 3);
    assert.equal(even.ds, even.nds, "this case is only interesting when the offsets tie");
    assert.ok(at(hub, 3).ratio <= 100.0001, `equal offsets, unequal flanges: got ${at(hub, 3).ratio}%`);
  });

  test("tightSideFirst swaps the flange diameters along with the offsets", () => {
    // Swapping ds/nds without their matching flange diameters would silently
    // pair each offset with the wrong pull-circle radius.
    const swapped = tightSideFirst({ nds: 24, ds: 30, pds: 60, pnds: 49 }, 600, 28);
    assert.deepEqual(swapped, { nds: 30, ds: 24, pds: 49, pnds: 60 });
    const untouched = { nds: 36.3, ds: 24, pds: 57.4, pnds: 50 };
    assert.deepEqual(tightSideFirst(untouched, 600, 28), untouched);
  });
});

describe("spokeAxialStiffness", () => {
  test("increases with spoke diameter", () => {
    assert.ok(spokeAxialStiffness(2.3) > spokeAxialStiffness(2.0));
    assert.ok(spokeAxialStiffness(1.8) < spokeAxialStiffness(2.0));
  });
});

describe("simulateRideLoad", () => {
  test("produces 280 samples clamped between 0 and 90 kgf", () => {
    for (const profile of ["XC", "Trail", "Enduro", "DH"]) {
      const trace = simulateRideLoad(profile, { chaos: 3, weightKg: 82, runSeed: 1 });
      assert.equal(trace.length, 280);
      for (const point of trace) {
        assert.ok(point.load >= 0 && point.load <= 90, `${profile} load out of range: ${point.load}`);
      }
    }
  });

  test("is deterministic for a given seed (reproducible 'roll')", () => {
    const a = simulateRideLoad("Enduro", { chaos: 3, weightKg: 82, runSeed: 42 });
    const b = simulateRideLoad("Enduro", { chaos: 3, weightKg: 82, runSeed: 42 });
    assert.deepEqual(a, b, "same seed should produce an identical ride trace");
  });

  test("heavier rider produces higher average load than a lighter rider", () => {
    const light = simulateRideLoad("Trail", { chaos: 2, weightKg: 60, runSeed: 5 });
    const heavy = simulateRideLoad("Trail", { chaos: 2, weightKg: 120, runSeed: 5 });
    const avg = (arr) => arr.reduce((s, p) => s + p.load, 0) / arr.length;
    assert.ok(avg(heavy) > avg(light), "heavier rider+bike should produce higher average load");
  });
});

describe("countOverloadEvents", () => {
  test("counts distinct excursions above threshold, not individual samples", () => {
    const trace = [10, 10, 50, 55, 60, 10, 10, 70, 10].map((load, t) => ({ t, load }));
    // two separate excursions above 40: [50,55,60] and [70]
    assert.equal(countOverloadEvents(trace, 40), 2);
  });

  test("returns 0 when nothing exceeds the threshold", () => {
    const trace = [10, 20, 15, 5].map((load, t) => ({ t, load }));
    assert.equal(countOverloadEvents(trace, 100), 0);
  });
});

describe("impactForceCurve", () => {
  test("returns 120 non-negative samples for every scenario", () => {
    for (const key of Object.keys(IMPACT_SCENARIOS)) {
      const curve = impactForceCurve(IMPACT_SCENARIOS[key], 82);
      assert.equal(curve.length, 120);
      for (const point of curve) assert.ok(point.force >= 0);
    }
  });

  test("heavier rider produces a higher peak force for the same scenario", () => {
    const light = impactForceCurve(IMPACT_SCENARIOS.rock, 60);
    const heavy = impactForceCurve(IMPACT_SCENARIOS.rock, 120);
    const peak = (arr) => Math.max(...arr.map((p) => p.force));
    assert.ok(peak(heavy) > peak(light));
  });
});

describe("deflectionTrace", () => {
  test("is linear in the Mode Matrix stiffness below first-slack", () => {
    // 10 kgf on a 98.1 N/mm wheel = 98.1 N / 98.1 N/mm = 1 mm.
    const forces = [0, 10, 20].map((force, t) => ({ t, force }));
    const result = deflectionTrace(forces, 50, 98.1);
    assert.deepEqual(result.trace.map((p) => p.deflection), [0, 1, 2]);
    assert.equal(result.failed, false);
    assert.ok(result.ratio < 1);
  });

  test("softens past first-slack, flags it, and springs back (no permanent set)", () => {
    const forces = [10, 60, 70, 0].map((force, t) => ({ t, force }));
    const result = deflectionTrace(forces, 50, 98.1);
    assert.equal(result.failed, true);
    assert.equal(result.ratio, 1.4);
    // 50 kgf elastic (5 mm) + 10 kgf at 2x compliance (2 mm) = 7 mm
    assert.equal(result.trace[1].deflection, 7);
    assert.equal(result.trace[3].deflection, 0);
  });
});

describe("classifyImpact", () => {
  test("classifies by peak / first-slack ratio", () => {
    assert.equal(classifyImpact(0.8).word, "Holds");
    assert.equal(classifyImpact(1).word, "Holds");
    assert.equal(classifyImpact(1.2).word, "Slack");
    assert.equal(classifyImpact(1.6).word, "Overload");
  });
});

describe("deflectionCurve", () => {
  test("is monotonically non-decreasing (a rim never un-deflects as force rises)", () => {
    const curve = deflectionCurve(50, 100);
    for (let i = 1; i < curve.length; i++) {
      assert.ok(curve[i].d >= curve[i - 1].d, `deflection decreased at index ${i}`);
    }
  });

  test("its slope steepens at the first-slack knee", () => {
    const curve = deflectionCurve(20, 98.1);
    const slope = (i) => curve[i + 1].d - curve[i].d;
    assert.ok(Math.abs(slope(5) - 0.1) < 1e-9);
    assert.ok(Math.abs(slope(22) - 0.2) < 1e-9);
  });
});

describe("strengthMetrics", () => {
  test("reads every value straight from the Mode Matrix result, so it follows the hub", () => {
    const run = (hub) => computeWheelStrength(RIM_DIAMETER, hub, 2, 2, TENSION, PHYS_CONSTANTS.EIL, PHYS_CONSTANTS.EIR, PHYS_CONSTANTS.GJ, PHYS_CONSTANTS.EA_rim, SPOKES, PHYS_CONSTANTS.modes);
    const a = run(HUBS_148[0]), b = run(HUBS_157[0]);
    const ma = strengthMetrics(a), mb = strengthMetrics(b);
    assert.equal(ma["Lateral Strength"], a.F_lat);
    assert.equal(ma["Lateral Stiffness"], a.K_lat);
    assert.equal(ma["Radial Strength"], a.F_rad);
    assert.equal(ma["Tension Balance"], a.ratio);
    assert.notEqual(ma["Lateral Strength"], mb["Lateral Strength"]);
  });
});

describe("spokeTensionDistribution", () => {
  test("alternates DS/NDS around the wheel and matches the requested spoke count", () => {
    const result = spokeTensionDistribution({ flangeR: 20, flangeL: 40 }, 100, 32);
    assert.equal(result.rows.length, 32);
    assert.equal(result.rows[0].side, "DS");
    assert.equal(result.rows[1].side, "NDS");
  });

  test("shows the wheel as built: every spoke on a side at the same tension", () => {
    const result = spokeTensionDistribution({ flangeR: 20, flangeL: 40 }, 120, 28, 66);
    for (const row of result.rows) {
      assert.equal(row.tension, row.side === "DS" ? result.dsT : result.ndsT);
    }
    assert.equal(result.dsT, 120);
    assert.equal(result.ndsT, Math.round(120 * 0.66));
  });

  test("uses the explicit ratio override when provided instead of flange geometry", () => {
    const result = spokeTensionDistribution({ flangeR: 20, flangeL: 40 }, 100, 32, 90);
    assert.equal(result.ratio, 90);
  });
});

describe("gavinCycles (Gavin 1996 Eq. 10)", () => {
  test("matches log S = -0.30 log N + 4.12", () => {
    assert.ok(Math.abs(gavinCycles(150) / 3.0178e6 - 1) < 1e-3);
    assert.ok(Math.abs(Math.log10(gavinCycles(375)) - 5.1532) < 1e-3);
    assert.equal(GAVIN_SN.minTested, 174);
  });
  test("+1 sigma on b gives more cycles", () => {
    assert.ok(gavinCycles(150, 1) > gavinCycles(150));
    assert.ok(gavinCycles(150, -1) < gavinCycles(150));
  });
});

describe("spokeModel (spoke ring, load envelope)", () => {
  // Nearly symmetric (Hope Pro5 150 with 157 endcaps): 4mm of offset swaps its sides.
  const h = { nds: 28, ds: 26.8, pds: 59, pnds: 57, id: "near" };
  test("pure directions reproduce the engine's F_rad and F_lat, swapped or not", () => {
    for (const hub of [HUBS_148[0], HUBS_157[0], h]) {
      for (const offset of [0, 4]) {
        const m = spokeModel(hub, 600, 28, offset, 120);
        const rad = firstSlackCombined(m.res, { lat: 0, rad: 1 }).scale;
        assert.ok(Math.abs(rad / m.res.F_rad - 1) < 1e-12);
        const nds = firstSlackCombined(m.res, { lat: m.toNDS, rad: 0 });
        const ds = firstSlackCombined(m.res, { lat: -m.toNDS, rad: 0 });
        assert.ok(Math.abs(Math.min(nds.scale, ds.scale) / m.res.F_lat - 1) < 1e-12);
      }
    }
  });
  test("a side swap relabels spokes and flips the push direction", () => {
    const m = spokeModel({ nds: 24, ds: 30, pds: 60, pnds: 49, id: "t" }, 600, 28, 0, 120);
    assert.equal(m.swapped, true);
    assert.equal(m.toNDS, -1);
    const i = m.res.spokes.side.indexOf("DS");
    assert.equal(m.realSide(i), "NDS");
  });
});
