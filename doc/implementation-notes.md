# HR Diagram — Implementation Notes

Developer-facing notes. The physics and the data are described in [model.md](./model.md).

## Architecture

```
src/main.ts
  ├─ src/explore/       ExploreScreen      ExploreModel { settings: DiagramSettings, star: MovableStar }
  ├─ src/radius/        RadiusScreen       RadiusModel  { settings, starA, starB, constraintProperty, B ÷ A ratios }
  ├─ src/star-samples/  StarSamplesScreen  StarSamplesModel { settings, sampleProperty, category filters, selectedStarProperty }
  └─ src/gaia-census/   GaiaCensusScreen   GaiaCensusModel  { settings, distance/brightness limits, colorBy, selectionProperty }

src/preferences/
  HRDiagramPreferencesModel.ts, HRDiagramPreferencesNode.ts, hRDiagramQueryParameters.ts
  ("Show equations" preference passed to ExploreScreen and RadiusScreen)

src/common/model/
  stellarPhysics.ts     pure functions + Interpolator over the bundled reference tables
  spectralTypes.ts      spectral codes, MK parser, temperature scales by class
  luminosityClasses.ts  class curves ((T, L) plus the type, colours or magnitudes the source gives), instability strip
  StarCatalog.ts        snapshot → NAMED_STARS (Star objects) and GAIA_CENSUS (typed columns)
  StarCategory.ts       typed category enumeration (`dwarf`, `subgiant`, `giant`, `supergiant`, `whiteDwarf`)
  AxisQuantity.ts       what an axis shows, how to place (T, L) or a star, and the inverse
  DiagramSettings.ts    axes + guide visibility, one per screen
  MovableStar.ts        log T / log L Properties, derived T, L, R

src/common/view/
  HRChartNode           frame, ticks (axisTicks.ts), titles; plotLayer (clipped) + overlayLayer
  HROverlayNode         guides, redrawn on axis change and toggles
  CursorStarNode        draggable / keyboard star, optional constraint
  PointCloudNode        canvas markers by group (Star Samples, Gaia Census)
  SizeComparisonNode    two stars to scale
  SunMarkerNode, AxisControlsNode, OverlayCheckboxGroup, MarkerIconNode
  ScreenLayout          chartAndPanelsLayout / chartStripAndPanelsLayout + placeInRegion
```

No screen has a clock; `step(dt)` is empty everywhere.

## Key design decisions

- **Snapshot, not API.** The Gaia TAP server sends no CORS header, the same situation as the NASA
  Exoplanet Archive in ExoplanetsDatabase. The fetch script takes the snapshot instead.
  - It stores only observables, column-oriented for the census.
  - The data files are statically imported, so Vite bundles them (about 1 MB raw).
  - CDS (SIMBAD/VizieR) was down when the snapshot was built, so every query goes to the Gaia
    archive, which also hosts Hipparcos and the GCNS.
- **Derivation in the sim, not in the script.** One tested code path (`stellarPhysics.ts`) places
  every star, the guides and the cursor. That keeps the curves and the data consistent, and it makes
  the conversions visible to anyone reading the source.
- **Log T and log L as the state.** Sliders, keyboard steps and dragging all move in ratios, and the
  diagram is logarithmic.
- **Inverse mappings.** Dragging on a B − V, spectral-type or magnitude axis needs (T, L) back.
  - `AxisQuantity.temperatureAt` inverts the dwarf relations.
  - `luminosityAt` inverts M_V or M_G at that temperature.
  - The round trip is exact because the forward and inverse maps use the same interpolators.
- **Keyboard moves in view space.** `CursorStarNode` steps the marker 8 px (1.5 px with Shift,
  `CURSOR_STAR` in `HRDiagramConstants.ts`) and
  converts back to (T, L). Arrow keys therefore always move the marker the way they point, whichever
  axes are shown.
- **Custom ticks.** The temperature axis spans only 1.4 decades, so decade ticks would label nothing
  useful. `axisTicks.ts` lists round temperatures instead, letters for spectral types, and decades
  for luminosity.
- **Point clouds on canvas.** 44 311 census stars are painted by `PointCloudNode`, one path per
  group. Picking uses the view positions cached at paint time.
