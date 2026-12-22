# Changelog

Wheel-strength figures come from Matthew Ford's Mode Matrix method (Ford 2018,
PhD thesis, Northwestern) via wheel-physics-core. Newest first.

## 2026-12-22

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
