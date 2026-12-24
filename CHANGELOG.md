# Changelog

Wheel-strength figures come from Matthew Ford's Mode Matrix method (Ford 2018,
PhD thesis, Northwestern) via wheel-physics-core. Newest first.

## 2026-12-23

- CK Centerlock 157x12 back to 28.8 / 40.3 mm DS / NDS (28.6 / 42.6 since
  2026-12-21). Chris King's Gen 4 manual, four shops and a hub chart give these
  figures; only its product pages and one shop's 6-bolt listing give the
  others. The default build's 157 goes from 50.5 to 52.5 kgf lateral strength and from
  172.2 to 161.8 N/mm lateral stiffness, so its lead over the 148 is 19.6% in
  strength (was 15.0%) and 24.3% in stiffness (was 32.3%).
- DT Swiss 350 6-Bolt 148x12 is now the version made from 2021 on, like the
  157: 23.4 / 36.6 mm, flanges 50.5 / 60 DS / NDS (was 23.3 / 36.6, 52 / 58).
  Lateral strength and stiffness change by less than half a percent.
- HUB SPECS: all 30 hubs link to a source. The DMR Zone 148 links to a dealer,
  and the Hadley hubs are labelled as Hadley's retail site.
- Regression re-run: R² stays 0.982; the same-brand 148 → 157 median stays
  +18% lateral (range now +16 to +27%) and reads +7% radial (was +6%).
- All 30 hubs were read again at their sources, 23 with a second source. See
  wheel-physics-core's `validation/hub-double-check-2026-12-22/`.

## 2026-12-22

- Three hubs corrected to their makers' sheets. I9 Hydra Centerlock 157x12:
  drive-side offset 29 mm (was 28). Erase MTB IS V2 148x12 and 157x12: flange
  diameters 50 mm drive side / 56 mm non-drive side (they were the wrong way
  round). At 29", 32H, 2.0 mm, 120 kgf the I9 goes from 49.1 to 51.4 kgf
  lateral strength (+4.6%) and 171.2 to 174.1 N/mm lateral stiffness (+1.7%);
  the Erase hubs change by less than 1%. The other 13 hubs checked the same
  day matched their sheets exactly. See wheel-physics-core's
  `validation/hub-source-check-2026-12-22/`.
- HUB SPECS: every hub names its source, and 29 of the 30 link to it (the DMR
  Zone 148 has no link on record). README: sources for the 16 hubs that had
  none recorded.
- Regression re-run with the three corrections: R² stays 0.982, and the
  same-brand 148 → 157 median lateral gain reads +18% (was +17%).
- README: the note on the Chris King 157x12 dimensions (moved on 2026-12-21
  from 28.8 / 40.3 to 28.6 / 42.6 mm DS / NDS) lives here now.
- Matt Ford credit replaced with Jon's new wording (his role, the 2018 thesis,
  what the strength figures mean, a readme link) in the page footer and the
  regression explorer footer.
- The built page carries Matthew Ford's MIT notice (engine pin moved to
  `0a635b0`). No numbers changed in the app.
- Regression explorer, dataset and README rebuilt. The previous files had the
  old Chris King 157x12 dimensions and an older engine: lateral strength is up
  2.7–4.6% for the other 29 hubs and down 0.2–1.9% for the CK 157x12. The
  same-brand 148 → 157 median gain reads +17% (was +18%); the Chris King pair
  14% (was 19%). The wheel-size chip reads ERD 567 / 605 (was 559 / 600).
- New test: the regression files and the README's figures must match the
  engine and hubs.
- README: what the SIMULATION and DEEP DIVE tabs hold, and a paragraph that
  another section had been pasted into.

## November 2026, measured base rim

Moved here from the regression README. On the earlier unsourced base rim
(50 / 150 / 22 N·m², 11.5 MN) the same regression gave R² = 0.927 with rim
stiffness first (std beta 0.60) and tension fourth (0.34). 45 builds sat at
80% or more of buckling (highest 97.8%) and 75 builds at 90–98% got weaker
with more tension. Lateral strength averaged 25 kgf. On the measured DT Swiss
TK540 no build comes within 50% of buckling.
