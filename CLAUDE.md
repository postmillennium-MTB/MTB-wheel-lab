# CLAUDE.md

Guidance for Claude Code sessions working in this repository (the Wheel
Strength Lab). See `README.md` for how the app is built: the source is in
`src/`, `build.js` and `package.json`, and `index.html` is a build of it.

The wheel-strength math comes from Matthew Ford's Mode Matrix method via
`wheel-physics-core`; credit him whenever this tool's numbers are used.

## Working rules

- **Edit the source, not index.html.** Change files in `src/` (and
  `test/`), run `npm run test:all`, and commit. On `main`, CI rebuilds
  `index.html` and commits it, so a source change needs no hand-built file.
  Never hand-edit `index.html`: the next build overwrites it.
- **Don't edit the physics here.** New or changed math goes into
  `wheel-physics-core` first, validated against Ford's `bike-wheel-calc`
  there; then move the commit pin in `package.json` and in
  `analysis/wheel-strength-regression/package.json` and run
  `npm run test:all`.
- **The regression folder follows the app.** After a hub, rim or engine
  change, regenerate it as `analysis/wheel-strength-regression/README.md`
  describes and update its figures; `npm test` fails until they match.
- **Merging to `main` does not update
  postmillenniumrenaissance.com/wheel-lab/.** That page is a copy kept in the
  `pmr-website` repository; refresh it there with
  `node wheel-lab/sync-from-lab.mjs <path to this repo's index.html>`.
- **READMEs describe the tool as it is today.** What changed, when, and what
  a figure used to be go in `CHANGELOG.md`.
- **Stiffness and strength are different words.** Stiffness (`K_lat`,
  `K_rad`, `K_tor`) is load per unit deflection; strength (`F_lat`, `F_rad`,
  `F_taco`) is the load at which something gives out. Never use one for the
  other in tab text, chart labels or docs.
- **Cite Ford's thesis by its title page:** Ford, M.T. (2018), *Reinventing
  the Wheel: Stress Analysis, Stability, and Optimization of the Bicycle
  Wheel*, PhD thesis, Northwestern University.
- **Illustrative parts stay labelled.** The hit sizes (SIMULATION), the
  softening past first slack on the deflection curve and the S-N fatigue
  estimate (both DEEP DIVE) are not engine outputs; keep them marked as
  estimates or illustrative wherever they appear.

## Color accessibility (colorblind-safe)

Every color scheme and theme must stay readable for colorblind viewers
(about 1 in 12 men, mostly red-green). This covers charts, graphs, diagrams,
text and fonts, icons, badges, buttons and sliders, in every theme, not just
the default one.

- **Check with numbers, not by eye.** Any two colors that must be told apart
  in the same view (two series, the two hubs, a hub vs a failure line, status
  colors) need an OKLab ΔE×100 of at least **15 for normal vision** and at
  least **8 under simulated deuteranopia, protanopia and tritanopia**. Check
  every theme against that theme's own background, e.g. with the `dataviz`
  skill's `scripts/validate_palette.js` (`--pairs all` when everything is on
  screen at once) or any OKLab + color-vision-simulation tool.
- **One color, one meaning per view.** A color that marks a hub or series is
  never reused for something else (a failure line, a status) in the same chart.
- **Never color alone.** Pair color with a second cue: a text label, line
  style (solid / dashed / dotted), marker shape, icon, or position. Charts with
  two or more series keep a legend or direct labels.
- **Watch the risky pairs:** red/green, red/orange, pink/teal, blue/purple and
  cyan/light blue are easy to confuse when their lightness is similar. A clear
  lightness difference between the two is the most reliable fix.
- **Text contrast (WCAG 2.x):** normal text at least 4.5:1 against its
  background; large text (24px+, or 18.7px+ bold) and chart lines, marks and
  icons at least 3:1. Colored text, such as a value printed in its series
  color, counts too.
- **Text over lines or fills** gets a halo or backing box in the background
  color (SVG: `stroke` = background, `paint-order: stroke`) so it is never
  struck through.
- **Fix with the smallest change that keeps the existing look:** adjust one
  color's shade, or add a line style or label. Don't restyle a chart to fix a
  color problem unless Jon asks for a redesign.
- **When adding or changing a theme or palette,** re-run the check for every
  pair in that theme and put the results (pairs and ΔE values) in the PR
  description.
