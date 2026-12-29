# Wheel Strength Lab — source

This repository holds the Wheel Strength Lab: its readable source and the
built page. The deployed site is still a single self-contained HTML file,
`index.html`, but it is *generated* from the source files here rather than
being the only copy of the app that exists anywhere.

## Why this exists

The original `index.html` was a 600KB single-line minified bundle with no
separate source, frozen dependency versions, and no error handling if a
calculation crashed. The source was rebuilt as:

- **`src/`** — readable, organized source (see below)
- **`build.js`** — rebuilds `dist/index.html` from `src/` using esbuild
- **`test/`** — automated regression tests (physics math + a full-app smoke test)
- **`.github/workflows/test.yml`** — builds and tests on every push, and
  rebuilds `index.html` on `main`. See **Continuous integration** below.

Until December 2026 the source sat inside one archive, `wheel-lab-source.zip`,
uploaded that way in July 2026. GitHub shows a changed archive only as
"binary file changed", so a pull request could not show which lines of code
changed, and every edit meant unzipping, rebuilding and re-uploading both the
archive and `index.html` by hand. The files are now loose in the repository.

## Continuous integration

Every push and pull request runs `.github/workflows/test.yml`: it installs
dependencies, rebuilds the bundle and runs both test suites. On a pull request
it also notes whether the committed `index.html` is already a fresh build; it
does not need to be.

When a change reaches `main` and the tests pass, the workflow's `publish` job
commits the freshly built `index.html` if it differs, so the deployed page is
always the build of the source on `main`. Editing a file in `src/` through
GitHub's web editor and merging it is enough; there is no file to upload. The
built bundle is also attached to every run as an artifact.

The dependency audit runs but does not fail the build: a new advisory
published against a dependency would otherwise turn runs red with nothing in
the repo having changed, which only teaches people to ignore red. Audit
findings still appear in the run log.

## Where the physics comes from

The wheel-strength math itself doesn't live in this repo. It lives in a
separate, shared repo —
**[wheel-physics-core](https://github.com/postmillennium-MTB/wheel-physics-core)**
— because this tool and its sibling, `wheel-comparison-widget2`, used to
each carry their own hand-copied version of the same math, and those two
copies had quietly drifted apart. wheel-physics-core exists so that can't
happen again:

- It holds Matthew Ford's original reference math, **written in Python**
  (his `bike-wheel-calc` library, copied over unmodified — see that repo's
  README for the full attribution).
- It also publishes a **JS** (JavaScript — the programming language that
  runs inside a web page, in the visitor's own browser, with no server
  involved) port of that same math, hand-written to match the Python.
- Every time that JS changes, an automated check called **CI**
  (Continuous Integration — a script that runs by itself the moment code
  is pushed, rather than only when a person remembers to run it) recomputes
  the same numbers both ways — once in the real Python, once in the JS —
  and fails loudly if they don't agree. That check is what "validated"
  means here: not eyeballed once, but re-proven on every single change.

This repo (and `wheel-comparison-widget2`) are each **plain HTML** — no
server, nothing running behind the scenes. What they actually ship is the
JS half: `physics.js` imports the already-checked JS engine straight from
wheel-physics-core at build time (see `package.json`), so the Python never
runs live and never needs to — by the time its JS port reaches a visitor's
browser, wheel-physics-core's CI has already confirmed it gives the same
numbers as the Python, to floating-point precision.
`wheel-comparison-widget2` has no build step, so it pastes in its own copy of
the engine, trimmed to the outputs it shows; that repo's CI checks the copy
computes the same numbers as the core's.

The method is Matthew Ford's, from his thesis:

> Ford, M.T. (2018). *Reinventing the Wheel: Stress Analysis, Stability, and
> Optimization of the Bicycle Wheel.* PhD thesis, Northwestern University.

Lateral strength (`F_lat`, the sideways load at which the first spoke goes
slack) and buckling tension come from Ford's fully-discrete-spoke Mode
Matrix, where each spoke sits at its own position around the rim and
lateral and radial deflection are coupled. Stiffness (`K_lat`, `K_rad`)
uses his smeared-spoke formulas. Until October 2026 strength also used a
smeared shortcut; wheel-physics-core's `validation/strength/README.md`
records why it was replaced. A build at or past its buckling tension has no
meaningful strength figure, and the COMPARE tab says so instead of showing
one. With the measured rim below, no hub in the catalogue gets there inside
the tension slider's range (the closest, a 32" wheel with 36 spokes at
125 kgf, sits at 48% of its buckling tension), but the guard stays.

Every build is laced 3-cross on both sides (the engine fixes it; there is no
lacing control). Many MTB rear wheels are laced 2-cross on one or both sides.
On the default pair, 2-cross reads about 9% higher in lateral stiffness and
about 2.5-2.7% higher in lateral strength, with tension balance almost
unchanged (wheel-physics-core `validation/audit-check-2026-12-25/`). Spokes
are straight-gauge, one diameter per side.

### The rim