- **Layout regions never overlap.** Every view places its content through `placeInRegion`
  (PlanetaryConfigurations pattern). `tests/browser/layout.spec.ts` checks all screens in en/fr/es.
- **Curves stay inside the tables.** `AxisQuantity.acceptsTemperature` keeps guide curves out of
  temperatures the reference tables would only clamp, so a curve never runs flat along a table edge.
- **Bare equation toggle links.** `src/preferences/hRDiagramQueryParameters.ts` declares
  `showEquations` with `type: "custom"` (`defaultValue: true`, `parse: (v) => v !== "false"`), so
  bare `?showEquations` links keep equations visible while `?showEquations=false` hides them.
- **Typed chart and selection keys.** Enumeration keys (`AxisQuantity.key`, `StarCategory.key`,
  `StarSample.key`, `StarConstraint.key`, `ColorBy.key`) and `OVERLAY_CLASSES` in
  `luminosityClasses.ts` use narrow literal unions / `as const satisfies` so views index into
  `StringManager` string groups directly without `Record<string, ...>` casts.

## Data pipeline (`scripts/catalog/fetch-catalog.ts`)

1. Downloads the Mamajek dwarf table and the Montreal 0.6 M☉ DA table, and writes the trimmed
   reference JSON.
2. Queries the GCNS for a `MOD(source_id, 10) = 0` sample within 100 pc, with quality cuts:
   - BP/RP S/N > 10;
   - RUWE < 1.4;
   - the Babusiaux et al. (2018) BP/RP excess-factor cut.
3. Queries the GCNS within 10.5 pc with no quality cut. The cut is applied locally, so stars with poor
   photometry can still be matched to Hipparcos.
4. Queries Hipparcos (V, B − V, spectral type) joined with the new reduction (parallax), the
   Hipparcos–Gaia best-neighbour table and the DR3 parallax. It keeps stars with V < 3 or plx > 95 mas.
5. Names the stars with `StarNamer` in `scripts/catalog/fetch-catalog.ts` (build-time
   only; the runtime catalogue is `src/common/model/StarCatalog.ts` reading
   `src/common/model/data/namedStars.json`):
   - IAU-CSN proper names by HIP;
   - HYG designations by HIP, or by position plus magnitude for Gaia-only stars;
   - each HYG star is used at most once.
6. Merges the sets: Gaia photometry where good and unsaturated, otherwise Hipparcos. It de-duplicates
   by HIP and Gaia source id.

To refresh, run `npm run fetch-data`, check the printed summary, run `npm test`, and commit
`src/common/model/data/`. The Gaia archive answers HTTP 429 after many queries in a row; the script
honours `Retry-After`, and `FETCH_CACHE_DIR=<dir>` caches responses for development reruns.

## Testing

- `tests/model/` covers the conversions (Sun, isoradius lines, magnitudes, colours, white dwarf size),
  the spectral-type parser, and the decoded catalogue: Sirius, Arcturus, Betelgeuse and Proxima land
  at their literature values, the census mix is checked, and Hipparcos types far from the star's B − V are
  listed by name, so a refresh that brings in a new one fails.
- `tests/memory-leak.test.ts`:
  - `PointCloudNode` disposal (including releasing `ChartTransform.changedEmitter` listeners);
  - create/drop garbage collection of all four screen models (`ExploreModel`, `RadiusModel`,
    `StarSamplesModel`, `GaiaCensusModel`), which live for the page lifetime and have no `dispose()`;
  - listener-count stability across guide redraws, axis switches, and driving `HRChartNode`,
    `CursorStarNode`, `SizeComparisonNode`, `StarCardNode`, and `StarPlotNode`.
- `npm run test:browser` runs `tests/browser/layout.spec.ts`, checking region overlap in every
  screen and locale, and `tests/browser/accessibility.spec.ts`, checking roles, names, announcements
  and the accessible paragraphs.
- `tests/view/` covers number formatting, the projector-mode distance colours and the legend repaint.
- `tests/model/stellarPhysics.test.ts` also checks the Stefan–Boltzmann scalings the Radius screen
  teaches (×4 in L doubles R; ×2 in T quarters R) and the Sun's M_bol 4.74.
