# Molecule drawing in the navigator filter

## Requirement and scope

Restore drawing and filtering in the Hit navigator on localhost. Keep all changes in the frontend and use the existing
structure search API and stack build. Preserve the [Moorhen isolation requirements](moorhen-static-deployment.md).

## Implementation and dependencies

Chrome blocked the React wrapper's default GitHub Pages script under `Cross-Origin-Embedder-Policy: require-corp`.
The filter still accepted typed queries, but there was no canvas for drawing.

The frontend now pins `jsme-editor@2024.4.29` alongside the existing React wrapper. The normal `start`, `dev`, `watch`
and `build` scripts run `copy:assets`. This retains the Moorhen copy and runs `scripts/copy-jsme-assets.js` to copy the
editor into `bundles/jsme/` with its [license](https://jsme-editor.github.io/dist/license.txt). JSME resolves its
browser-specific scripts, styles and images relative to the loader, so the copy preserves the package layout.

The development server serves that directory under the existing frontend resource headers. Both the navigator preload
and the shared molecule filter use `getJsmeScriptUrl()` in `js/config/bundleAssets.js` to resolve the loader relative
to the running bundle. This covers the separate development origin and the production static prefix. The existing
Docker build already runs `yarn build`. The filter request, Redux state and backend are unchanged.

## Verification on 2026-12-18

- **PASS** — `corepack yarn install --immutable` completed with existing peer warnings. `corepack yarn build` passed
  the Webpack stats check with one main bundle and two size warnings. `corepack yarn verify:moorhen-assets` verified
  262 files. Comparing relative paths, lengths and SHA-256 hashes against the installed JSME package matched all
  67 files (2,522,888 bytes), with the license supplied separately.
- **PASS** — `corepack yarn exec eslint` on all six changed JavaScript files and `git diff --check`.
- **PASS on rerun** — `corepack yarn test:ci --runTestsByPath` for `RhsSharedFilters`, `poseRowWrapper`,
  `useFilters.performance`, `bundleAssets`, `serverHeaders` and `moorhen-assets`. The first run passed 32 of 33.
  The existing structure reply after reset test exceeded five seconds. All 33 passed with `--testTimeout=30000`.
  The reset test and both new tests for preload and editor URLs passed together at the default timeout. A final run
  of all six suites at the default timeout passed all 33 tests in 75.6 seconds.
- **PASS in Chrome** — opened the Django Preview on `127.0.0.1:8080` for `Flavi_NS5_RdRp`, project `lb18145-1`.
  A temporary `yarn start` on port 3031 served both the JSME loader and its browser script. With the initial tag
  selected, drew a benzene ring, added a bond and changed the terminal atom to chlorine. The generated query was
  `Clc1ccccc1`. Substructure match reduced three visible rows to `3vws-a` and `6xd0-a`. Reset brought back `5iq6-a`.
  The navigator footer continued to show the overall totals. The temporary server logged missing `index.html`
  requests at its fallback route. The Django page, sketcher and filter worked. Stopped the temporary server and
  restored the original port 3030 bundle manifest.
- **NOT RUN** — production deployment. User acceptance is pending.

### Follow-up on 2026-12-18 — Design navigator in Chrome

The user also requested a live RHS check on localhost. Used the same Django target and project with the frontend
on port 3030. This check made no application code changes.

- **PASS** — opened the right-hand **Molecule** funnel, selected **Substructure match** and drew a benzene ring
  with the ring tool. JSME generated `c1ccccc1`. **Apply filter** reduced 1,000 design poses and observations
  to 830 of each. The first design changed from `v1a` to `v2a`. The three Hit navigator rows remained unchanged.
- **PASS** — **Reset filter** restored 1,000 poses and observations and all 30 original first-page design IDs in
  the same order. It cleared the query and returned the match mode to **Exact match**. Hits stayed unchanged.
- **FAIL** — the open editor still displayed the benzene ring after reset. Closing and reopening the filter
  showed an empty canvas and query with all 1,000 designs still available.

### Fix on 2026-12-18 — Clear the drawing on Reset for Hits and Designs

The user requested that **Reset filter** clear the drawing on both sides while the filter stays open. JSME
retained the previous drawing when given an empty SMILES string. The shared `moleculeFilter.js` now changes
the React key of the JSME component on Reset. This creates a blank editor without closing the filter. Ordinary
drawing, option changes and applying the filter keep the same editor. Both sides ignore responses from searches
that were reset or superseded. No API, snapshot or backend changes were required.

- **PASS** — both new drawing tests in `moleculeFilter.test.js` reproduced the stale ring before the fix. All
  four cases passed after the fix, including redraw, repeated reset and a response arriving after reset.
  `corepack yarn test:ci --runTestsByPath` with `--silent --testTimeout=30000` passed 35 tests in
  `moleculeFilter`, `observationFilter`, `RhsSharedFilters` and `useFilters.performance`.
- **PASS** — targeted ESLint on the component and test, Prettier on the new test and `git diff --check`.
- **PASS in Chrome on localhost** — opened a fresh Django Preview on the same target using the running port 3030
  frontend. On Hits, drew chlorobenzene (`Clc1ccccc1`) and applied **Substructure match**. The three visible rows
  narrowed to `3vws-a` and `6xd0-a`. Reset restored the original three rows and cleared the drawing and query.
- **PASS in Chrome on localhost** — repeated on Designs with drawn benzene (`c1ccccc1`). The pose count went
  from 1,000 to 830 and back to 1,000. The original 30 first-page IDs returned in order and Hits stayed unchanged.
  Chrome timed out capturing the RHS screenshot after reset. Inspection of the rendered SVG confirmed that only
  the white background remained. Both open filters returned to **Exact match**, accepted a new single bond
  (`CC`) and cleared it on a second reset without closing the filter.
- **NOT RUN** — a new production build and full test suite for this component-only fix. Verification used the
  updated development bundle and focused tests. User acceptance is pending.

## Manual checks

1. Restart any frontend development server that predates the new static route and reload the Django Preview.
2. Open the **Molecule** funnel and choose **Substructure match**. Draw chlorobenzene on Hits or benzene on Designs.
3. Click **Apply filter** and check the matching rows. Click **Reset filter**. Check that the drawing and query
   are blank, the filter remains open and the original rows return.
4. Draw another bond and reset again. Repeat on the other side.