Every build in the Lab uses one rim, held constant so that the comparisons
isolate the hub: the **DT Swiss TK540, as measured by Matthew Ford** with the
acoustic method in Ford, Peng and Balogun (2018), "Acoustic modal testing
of bicycle rims" (archived in wheel-physics-core as
`papers/ford-peng-balogun-2018-acoustic-modal-testing.pdf`). The values come
from Ford's [rim stiffness library](https://bicyclewheel.info/rim-stiffness/):

| Property | Value |
|---|---|
| Lateral bending stiffness, EI_lat | 260 N·m² |
| Radial bending stiffness, EI_rad | 211 N·m² |
| Torsional stiffness, GJ | 75 N·m² |
| Mass | 550 g |
| Axial stiffness, EA | 7.2 MN (not in the library; from the mass, as Ford's own wheel-app does: E·m / (2πrρ), alloy, 622 mm bead seat) |

Ford measured ten other rims the same way, all listed in the same library:
Alex ALX-295, X404 and Y2000 (26" and 700C), DT Swiss R460, H Plus Son
TB14, Mavic A119, Stan's Grail MK3, and Sun-Ringle CR18 (20" and 700C).
Seven of them are also the rim presets in Ford's wheel-app. His paper
reports the method agreeing with direct mechanical tests to within 8%
(radial) and 11% (lateral and torsional). None of the eleven is a wide
modern MTB rim; the TK540 is used because it is a current DT Swiss rim in
the middle of the measured range. The Lab does not offer a rim choice for
now.

Until November 2026 the Lab used EI_lat 50, EI_rad 150, GJ 22 N·m² and EA
11.5 MN, an unsourced placeholder softer laterally than any rim Ford
measured (the softest, a 26" Alex Y2000, is 130 N·m²). On the default build
(29" at the then-current ERD of 600 mm, 28 spokes, 120 kgf, CK Centerlock
pair) the measured rim roughly doubled lateral strength (F_lat 20.7 → 38.7
kgf for 148, 26.4 → 46.3 for 157) and lateral stiffness (K_lat 59.4 → 107.5
and 77.0 → 133.5 N/mm), and moved the wheel from 61–67% of its buckling
tension to 28–33%. Radial strength (F_rad) fell slightly, 212 → 197 and
220 → 210 kgf. With the sourced ERD of 605 mm for 29" (below) the default
build of that time (28 spokes) reads F_lat 38.3 and 45.8 kgf, K_lat 104.6
and 130.0 N/mm, F_rad 196 and 209 kgf, at 29–33% of buckling tension.

Since November 12, 2026 the default build is the one the 148 vs 157 widget
opens on, so a reader moving between the two tools sees the same wheel: the
CK Centerlock pair, 29", 32 spokes, 120 kgf drive-side tension. It reads
F_lat 43.9 and 52.5 kgf, K_lat 130.2 and 161.8 N/mm, F_rad 214 and 228 kgf. The SIMULATION tab's
illustrative ride loads were rescaled with the rim change (see
`RIDE_LOAD_SCALE` in `src/data.js`) so they keep the same relation to the
default build's lateral strength.

**Rim radius.** The spokes and the rim beam sit at R = ERD/2 + 3.5 mm, 306 mm
on a 29" wheel. That is the radius Matthew Ford's own wheel simulator uses
for a 622 mm rim; his thesis research wheel, a 700C Sun-Ringle CR18, is
304 mm (Ford 2018, Appendix B, Table B.1). Until December 11, 2026 it was
ERD/2 + 11 mm (313.5 mm at 29"), cited to "Ford §3.2", which is his acoustic
test procedure and gives no such figure; 313.5 mm is also outside a 29" rim's
311 mm bead seat. The correction raised K_lat about 8%, buckling tension
about 5% and F_lat 3 to 4% for every hub (the default build above read
F_lat 42.5 and 50.9 kgf, K_lat 119.9 and 149.3 N/mm before it). Tension
balance and the 148 vs 157 gaps barely moved. `RIDE_LOAD_SCALE` was left as
it was, so the scripted rides sit a little further under both lines.

### Effective rim diameter by wheel size

The wheel-size selector sets the effective rim diameter (ERD, the diameter
the spoke nipples seat at), one value per size, each from a manufacturer's
published spec (`RIM_ERD_BY_SIZE` in `src/data.js`):

| Wheel size | ERD (mm) | Source |
|---|---|---|
| 26" | 538 | DT Swiss FR 560 26" ([spec page](https://www.dtswiss.com/en/components/rims-mtb/free-ride/fr-560), "Reference diameter ERD 538 mm") |
| 27.5" | 567 | Tenet Coven AL rim ([product page](https://www.ridetenet.com/products/coven-al-rim), "ERD 567 mm (27.5) / 605 mm (29)") |
| 29" | 605 | Tenet Coven AL rim, same page. Reserve 30\|XC lists 599 mm for 29" ([product page](https://reservewheels.com/products/30-xc)) |
| 32" | 649 | Reserve 30\|XC 32" ([product page](https://reservewheels.com/products/30-xc), "32\" ERD 649mm") |

These are single typical values, not the TK540's own ERD, and real rims
differ by a few millimetres (the two 29" figures above are 6 mm apart, which
moves F_lat about 1.3% and lateral stiffness about 3%). Until November 2026
the table read 534 / 559 / 600 / 667 mm with no source recorded.

Across the 30 hubs in the catalogue (`src/data.js`) at standard build conditions (29 in, 32H, 2.0 mm spokes, 120 kgf DS tension, the measured TK540 rim), K_lat ranges from **102.1 to 141.5 N/mm for 148** builds and **118.1 to 174.1 N/mm for 157** builds. The variation within each standard is as large as the difference between standards — meaning hub geometry and wheel size matter as much as the axle width.

### Where the hub dimensions come from

The flange offsets and diameters in `src/data.js` come from these documents:
the maker's own for 27 of the 30 hubs, Hadley's retail site for the two Hadley
hubs (Hadley has no website of its own), and a published hub chart for the DT
Swiss 350 148. The HUB SPECS tab names and links the source beside each hub
(`HUB_SOURCES` in `src/data.js`). The same table, with notes on each source, is
in wheel-comparison-widget2's README ("Primary source documents"). All 30 hubs
are compared with their first source, and with a second one where one was found,
in wheel-physics-core's `validation/hub-double-check-2026-12-22/`.

| Source | Covers | Link |
|---|---|---|
| KOM, *2023v8.0 Hub Spoke Offset, Pitch Circle Diameter and Spoke Seat Offset for KOM Xeno Hubs* | Both KOM Xeno entries | [PDF](https://a57737a1-faee-44f3-9d3e-369eef96078a.filesusr.com/ugd/f3b2d6_b44b975756194f24bea35c5b5da6b68a.pdf?index=true) |
| Hope Technology, *Pro5 PCD — J-Bend, 2025* | Both Hope Pro5 entries | [PDF](https://www.hopetech.com/webtop/modules/_repository/1/documents/Pro5_PCD_J_Bend_2025.pdf) |
| DT Swiss, 350 hub data via the DT spoke calculator | DT Swiss 350 157 entry (the version from 2021) | [spokes-calculator.dtswiss.com](https://spokes-calculator.dtswiss.com) |
| Velodrop, *DT Swiss MTB Classic Hub Dimensions*, "2021+" row | DT Swiss 350 148 entry (the version from 2021) | [chart](https://velodrop.com/resources/hubs/dt-swiss-mtb-classic-hub-dimensions/); same figures at [Fair Wheel Bikes](https://www.fairwheelbikes.com/dt-swiss-350-j-bend-boost-disc-rear-hub.html) |
| DMR Bikes, Zone rear hub product pages | Both DMR Zone entries | [157 Super Boost](https://dmrbikes.com/products/dmr-zone-super-boost-rear-hub). DMR no longer lists the 148; [Winstanleys Bikes](https://winstanleysbikes.co.uk/dmr-zone-rear-hub) gives both |
| OneUp Components, rear hub product pages | OneUp 148 entry / OneUp 157 entry | [148x12](https://www.oneupcomponents.com/products/rear-hub) · [157x12](https://www.oneupcomponents.com/products/rear-hub-157x12) |
| e*thirteen, *Sidekick Hub Dimensions for Wheelbuilding* | Both e*thirteen Sidekick entries | [support.ethirteen.com](https://support.ethirteen.com/hc/en-us/articles/29875435477787-Sidekick-Hub-Dimensions-for-Wheelbuilding) |
| Chris King, *Boost Gen4 Hubsets* manual | Both CK Centerlock entries | [PDF, page 21 (157) and 22 (148)](https://cdn.shopify.com/s/files/1/2920/2114/files/Chrisking_Boost_manual_r2.pdf?v=1738712697#page=21), from the [support page](https://chrisking.com/pages/support). The [148 product page](https://chrisking.com/products/boost-centerlock-rear) agrees; the [157 product page](https://chrisking.com/products/superboost-centerlock-rear) says 28.6 / 42.6 mm DS / NDS instead of 28.8 / 40.3 |
| Onyx, rear hub product pages (Center Lock versions) | All three Onyx entries | [MFU 148](https://onyxrp.com/store/mtb-hubs/onyx-mtb-mfu-boost-cl-ms-148-12-thru-bolt-rear-hub/) · [MFU 157](https://onyxrp.com/store/mtb-hubs/downhill-superboost-bike-hubs/onyx-mtb-mfu-cl-ms-157-12-thru-bolt-rear-hub/) · [Vesper 157](https://onyxrp.com/store/mtb-hubs/downhill-superboost-bike-hubs/onyx-vesper-mtb-dh-cl-ms-157-12-thru-bolt-rear-hub/) |
| Spank, *Hex-Drive Hubs Dimensions* | Both Spank Hex J-Type entries | [PDF](https://cdn.shopify.com/s/files/1/2363/5997/files/SPANK_IND_-_HEX_DRIVE_HUBS_Dimensions.pdf?v=1616377620), from the [product page](https://spank-ind.com/products/spank-hex-j-type-rear-hub) |
| Project 321, *G3 & RG3 Hub Dimension Chart* | Both Project 321 G3 entries | [PDF](https://cdn.shopify.com/s/files/1/0692/1273/3715/files/G3-RG3-Hub-Dimensions.pdf?v=1773754986), from the [technical guides](https://project321.com/pages/technical-guides) |
| Industry Nine, *Mountain 6 Bolt Rear* | Both I9 Hydra 6-Bolt entries | [PDF](https://cdn.shopify.com/s/files/1/0662/2124/4610/files/6bmtnrr-112022.pdf), from [Hydra support](https://industrynine.com/pages/support-hydra) |
| Industry Nine, *Mountain Centerlock Rear* | Both I9 Hydra Centerlock entries | [PDF](https://cdn.shopify.com/s/files/1/0662/2124/4610/files/clmtnrr.pdf), from [Hydra support](https://industrynine.com/pages/support-hydra) |
| Industry Nine, *1/1 Mountain 6 Bolt Rear* | I9 1/1 148 entry | [PDF](https://cdn.shopify.com/s/files/1/0662/2124/4610/files/1-1mtn6brr.pdf), from [1/1 support](https://industrynine.com/pages/support-1-1) |
| Erase, *Geometry Chart*, V2 J-Bend MTB IS | Both Erase entries | [erasecomponents.com](https://www.erasecomponents.com/geometrychart) |
| Balle Racing, Hadley's retail site | Both Hadley entries | [148 Center Lock](https://www.balleracing.com/hadley-148mm-x-12mm-boost-rear-hubs/silver-boost-center-lock-148mm-x-12mm-shimano-hg) · [157 6-bolt](https://www.balleracing.com/hadley-157mm-x-12mm-thru-axle-rear-hubs/hadley-rear-silver-157mm-x-12mm-thru-axle-hub) |


### Does the ratio change with wheel size (27.5" vs 29")?

Yes, but only very slightly — wheel size is a minor, second-order effect on this particular metric. Running the actual engine across all four wheel sizes on a few different hubs:

| Hub | 26" | 27.5" | 29" | 32" | spread |
|---|---|---|---|---|---|
| CK Centerlock 157x12 | 71.87% | 71.83% | 71.78% | 71.74% | 0.13 pp |
| Project 321 G3 157x12 | 83.25% | 83.22% | 83.19% | 83.16% | 0.09 pp |
| DMR Zone Centerlock 148x12 | 55.66% | 55.62% | 55.58% | 55.53% | 0.13 pp |

(32H, 2.0 mm spokes, 100 kgf DS, sourced ERDs, re-run 2026-12-11 with the
rim radius at ERD/2 + 3.5 mm; the CK row on 2026-12-23 with its current dimensions.
Project 321 G3 157x12 reads higher than the 81.6% this table
showed before the October 2026 correction to that hub's offsets.)

So going from 27.5" to 29" moves the ratio by roughly 0.04 percentage points — essentially nothing next to the tens-of-points spread you see just from switching hubs. The mechanism is real (larger wheel radius → both spoke bracing angles shrink slightly, and they don't shrink at exactly the same rate when the two flanges differ in offset or PCD, so the ratio drifts a hair), but it's swamped by hub geometry.

Worth noting: wheel size matters much more for the other three metrics — K_lat, F_lat, buckling tension — because those depend on absolute spoke length and rim stiffness, not just the angle ratio. The line above about "hub geometry and wheel size matter as much as axle width" is about K_lat, a stiffness, not tension balance.

## Tabs

| Tab | What it shows |
|---|---|
| COMPARE | The two chosen hubs side by side: tension balance, lateral stiffness (K_lat), lateral and radial strength (F_lat, F_rad, first spoke slack), buckling tension, a yardstick card (each strength as a multiple of the Rider+bike weight), the failure map and the spoke ring (both below), a Quick compare link to the widget, and the invitation to the Start here tour (below). |
| SYMMETRY | One synthetic wheel (60 mm total flange width) whose flanges slide off-center while its average spoke tension is held constant, so balance is the only variable; with a self-playing callout tour. See "The SYMMETRY tab's tension" below. |
| SIMULATION | Four named hits (rock strike, huck to flat, rock garden, cased a double) on the chosen hub's load envelope, the two builds' strength metrics, and a slow-motion single impact. Stiffness and strength come from the engine; the hit sizes are estimates, and the tab says so. |
| DEEP DIVE | The load envelope (below), a deflection curve, a spoke tension histogram and an S-N fatigue curve. The softening past first slack and the fatigue curve are estimates, not engine outputs, and the tab says so. |
| TENSION BALANCE | NDS/DS tension balance for every hub in the catalogue, with the rim-offset slider applied. |
| HUB SPECS | Sortable spec sheet of all 30 hubs: the published flange offsets and diameters with a link to each source, plus flange spacing, bracing angles and tension balance derived from them. |
| TORSION | Pedal and brake torque. A torque spoke ring (strength: each spoke's tension under a torque, up to first slack) and wind-up stiffness (stiffness: torque per degree of rim rotation, collapsed by default). |
| INSIGHTS | Four further results, each with its study cited in MLA style and an EQUATION button: spokes sharing a hit (Ford, after Hetényi, Smith, and Pippard & Francis), tension softening of lateral stiffness (Ford), per-shape buckling tension (Ford, Papadopoulos & Balogun 2016), and spoke pitch with a playable keyboard (Allen, *Bike Tech*, 1984). |

The failure map, and the SIMULATION and DEEP DIVE tabs (once each, at the
foot of the tab), carry a short ISO 4210-7 note (`IsoNote.jsx`): the
standard's static test checks a rim for permanent bending under a sideways
load, while F_lat is the earlier, elastic first-slack limit, so the two are
different thresholds.

### The SYMMETRY tab's tension

The tension slider sets drive-side tension. On a real dished wheel the
non-drive side then sits well below it, so a centered wheel given the slider
value on both sides would carry about 20% more total tension than any real
wheel at that setting. On the Lab's earlier placeholder rim (see "The rim")
that put the tab's centered wheel at 81% of the rim's buckling tension and
past its own lateral-strength peak (24.3 kgf at 120 kgf against 26.3 at
100); on the measured TK540 it would sit at 38%. Either way, dishing it
would change total tension as well as balance. The tab therefore holds the average tension
constant at 5/6 of the slider value (`symmetryBuild` in `physics.js`): 5/6 is
the average of a wheel whose non-drive side is at two thirds of its drive
side, which is about where the catalogue's hubs sit on a 29" wheel (148x12
median 64%, 157x12 median 68%). The drive side's tension for a given offset
follows from the engine's own NDS/DS ratio. With the average fixed, the
distance from buckling is the same at every offset and lateral strength falls
at every step of dish, at every setting the controls can reach short of
buckling (asserted in `test/physics.test.js`).

### The tension slider's ticks

Under the Spoke tension slider, a tick and a caption give the drive-side
tension at which each selected hub's lateral strength peaks
(`peakLateralTension` in `physics.js`, a search on the engine's own F_lat).
Past that tension the wheel is close enough to buckling that more tension
lowers lateral strength. Ford's thesis (ch. 5) gives a rule of thumb for this
optimum, T_opt = 0.5 T_c, from an approximation he describes as rough and
conservative; the engine's peak for the default builds is nearer 0.65 T_c in
average-tension terms. On the measured TK540 rim those peaks (247 kgf for the
default 148 hub, 305 kgf for the 157) lie beyond the slider's 125 kgf, so
the ticks sit off the track and the caption still names both values: across
the slider's whole range, more tension means more lateral strength. The
ticks show on the tabs that use the two selected hubs.

### Start here tour

`Tour.jsx` holds a five-stop guided path for a first visit: the verdict
(COMPARE), why balance drives it (SYMMETRY), what gives first (the failure
map), mixed loads (the load envelope) and what margin looks like on a ride
(SIMULATION). Each stop opens its tab, scrolls to its chart, opens the chart
if the reader had minimized it (without changing their saved show/hide
choice), names it and says what to look at; the reader moves with Back and Next. The invitation sits at the top
of COMPARE until started or dismissed (remembered in the browser), and a
link in the footer starts the tour at any time.

### What-if bar

`WhatIfBar.jsx` pins a slim copy of the build controls to the top of the
screen once the main control panel has scrolled out of view, so a reader
deep in a chart can change the build and watch that chart answer without
scrolling back up (on a phone the spoke ring sits about 3,000 px below the
tension slider). On a phone it is one summary row that opens with Adjust;
on wider screens the hubs, spokes and tension sit in the bar, with the rim
one tap away. It drives the same state as the main panel. On SYMMETRY,
TENSION BALANCE and HUB SPECS, which don't use the two chosen hubs, it shows
only spokes, rim and tension.

After any change to the build, a "That change" strip lists how each hub's
lateral strength (kgf, load at first spoke slack) and lateral stiffness
(N/mm) moved, as two separately labelled chips, for about 3.5 s. A drag
through several slider steps is measured from where the drag started. The
chips sit in the pinned bar, or just under the main panel while that is on
screen. They are drawn in the text color with a sign and the hub named in
words, so they add no color pairs. Lowering tension shows the two moving in
opposite directions (stiffer, but weaker), which is the point of keeping
them apart. Motion is off under prefers-reduced-motion. The numbers are the
same engine outputs the rest of the tab shows.

### Compare these two, rider presets

TENSION BALANCE and HUB SPECS turn a pick into COMPARE's two hubs
(`CompareThese.jsx`). On TENSION BALANCE the highlighted rows are the picks;
on HUB SPECS a tap picks a row (ticked and barred, not color alone). COMPARE
holds one 148 and one 157 hub, so the newest pick of each standard is used;
a standard with no pick keeps the hub COMPARE already has, and the button
says "(already in COMPARE)".

The yardstick card on COMPARE has rider presets (Youth racer 45 kg, Trail
82, DH 100, E-bike 110: rough rider + bike weights, not survey data). They
set the Rider+bike slider, whose range now starts at 40 kg so the youth
preset fits. No strength or stiffness figure depends on rider weight; the
slider moves the yardstick, the SIMULATION ride and the TORSION rider load.

### Push the wheel, spokes at the dot

PUSH THE WHEEL (COMPARE, `PushWheel.jsx`) puts both builds side by side
under the same sideways push at the tire, toward the non-drive side, at the
spoke point that slackens a spoke soonest (the spoke ring's "Side → NDS").
Hold the button (or drag the slider) and the push grows; each spoke fades
as it loses tension and turns dashed at zero. The first wheel to lose a
spoke is marked at that load, which is its lateral strength `F_lat`, and
freezes there, because Ford's linear model ends at first slack; the other
keeps going until it too loses one. Under each wheel, "rim moved" is the
push divided by `K_lat`: stiffness, shown as a number, so strength (the ✕)
and stiffness (the mm) sit next to each other as two different things.
Nothing in the drawing is deflected or exaggerated.

The LOAD ENVELOPE (DEEP DIVE) draws the same face-on ring for the chosen
hub at the dot: every spoke under that down + sideways load, from the same
superposed responses the envelope's edge is built from. Outside the shape
the ring stops at first slack, scaled back along the same direction.

Both use wheel-physics-core's `spokeTensions` and `firstSlackCombined`,
already checked spoke by spoke against bike-wheel-calc, including combined
down + sideways loads (`validation/spokes/`, "combined"); no new engine
output.

### Hits on the load envelope (SIMULATION)

SIMULATION's first panel used to roll a random "chaos" ride, a scripted load
trace against the two lateral-strength lines. It now plots the four named
hits (rock strike, huck to flat, rock garden, cased a double) as numbered
dots on the chosen hub's load envelope (`HitMap.jsx`, reusing DEEP DIVE's
envelope chart). Each hit has a sideways part (`refPeak`) and a straight-down
part (`refDown`) in `IMPACT_SCENARIOS`, scaled with rider + bike weight the
same way as the slow-mo hit. Inside or outside the shape is exact in Ford's
model; the hit sizes are estimates, not measured trail loads, and the panel
says so. Inside is a filled circle, outside an open diamond, so the outcome
does not rest on color. All hits push toward the non-drive side, where the
envelope is narrower. The slow-mo panel plays only a hit's sideways part and
says so, which is why a hit can hold there and still slacken a spoke on the
envelope. The old ride's state and helpers (`simulateRideLoad`, etc.) are
left in place, unused, for now.

### Phone tab bar

Under 600 px wide the eight tabs sit in one row that scrolls sideways (no
scrollbar, a faded right edge as the hint) instead of wrapping to three
rows, which took most of a phone's first screen. The chosen tab scrolls into
the middle of the row, including when a link opens straight onto a tab.
Wider screens are unchanged.

### Drag to dish (SYMMETRY)

On SYMMETRY the hub in the wheel drawing can be dragged sideways (mouse or
finger) to slide the flanges off-center; it moves the same Offset slider in
0.5 mm steps from 0 to 15 mm, so every number on the tab follows. The drag
only changes the offset; the strength numbers are the tab's existing
`symmetryBuild` outputs from Ford's Mode Matrix engine. Vertical swipes still
scroll the page (`touch-action: pan-y`).

### Colors

A hub has one color in a theme, used for everything that belongs to that hub,
including its first-slack line on DEEP DIVE's deflection curve, where both
lines are dashed and labelled.
Every theme was re-checked by number on 2026-12-22, and these pass in all
four: the four line colors (148, 157, slack, taco) differ pairwise by OKLab
ΔE×100 of at least 15 for normal vision and 8 under simulated deuteranopia,
protanopia and tritanopia; each hub color is at least 4.5:1 on both panel
shades, since values are printed in hub colors; slack and taco lines are at
least 3:1. Eight failures were fixed then with shade changes: No Quarter's
slack line (#FF6A45 → #FFB8A6) merged with the 148 gold under deuteranopia
and was too close to the 157 red; Paperboy's slack (#EC4899 → #EB3F94)
merged with its 157 orange under tritanopia; and hub text was under 4.5:1 in
every theme, so No Quarter's 157 (#DF6E5A), Space Force's 148 (#A37EF8),
Paperboy's 148 and 157 (#71A4F8, #FA8534) were lightened and Roly-Poly's
teal (#0A7C72, also its accent) and raspberry (#8C1850) darkened. To keep
the pairs apart after those moves, No Quarter's gold (#CDA528, also its
accent), Paperboy's taco (#B1D5FE) and Roly-Poly's taco (#275092) shifted
slightly. Roly-Poly's
raspberry replaced a lighter pink in November 2026 that had the same
lightness as the teal and merged with it under deuteranopia.

## Project layout

```
src/
  themes.js              four color themes + theme-cycling helper; colorblind rules
                         in CLAUDE.md
  data.js                hub databases, rim sizes, ride/impact scenario data
  physics.js             the wheel-strength math (see note below)
  theme-state.js          shared "current theme" binding used by sibling components
  App.jsx                 main app: header, tabs, global controls
  index.jsx               entry point (mounts <ErrorBoundary><App/></ErrorBoundary>)
  components/
    WheelDiagram.jsx       MTB hub cross-section + rim-channel SVG diagram
    Section.jsx             collapsible panel
    ToggleGroup.jsx         segmented button control
    Slider.jsx               labeled range input, with optional marks under the track
    Tour.jsx                 the five-stop Start here tour
    Yardstick.jsx            COMPARE's strength-vs-rider-weight card
    WhatIfBar.jsx            pinned build controls + strength/stiffness change chips
    CompareThese.jsx         "Compare these two" button for the hub tables
    MyWheelBar.jsx           COMPARE "My wheel" bar: one saved build in this browser (wheel-physics-core/js/my-wheel.js)
    PushWheel.jsx            COMPARE's push-the-wheel (both wheels, one sideways push) + shared face-on ring
    HitMap.jsx               SIMULATION's named hits on the load envelope
    FatigueSN.jsx            DEEP DIVE's S-N fatigue curve
    ShareButton.jsx          header "Share link" button (icon only): share sheet, or copies the build link
    CopyResultButton.jsx     header "Copy result" button (icon only): the build as plain text, wording from wheel-physics-core/js/share-text.js
    MetricBar.jsx            paired 148/157 comparison bar
    RideTooltipContent.jsx  custom Recharts tooltip
    SymmetryTab.jsx          the SYMMETRY tab's interactive demo
    AnnotationOverlay.jsx    SYMMETRY tab's self-playing callout tour
    InsightsTab.jsx          INSIGHTS tab (see Tabs above)
    TorsionTab.jsx           TORSION tab: torque spoke ring + wind-up stiffness
    TensionBalanceTab.jsx    TENSION BALANCE tab
    HubSpecsTab.jsx          HUB SPECS tab
    FailureMap.jsx           COMPARE's failure map (see below)
    SpokeRing.jsx            COMPARE's spoke ring (see below)
    LoadEnvelope.jsx         DEEP DIVE's load envelope (see below)
    FailureViews.jsx, HubFade.jsx   shared hub toggle + Play crossfade for those two
    IsoNote.jsx              ISO 4210-7 note under lateral-strength charts
    InfoTip.jsx, Caption.jsx, PercentIcon.jsx   small shared UI pieces
    PixelFox.jsx             the easter-egg pixel-art fox
    ErrorBoundary.jsx        NEW — catches crashes, shows a recoverable fallback
```

## A note on code style in physics.js and App.jsx

`physics.js`'s remaining local math (`bracingAngleDeg`, `applyRimOffset`,
`tightSideFirst`, and the ride-simulation/fatigue helpers) and the bulk of
`App.jsx` are left in a dense, short-variable-name style on purpose, rather
than fully rewritten with descriptive names throughout. (The actual
strength/stiffness calculation, `computeWheelStrength`, isn't local code to
style at all anymore — it's imported from wheel-physics-core; see "Where
the physics comes from" above.) Two reasons:

1. **Risk.** Hand-renaming variables inside a 20-term trigonometric
   expression is exactly the kind of edit that can silently introduce a
   sign error nobody catches in review. Every rename that *was* made
   (function names, module-level data references, component names) was
   verified mechanically — reversing the rename and diffing against the
   original bundle byte-for-byte — rather than trusted by eye.
2. **What actually helps.** The value of "readable source" here is mostly
   about being able to *find* things (a named `physics.js` instead of one
   line of 600KB) and understand what a function *does* (via the comment
   above it), not about every local loop variable having a long name.

If you want to make the internals more readable too, that's a reasonable
follow-up — just do it function-by-function with the same verify-by-diff
discipline, not as one big pass.

## Building

```
npm install
npm run build       # writes dist/index.html
npm test            # physics tests, and the regression folder's drift test (no build needed)
npm run test:smoke  # mounts the built app in a simulated browser, clicks every tab
npm run test:all    # build + both test suites
```

## Failure map

The COMPARE tab ends with a FAILURE MAP (`src/components/FailureMap.jsx`):
load against drive-side spoke tension for the two selected hubs, straight
down or sideways. The solid line is the engine's first-slack load (`F_rad` /
`F_lat`, Ford's discrete-spoke Mode Matrix). The dashed line is `F_taco`,
Ford & Balogun (2017) Eq. 2, a rough rim-buckling estimate that applies to
straight-down loads only; it comes from `wheel-physics-core` along with
`K_lat0` and `R_rim`. The sweeps (40 kgf to each hub's buckling tension, 3 kgf
steps, about 100 engine calls) run after the tab paints, and use the selected
rim size, spoke count and rim offset. The stat under the chart is the area of
one hub's shaded zone against the other's, from 40 kgf to each hub's buckling
tension.

The map shares its HUB toggle and Play crossfade with the spoke ring below
it (`FailureViews.jsx` holds the state, `HubFade.jsx` the hook and
controls), so either section's controls move both.

## Spoke ring and load envelope

Both draw from `wheel-physics-core`'s per-spoke output
(`calc(..., { spokes: true })`, `spokeTensions`, `firstSlackCombined`): each
spoke's tension change per unit point load from Ford's discrete-spoke Mode
Matrix, checked against his bike-wheel-calc in that repo's
`validation/spokes/`. `spokeModel()` in `physics.js` runs it for one build and
maps the engine's tighter/looser sides back to the real drive side when
`tightSideFirst()` has swapped them.

- **SPOKE RING** (COMPARE, `SpokeRing.jsx`): every spoke's tension under one
  hit at the tire, straight down or sideways either way, with a strip chart
  of the same tensions by distance from the hit. One load in kgf applies to
  both hubs, so Play shows one going slack before the other. Exact in Ford's
  model up to first slack; the slider runs to 130% of it, and past first
  slack the readout says the picture is an extrapolation.
- **LOAD ENVELOPE** (DEEP DIVE, `LoadEnvelope.jsx`, its own hub picker): every
  combination of straight-down and sideways load before the first spoke goes
  slack, traced over 720 directions. Drag the dot (mouse anywhere, finger on
  the dot) or use the sliders.

Both sections collapse with their title bar and remember that choice in the
browser, and both show the buckling note instead of a chart past buckling.

## My wheel

The COMPARE tab's "My wheel" bar lets a reader save one build (a hub from
the list, wheel size, tension and spoke count) in their own browser
(`localStorage`, key `pmr-my-wheel`). It opens again on their next visit,
and the 148 vs 157 widget reads the same record through the PMR page that
frames it, so a wheel saved in either tool shows in both. A link that
carries a build always opens as sent; the bar then offers "Show my wheel".
"Forget" removes it. The record format is
`wheel-physics-core/js/my-wheel.js`. Only listed hubs can be saved, and
nothing is sent to any server.

## Links between the Lab and the 148 vs 157 widget

The URL hash carries the build, in the format defined by
`wheel-physics-core/js/build-link.js` (shared with
`wheel-comparison-widget2`): `#compare&h1=h6&h2=h7&w1=29&td1=120&ns=32`,
where `h1` is the 148x12 hub, `h2` the 157x12 hub, `w1` the rim size, `td1`
the drive-side tension in kgf and `ns` the spoke count. `App.jsx` reads it
once at load (missing or invalid values fall back to the defaults) and keeps
the hash in step with the settings afterwards, so the address bar is always a
link to the build on screen. The COMPARE tab's "Quick compare" link hands the
same build to the widget; the widget's "Explore why in the Lab" link does the
reverse. The smoke test covers loading a build link, the Quick compare
address, and a mangled link.

Beside the header's "Share link" button, "Copy result" copies the build on
screen as plain text for places that show no link preview, such as a
Pinkbike comment: lateral strength and lateral stiffness on separate,
labelled lines, the build (with the rim offset when it is not zero), a
credit to Ford's Mode Matrix method, and the link. The wording is
`wheel-physics-core/js/share-text.js`, which the widget's "Copy result"
uses too, so a pasted result reads the same from either tool.

## Deploying

Merge to `main`. The workflow rebuilds `index.html` and commits it (see
**Continuous integration**), and GitHub Pages serves it from there. The page at
postmillenniumrenaissance.com/wheel-lab/ is a copy kept in the `pmr-website`
repository; refresh it there with `node wheel-lab/sync-from-lab.mjs
<path to this repo's index.html>`.

To build locally: `npm ci`, then `npm run test:all` (build, physics tests,
smoke test). The result is `dist/index.html`.

## Updating dependencies

React, ReactDOM, and Recharts are now real npm dependencies pinned in
`package.json` (currently the latest patch releases on the same major
versions the site already used — React 18, Recharts 2 — deliberately *not*
jumped to React 19 / Recharts 3, since those are breaking major-version
changes that would need real browser testing to validate safely, not just
a rebuild). To update:

```
npm outdated          # see what's behind
npm update             # bump within the ranges in package.json
npm audit               # check for known vulnerabilities
npm run test:all       # rebuild and re-run everything before deploying
```

For a major-version jump (e.g. Recharts 2 → 3, which changed internal
APIs), budget time for actual visual testing in a browser — the automated
tests here catch crashes and math regressions, not "does this chart still
look right."

`wheel-physics-core` is pinned differently from the other three — not to a
version number, but to an exact commit
(`github:postmillennium-MTB/wheel-physics-core#<sha>` in `package.json`),
so a build today and a build next year pull the exact same math unless
someone deliberately updates that pin. To pick up a change made in
wheel-physics-core, update that commit SHA by hand — `npm update` alone
won't move it — then re-run `npm run test:all` the same as for any other
dependency bump. The regression analysis pins the same commit in
`analysis/wheel-strength-regression/package.json`; move both, and regenerate
its files as that folder's README describes. `npm test` fails until they
agree.

## License

© 2026 Post Millennium Renaissance. All rights reserved. Patent documents and third-party images are not covered.

The wheel-strength model follows the work of Matthew Ford (PhD thesis, Northwestern University, 2018, and his bike-wheel-calc library, https://github.com/dashdotrobot/bike-wheel-calc, MIT License, Copyright (c) 2015 Matthew Ford). That work is his, keeps its own license, and is not covered by this notice.

Code, data, studies and images by others stay with their owners, under their own licenses. See [LICENSE](LICENSE).
