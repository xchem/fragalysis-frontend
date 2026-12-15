# Moorhen 1.2 beta and RHS review interactions

This revision follows the [viewer migration](moorhen-migration-staged-plan.md),
[NGL restoration](ngl-viewer-restoration.md), and [RHS Design Review stages](design-review-client-revision-implementation-plan.md).

## Requirements and decisions

The user requested the Moorhen version in the email, the beta's batch loader for many ligands, and Moorhen contact
detection for the Interactions view on RHS review cards. The screenshot identifies 1.2.0-beta.0. The repository pins
the exact package so the browser code and native assets can be verified together. NGL remains selectable in source.
Existing pose, card navigation, in-place snapshot, bounded download, and individual representation contracts apply.
The user also requested verification of the navigation arrows and a stage-by-stage record under `docs/`.

The upstream [API guide](https://moorhen.org/docs/), [batch API](https://moorhen.org/docs/api/classes/moorhen.MoorhenInstance.html#files-batchloadligands),
[React example](https://github.com/cdegut/MoorhenWebComponentReact) and [custom element example](https://github.com/cdegut/MoorhenWebComponent)
describe the release family. For implementation details the pinned package ships TypeScript declarations and source maps.

### Implementation choices

**The bulk L button defaults to 40 ligands per `batchLoadLigands` call.** The user selected this limit
after the [930-ligand comparison](#comparison-with-40). The [default configuration](#bulk-l-default-after-benchmarking)
includes the React update fix.

The initial beta integration retained a four-slot download/readiness limit and grouped files ready within 16 ms.
The [20-ligand](#larger-bulk-l-batches-27-november-2026), [40-ligand](#trial-of-40-ligands-per-call-27-november-2026)
and [80-ligand](#trial-of-80-ligands-per-call-27-november-2026) trials
record the subsequent scheduling changes and measurements.
Grouping, individual molecular dictionaries and the default Coot ligand contact settings are implementation
choices. The existing card retains its RDKit drawing and member navigation. The new version of the detector
defines its contact classes and distance measurements. The native 3D Preferences switch is independent of
the card. Computing a card requires a registered Moorhen instance.

## Stages and verification

1. **Start the beta viewer.** Update the pin, lockfile, host, matched assets and native adapter. Verify immutable
   installation, worker startup, adapter lifecycle and map fixtures. In Django open a target, rotate the view,
   resize the pane and switch between saved orientations.
2. **Load bulk ligand intent.** Depends on the ready instance. Pass groups through its batch API and preserve
   coordinates, molecule-specific chemistry, styles, per-file ownership and cleanup. Test partial failure and
   cancellation. Toggle a large tag, deselect individual ligands, switch snapshots and check the final scene.
3. **Calculate card interactions.** Use paired receptor and ligand coordinates, maintain per-card cancellation and
   cache ownership, and identify the detector in the UI. Test native results, alternate conformers, mapping and empty
   inputs. Inspect a known design and inspiration with and without any corresponding objects displayed.
4. **Verify integration.** Run the Jest suite, production build and payload verifier. Record the availability of the
   Django stack and distinguish browser evidence from user acceptance.

## Investigation

- The beta exports the React integration through `moorhen/react-lib`. Its new assets are under
  `public/MoorhenAssets`, including a separate main-thread Gemmi runtime and a Coot worker under `wasm/`.
- The native batch implementation passes coordinate text to Gemmi/Coot. Its single-file MOL path converts the
  MOL with `mol_text_to_pdb` and reads the returned dictionary. Sending raw SDF as though it were a PDB would
  bypass that conversion. The batch result identifies individual successes and failures by filename.
- The shipped ligand contacts panel uses Coot selections on a temporary merged ligand/receptor. It supports
  hydrogen bonds, salt bridges, XH–π interactions and a native 2D ligand-environment diagram.

## Open questions and scope

No new backend API or change to the deferred Review export actions is required. Visual and scientific acceptance
remain pending until the implementation is exercised with representative target data and reviewed by the user.

## Implementation record

### Stage 1. Runtime and assets

The Preview selects Moorhen at build time. The main host and isolated proof page use `moorhen/react-lib`, its Redux Toolkit peer, the
native instance provider and separate native store. Fragalysis continues to own its existing serialized state and
single Preview canvas. Native file, representation, camera-driver and Preferences menu calls use the beta API.
Webpack bundles the beta's two lazy React library chunks. The asset verifier checks the shipped Gemmi and Coot
32/64-bit pairs, CSS, data archive and monomers. Existing Django document isolation requirements still apply.

PASS — immutable Yarn install completed with existing peer warnings. PASS — the isolated browser proof initialized
the actual worker and displayed the tutorial structure and two MTZ maps.

### Stage 2. Bulk ligand loading

Multi-selection ligand loads in both the LHS and RHS navigators use the existing bounded observation-download pool. Ready entries are gathered for up to 16 ms. Coot
converts each supplied MOL/SDF to coordinate-preserving PDB and a private dictionary, then the adapter calls
`instance.files.batchLoadLigands` with observation names as metadata and centering disabled. Native results
map each file to its owned object and queue acknowledgement. Individual and centered loads keep their own path. Batched loads use the same representation initializer,
including custom settings, saved IDs and the RHS thin-bond style. UUID filenames identify submissions even
when display labels repeat. The published native molecule takes its Fragalysis name before its first mesh is built. The pinned beta creates its first mesh before returning to the caller.
A scoped representation factory applies the private dictionary and requested Fragalysis style at that point.
It matches the native instance and generated filenames, delegates unrelated draws, and is released after each batch.

PASS — with real WebAssembly and WebGL, four ligands retained the supplied first atom coordinates
(−1.853, 14.311, 16.658 Å) and molecule-specific UNL dictionaries. The native scene count went from one to five
and back to one. A separate 100-ligand run in groups of four reached 101 molecules including the tutorial model
and returned to one after removal. This exercised the adapter and native API on the isolated proof page.

### Stage 3. RHS Review interactions

Design and inspiration cards calculate against their paired receptor and ligand coordinates. Scratch Coot models
receive a private ligand dictionary and a separately identifiable ligand chain. The native merge retains a mapping
to the source receptor chains. The three detector calls provide hydrogen bonds, salt bridges (4 Å), and XH–π contacts.
The diagram maps ligand atom or ring endpoints to the RDKit depiction and labels receptor partners and distances.
The card cache includes both input hashes, conformer and detector version. The optional NGL-style 3D preference
remains independent of these card calculations.

PASS — on 3PXF, native Coot returned six hydrogen bonds. The depiction mapped all six ligand endpoints among 21 atom
positions. Partners were LYS 33, ASP 145, PHE 146 and waters 374, 473 and 496. The same native procedure returned
empty results on 1ACJ, 1P5E and 3PTB. An empty result describes the selected algorithm and inputs; it does not establish
the absence of physical binding interactions. None of these checks constitutes expert acceptance of the annotations.

### Navigation and host integration

The user requested explicit navigation-arrow checks. PASS — using the actual Preview host, pose transfer
buttons, transfer executor, review card and native adapter with two local reference structures, the down arrow
transferred 3PXF to 3PTB and the up arrow restored 3PXF. Only the destination ligand remained registered after
each transfer. The unavailable direction was disabled at both ends. The review card’s next arrow changed the
design’s six hydrogen bonds to the inspiration’s empty result. Previous restored the six annotations without
changing the displayed 3D ligand. The runtime and UI came from a different local origin than the test page,
exercising the development worker bridge.

The first forward/back check exposed a single-file reader issue. The 3PXF reference has a valid legacy MDL counts
line with a blank version field. The adapter now sends this form through the beta’s coordinate-preserving MOL reader
and has a regression test for it. The browser check passed after a fresh load. An unsuccessful individual load disposes its Gemmi or Coot allocation, depending on how far it got.
Host teardown waits for queued loads, review calculations and native deletion before the provider closes its worker.
The native loader briefly displayed
its missing-UNL-dictionary notification while loading individual files. The batch chemistry check above verified
private dictionary attachment after loading.

The fixture supplied two poses and paired coordinates to existing components. The Django stack was stopped.
Full-project navigation with shared inspirations, maps, pagination and saved snapshots remains a separate
acceptance check. No live project data was edited.

### Stage 4. Verification

| Check | Result | Evidence |
| --- | --- | --- |
| Immutable dependencies | PASS | `corepack yarn install --immutable` on Node 24.18 and Yarn 4.17.1. Existing React-facing peer-range warnings remain. |
| Native batch, detector, queue and navigation tests | PASS | 149 tests across eight focused suites, including a mixed-success batch, removal before publication, an exception after publication, ghost selection prevention, card cancellation, chain remapping and pose transfer. |
| Full in-band Jest run | PASS | 130 suites and 908 tests passed during the migration. The final full run below also includes the additional regression tests. |
| Final Jest suite | PASS | `corepack yarn test --maxWorkers=4 --silent --testTimeout=30000` passed all 917 tests in 131 suites. Coverage includes provider cleanup during pending work and disposal after a failed coordinate read. |
| Production bundle and Django stats | PASS | `corepack yarn build` emitted the split bundles and validated the legacy stats contract. Webpack reported its asset-size and entrypoint-size warnings. |
| Production browser | PASS | A cold load served from the emitted bundle reached “Moorhen ready: 1 molecule, 2 maps” on the proof route, including its slashless URL. The browser error log was empty. |
| Matched native assets | PASS | `corepack yarn verify:moorhen-assets` verified 262 files and 76,158,196 bytes against the installed package. |
| Application and build source lint | PASS | Targeted ESLint with `--quiet` reported zero errors on the changed application and build files. |
| Changed files including historical tests | FAIL | ESLint found 97 test-file errors. The same files at HEAD had 99. The per-file, per-rule comparison found no increase. |
| Django project and snapshot acceptance | NOT RUN | The local development containers were stopped. This run used local reference structures and a cross-origin page for interactive verification. Project-backed maps, shared inspirations, snapshot UI and sustained tab memory are pending. |
| User acceptance | NOT RUN | Awaiting review on a representative target. |

### Recommended manual checks

1. In a Django target, select a large tag and display its ligands. Remove one while the group loads, then clear the
   group. Check the displayed counts, colours, bond widths and removal of every deselected structure.
2. Use the RHS down and up arrows across a page boundary with two poses sharing an inspiration and carrying a
   protein and map. Check that the destination is revealed and focused, its map renders, and the old pose disappears.
3. On a design card, open Interactions, move to an inspiration and back, then restore a snapshot containing that
   selection. Check the member label, contact annotations and 3D orientation on return.

## Follow-up — Preview representation, background and D-button parity (26 November 2026)

The user reported that sidechains resembled ligands, the Dark background initially appeared white, and clicking D
showed no electron density. The reference is the last Moorhen tree before NGL was restored, `da1cbfa2` (parent of
`f696ccbf`), with `moorhen@0.22.7`. The beta package, batch ligand loader and RHS card detector remain in use.

| Stage | Finding and implementation | Verification |
| --- | --- | --- |
| Representation defaults | The historical style mappings and application widths were still present. The beta changed the default atom-to-bond radius ratio from 1 to 2 and bond smoothness from 1 to 2. The adapter restores the base appearance on application-owned molecules before drawing, including batch ligands. Explicit representation options take precedence. The native bond-quality control remains editable after startup. | The live starting scene used ratio 2 for both sidechains and the LHS ligand before the fix. Afterward the sidechain width/ratio was 0.12/1, the LHS ligand 0.20/2 and the RHS ligand 0.11/1. The main protein retained its cartoon representation. |
| Background and renderer | The beta defaulted to a WebGPU overlay on this browser. Fragalysis was controlling and capturing the underlying WebGL scene. Preview now selects the historical WebGL path after native preference restore. The scene guard also handles a late-mounted canvas and reapplies the selected background before repaint. Background-only edits keep the existing camera and lighting settings. | Cold-loaded the Django Preview. Dark painted black. Light painted RGB 237/237/237, then Dark returned to black. The black canvas survived loading density, opening Designs and transferring poses. |
| Electron density | The original D click raised `map.loadToCootFromMapData is not a function`. CCP4 loading now uses the beta static factory and the returned map. The factory hook matches the request UUID so application colours are available before native suggestions run and failed initialisation can release the allocated Coot map. The adapter validates truncated headers before allocation. MTZ files and bytes with specified columns also use their beta static readers. WebGL uses the application's existing sigma conversion and fractional-origin correction. | The same hit's D button created a visible Event wireframe and removed it on the next click. With all three map types enabled, the native buffers contained 121,338 Event and 86,691 2FoFc coordinate values, plus two FoFc buffers with 15,252 values each. |
| Navigation | Checked the normal RHS pose-transfer controls with ligand and protein enabled on a design. | Down transferred v1a to v2a and Up restored v1a. The source design objects disappeared, the destination kept widths 0.11 and 0.12, and Up was disabled again on the first row. |

The browser observations above used the running local Django project through port 8080 with the development
bundle on port 3030. The earlier isolated proof and validation history above describe the preceding stage.

### Additional live checks

- **PASS** — In the hit row, the surface created a `MolecularSurface` buffer and the complex created an
  `allHBonds` buffer. In the protein popover, enabling the artefact chain drew it with width 0.06 and atom-to-bond
  ratio 1. The app’s style-to-Moorhen mapping matches the pre-NGL adapter.
- **PASS** — Restoring an existing light-background snapshot displayed its Event map and RGB 237/237/237.
  Restoring dark-background snapshots displayed black. Switching from project 1 snapshot 1 to snapshot 2 kept
  the same canvas element, removed the old map and left the viewer ready. Dragging the restored scene changed
  its camera quaternion and retained the black background.
- **PASS** — The Review card for v3a moved from the design through both inspirations and back to the design.
  The previous and next buttons disabled at their respective ends, the design’s Moorhen diagram returned, and
  the five registered 3D molecules were unchanged.
- **NOT RUN** — Snapshot creation and updating in Django. The browser used anonymous project access and the
  Update control was disabled. Existing snapshots supplied the restore check. User acceptance of the visual
  comparison and a pixel-by-pixel comparison to the old release are pending.

### Automated checks for the follow-up

| Check | Result and evidence |
| --- | --- |
| Historical native geometry | **PASS** — Fed the same five-atom alanine PDB and dictionary to the actual 0.22.7 and 1.2.0-beta.0 Coot WASM builds. Called each release’s `get_bonds_mesh_instanced` with its native argument list for sidechains, artefacts, RHS and LHS ligands. All four matched in instance counts, atom/bond positions, dimensions and colours to four decimal places, and in mesh vertex and triangle counts. Each produced five atom and eight bond instances. The atom sphere had 32 triangles for the first three styles and 512 for the LHS ligand. This fixture tests geometry rather than a complete scene screenshot. |
| Production and deployment | **PASS** — `corepack yarn build` validated the legacy Django stats. Webpack emitted its two size warnings. `corepack yarn verify:moorhen-assets` matched 262 files and 76,158,196 bytes. The local Django server was returned to its running development bundle after the build check. |
| Complete Jest suite | **PASS** — `corepack yarn test --maxWorkers=4 --silent --testTimeout=30000` passed 921 tests across 131 suites. Includes delayed renderer attachment, background replay, native mesh parameters, explicit saved style overrides, CCP4 and MTZ entry points, map cleanup, pose transfers and snapshot compatibility. |
| Adapter ESLint | **PASS** — `corepack yarn exec eslint --quiet js/viewer/MoorhenViewerAdapter.js` reported no errors. |
| Live warnings | The local project reported unavailable service status. The beta logged a map-weight warning during map initialisation. The requested contours were visible. |

### Recommended manual checks

1. Cold-load a representative target in Dark. Compare its sidechains, artefacts and LHS ligand, rotate, then
   switch Light and Dark. Check that the chosen background appears immediately and the camera stays put.
2. Click D, enable Event, 2FoFc and FoFc in its menu, then click D again. Check that all selected contours
   appear around the hit and disappear together.
3. Move down and up with a design ligand and protein enabled. On a Review card, step to an inspiration and
   back. Finally open a saved snapshot with a different background and confirm its appearance.

## Follow-up — Slender sidechain bonds (27 November 2026)

The user clarified that the reference image specifies sidechain thickness only. Keep the assigned molecule colours,
the existing Moorhen element palette and saved colour schemes. The chosen default is about 46% thinner than the
sidechains in the preceding parity check.

`MoorhenViewerAdapter.loadObject` now gives hit-protein lines an application linewidth of 1.3, down from 2.4.
That produces a native Coot bond radius of 0.065, down from 0.12. The same default applies to LHS and RHS sidechains
and to restored line representations that omit a width. Explicit saved widths and radii still take precedence.
The change uses the existing Moorhen 1.2.0-beta.0 geometry and colour rules.

### Browser checks

| Check | Result |
| --- | --- |
| Fresh target in Dark | **PASS** — Reloaded the Django Preview and inspected the drawn geometry. Sidechains used radius 0.065, the hit ligand used 0.20 and the main protein used its cartoon. The sidechain and ligand meshes both contained the original Moorhen element colours, including RGB 229/0/80 and 64/131/255. |
| RHS navigation | **PASS** — Enabled L and P on v1a. Down displayed v2a and Up returned to v1a. Both destination scenes used radius 0.065 for sidechains, 0.11 for the ligand and the original element palette. Up disabled on the first row. |
| Existing snapshot | **PASS** — Reopened project 3, snapshot 5. Its two hit sidechains used radius 0.065, their respective assigned carbon colours and Moorhen’s light-background element palette. |
| User acceptance | **NOT RUN** — Awaiting the user's visual check. Snapshot writing and layout resizing were outside this width-only check. |

### Automated checks

- **PASS** — `corepack yarn test --maxWorkers=4 --silent --testTimeout=30000` passed 922 tests across 131 suites.
  The adapter and presentation tests cover native bond width, empty or partial saved line definitions, an explicit
  saved width, element colouring and an explicit uniform colour scheme.
- **PASS** — `corepack yarn exec eslint --quiet js/viewer/MoorhenViewerAdapter.js` and `git diff --check`.
- **PASS** — `corepack yarn build` validated the Django bundle stats and reported the two existing Webpack size
  warnings. `corepack yarn verify:moorhen-assets` verified 262 files and 76,158,196 bytes.

### Recommended manual checks

1. Open a target, toggle P beside a visible ligand and rotate the scene to judge the thinner sidechains.
2. In Designs, enable L and P and navigate down and up. Compare the colours and thickness on both poses.

## Follow-up — LHS and RHS Center on target icons (27 November 2026)

Both target icons selected the correct displayed ligand, but the camera stopped near its starting position.
In a live trace, Moorhen's store held the requested hit centre at x = −5.418. During the zoom animation,
`applySceneRanges` updated the clip plane. The native setter notified the camera controller, which copied the
intermediate x = −0.340 back into the store. Moorhen then treated that partial position as its new destination.

`MoorhenViewerAdapter` now suppresses the native camera-to-store copy only during the adapter's synchronous
clip and fog writes. Those setters still update the planes on every required frame. Camera changes from ordinary
input and completed moves still reach the store. The adapter restores the original renderer method on teardown.
The buttons continue to use the existing ligand lookup, native centering and fitted zoom.

### Verification

| Check | Result |
| --- | --- |
| LHS and RHS target icons | **PASS** — Cold-loaded the local Django Preview. Displayed hit x0188a and design v1a, then clicked their target icons alternately. Compared the rendered origin to each ligand's atom centroid and the zoom to its diameter-based fit. Both centres agreed within 0.000001 Å and the zooms were 0.409463 and 0.504594 respectively. |
| Rotation and layout | **PASS** — Opening and closing Designs resized the viewer. Rotated and zoomed the canvas by hand, then clicked the hit target. The hit returned to its fit and the rotated quaternion was preserved within 0.000001 per component. |
| RHS arrows | **PASS** — With design L and P enabled, Down focused v2a at zoom 0.411942. Up returned to v1a at 0.504594 and disabled at the first row. The rendered centres matched both destination ligands. |
| Snapshot restoration | **PASS** — Opened project 1, snapshot 1 and switched to snapshot 2 and back. The same canvas displayed eight, then six, then eight molecules. The stored and rendered cameras agreed, and a DOM observer saw no blocking dialog during the return switch. This historical fixture logged unavailable ligand observations. Snapshot writing was **NOT RUN** with anonymous access. |
| Regression tests | **PASS** — `corepack yarn test:ci --runTestsByPath js/viewer/MoorhenViewerAdapter.test.js js/reducers/ngl/dispatchActions.test.js js/components/preview/molecule/rhsPoseTransferConfig.test.js` passed 112 tests. The added test drives the installed beta camera controller through intermediate zoom frames and checks the destination, manual camera updates and teardown. |
| Full suite and code checks | **PASS** — `corepack yarn test --maxWorkers=4 --silent --testTimeout=30000` passed 923 tests across 131 suites. Adapter ESLint and `git diff --check` passed. |
| Production build and static assets | **PASS** — `corepack yarn build` validated the Django bundle stats and emitted the two existing size warnings. `corepack yarn verify:moorhen-assets` verified all 262 files (76,158,196 bytes). |

### Recommended manual checks

1. Show a hit and a design in different positions. Alternate their target icons and check that each ligand lands in the middle of the viewer.
2. Rotate and zoom away, then click a target again. Check the ligand fit and viewing angle, then try Down and Up in Designs.

User acceptance is pending.

## All-tags L button benchmark (27 November 2026)

The user asked whether the hit navigator's bulk L button sends all selected ligands to
`MoorhenInstance.files.batchLoadLigands`, why hits appear incrementally, and how long the action takes.
The LHS toolbar calls `addLigandsBulk` when adding multiple observations. This publishes every requested ID
to the display queue at once. The display hook admits up to four observations at a time and holds each slot
through coordinate download and native representation readiness. The adapter sends files that become ready
within the same 16 ms window to one native batch call. A native call can therefore contain a single file.
The installed beta's default internal chunk size is 20. At the time of this baseline, the UI path supplied
at most four files per call.

### Reproduction and timing

- Use the local Django Preview with target A71EV2A, select all 24 LHS tags, and keep Display controls closed.
  A fresh target has one ligand displayed. The first click on the partly selected toolbar L clears it.
  With all tags still selected and zero ligands displayed, click L again and confirm the dialog for 930.
- Start the timer at **OK**. This excludes target startup, tag selection and time spent reading the dialog.
  Measure the first rendered queue acknowledgement, the number of files actually passed to each native API
  call, and the final displayed molecules. Check visible native buffers, unique registry names, application
  acknowledgements, pending work and the WebGL context separately.
- Benchmark environment used the development bundle on port 3030 and Django on port 8080, Moorhen 1.2.0-beta.0,
  Chromium 158 on Windows 11, an Intel i7-12700H and an NVIDIA GeForce RTX 3050 Ti Laptop GPU. The backing
  canvas was 880 × 670. These measurements include coordinate loading, conversion, rendering and UI updates.
- For the comparison, start a fresh page for each run, disable the browser HTTP cache, and clear the initially
  displayed ligand. Both runs began with two entries in the application's coordinate cache. In the comparison
  tab only, route each bulk ligand through the adapter's ordinary single-file loader. Keep the same four-slot
  display queue, group button, representations and confirmation. The individual-loader run can still process
  four ligands concurrently.

### Measurements

| Run | First ligand ready | End of load | Batch calls by file count | Visible ligands |
| --- | ---: | ---: | --- | ---: |
| Normal browser caching, bulk L | 1.315 s | 171.812 s to last native API return | 524 single, 185 double, 11 triple (720 calls) | 927/930 |
| HTTP cache disabled, bulk L | 0.725 s | 175.588 s to settled queue | 740 single, 74 double, 13 triple (827 calls) | 927/930 |
| HTTP cache disabled, individual-loader control | 0.819 s | 201.581 s to settled queue | 0 batch calls, 930 individual load attempts | 927/930 |

The first timer's completion condition required 930 successes. Three conversion failures prevented that
condition, so the first end time is the last successful native API return. The second run counted terminal
failures as well as successful acknowledgements. Its next animation frame was at 175.596 s. In both runs all
927 loaded names matched the Fragalysis and native registries, every ligand had a visible buffer, both queues
were idle and the WebGL context was active. **PASS** for native API routing. **FAIL** for displaying all 930.

For x0375a, x0375b and x0375c, the MOL downloads succeeded. After timing, the installed Coot worker returned
a WebAssembly memory access error from `mol_text_to_pdb` on each of the three. This conversion precedes the
public batch call, which reported success for every file it actually received.

The individual loader rejected the same three observations. Its 927 visible ligands also matched both
registries with zero pending work and a live WebGL context. In the cache-disabled comparison the bulk path
saved 25.993 s (12.9% of elapsed time). Of its 827 calls, 89.5% contained one file. The normal-cache run
also produced mostly single-file calls (72.8%). These are end-to-end observations from one local target,
with one run per cache-disabled configuration. The timings include ordinary variation in file readiness.

**Verification scope.** The benchmark instrumentation was temporary and confined to its browser tab.
After both comparisons, the original loader and HTTP caching were restored and the tab was closed.
No application code was changed for this measurement. User acceptance is pending.

To repeat the visual check, clear the initially displayed hit, select all tags, and use the toolbar L.
Time from confirming the count and compare the final number of visible ligands with the requested count.

## Larger bulk L batches (27 November 2026)

The user requested larger native batches and a repeat of the 930-ligand benchmark above. The comparison
uses the same target, all 24 tags, a fresh page, disabled browser HTTP caching and a closed Display controls
drawer. The baseline is the cache-disabled bulk run of 175.588 seconds and 827 calls.

1. Group ready files to match Moorhen's native chunk of 20. Keep the queue bounded through rendering and keep
   the individual ligand path independent. Verify full and partial batches, disposal, failures and queue ordering.
2. Time the live toolbar operation from confirmation to settled queue. Compare the first acknowledgement,
   elapsed time, batch distribution and final visible count. Check each loaded molecule against the app registry.

### Scheduling change

`js/config/viewer.js` set the public call limit to 20 for this trial, matching the installed beta's default chunk size.
The Moorhen bulk display hook admitted up to 40 observations across coordinate fetching, conversion and native
readiness. This let coordinates for the next group arrive while the current group rendered. NGL keeps its
four-slot limit. Individual row toggles and pose transfers continue through their existing loader.

`js/viewer/MoorhenViewerAdapter.js` runs one native batch at a time. When idle it starts a full group
immediately. For a partial group it waits up to 120 ms from the first ready entry while idle, so a small
selection or a final group can finish even when another download stalls. Teardown clears the timer and
rejects queued entries. The existing per-object ordering, per-ligand dictionaries and failure reporting
also apply to these groups.

### 930-ligand comparison

Both columns use the cache-disabled procedure above on A71EV2A. The rerun started with all 24 tags
selected, zero ligands visible, two cached coordinate entries and the same 880 × 670 canvas.
Each column represents one timed run of the actual toolbar and confirmation dialog.

| From confirming 930 ligands | Previous bulk L | Larger batches |
| --- | ---: | ---: |
| First ligand acknowledged as rendered | 0.725 s | 3.997 s |
| Queue settled, including failures | 175.588 s | 114.934 s |
| Next animation frame | 175.596 s | 115.288 s |
| Calls to `files.batchLoadLigands` | 827 | 48 |
| Mean files per call | 1.12 | 19.31 |
| Calls with one file | 740 | 1 |
| Visible ligands / requested | 927 / 930 | 927 / 930 |

The larger batches saved **60.654 seconds (34.5%)** to settlement and used **779 fewer calls (94.2%)**.
The first acknowledgement arrived **3.272 seconds later**. The new distribution was 43 calls of 20,
three of 19, one of nine and one of one. The previous distribution was 740 calls of one, 74 of two and
13 of three. These timings include coordinate loading, Coot conversion, mesh creation and application
updates. They measure this target and workstation.

### Verification

- **PASS — Native batching and visibility.** The native API received 927 files and returned 927 successes.
  All 927 had a visible buffer, a distinct name, a rendered acknowledgement and matching entries in the
  Moorhen and Fragalysis registries. Pending app objects, adapter operations and worker tasks were all
  zero at settlement, and the WebGL context was active.
- **FAIL — All 930 visible.** The same three observations as the baseline, `A71EV2A-x0375a`,
  `A71EV2A-x0375b` and `A71EV2A-x0375c`, failed before the public API call.
- **PASS — Bulk removal and navigation in Django Preview.** Clicking toolbar L again removed all 927
  ligand molecules and registry entries. Two protein molecules remained with zero pending work. The
  individual L button then displayed hit x0188a. In Designs, the Down arrow transferred the active ligand
  from v1a to v2a and Up returned it to v1a. Each transfer settled with only the destination design ligand.
- **PASS — Automated tests.** `corepack yarn test:ci --runTestsByPath js/viewer/MoorhenViewerAdapter.test.js
  js/reducers/ngl/useDisplayLigandLHS.pool.test.js js/reducers/ngl/useDisplayLigandLHS.batched.test.js`
  passed 98 tests. New adapter tests exercise a delayed first native call, groups of 20, 20 and 3, and
  teardown before a partial group starts. `corepack yarn test --maxWorkers=4 --silent --testTimeout=30000`
  passed all 925 tests in 131 suites.
- **PASS — Production bundle and assets.** `corepack yarn build` validated the Django bundle stats with the
  two existing Webpack size warnings. `corepack yarn verify:moorhen-assets` verified 262 files (76,158,196 bytes).
- **PASS — Source checks.** ESLint passed for the changed config and adapter. `git diff --check` passed.
  **FAIL** for ESLint on the complete adapter test file, which reports 68 existing errors outside the two added tests.
- **NOT RUN this time** — Snapshot save/restore, rotation and arbitrary layout resizing. Prior live checks
  for camera and snapshot restoration are recorded above. User acceptance is pending.

### Recommended manual checks

1. Select all 24 A71EV2A hit tags, clear the displayed hit with L, then click L and confirm 930. Check the
   first visible group, the progression through the selection and the final display.
2. Clear the group with L and load one hit by its row button. In Designs, display v1a and use Down and Up
   to check each destination after switching back to individual controls.

## Trial of 40 ligands per call (27 November 2026)

The user requested 40 ligands per public API call. The toolbar now admits two groups of 40 observations
across download and rendering. The adapter still runs one public call at a time and flushes partial groups
on the existing 120 ms timer. Moorhen 1.2.0-beta.0 draws within each call in its default chunks of 20.

1. Increase the call limit in `js/config/viewer.js` and exercise two full groups of 40 plus a partial tail
   in the delayed-native-call adapter test.
2. Repeat the cache-disabled all-tags run on A71EV2A. Compare the public call distribution, first rendered
   ligand, settled queue and visible count against the recorded 20-file run. Check bulk removal afterwards.

### Method

Both 40-file runs used the local Django Preview, a fresh target page, browser HTTP caching disabled,
all 24 LHS tags, the Display controls drawer closed and an 880 × 670 backing canvas. Each timed run began
with two application coordinate-cache entries and zero displayed ligands after clearing the initial hit.
The timer started on the **OK** click for 930 observations. The first-ligand time is the first application
acknowledgement of a rendered ligand. The end time includes all successful and failed queue entries.
The browser counted actual files entering `instance.files.batchLoadLigands` and inspected native buffers
and both object registries at completion.

### Results

| From confirming 930 ligands | Earlier 20-file cap | 40-file cap, run 1 | 40-file cap, run 2 |
| --- | ---: | ---: | ---: |
| First rendered acknowledgement | 3.997 s | 3.930 s | 3.149 s |
| Queue settled | 114.934 s | 60.738 s | 57.430 s |
| Next animation frame | 115.288 s | 60.743 s | 57.471 s |
| Public API calls | 48 | 24 | 24 |
| Mean files per call | 19.31 | 38.63 | 38.63 |
| Visible / requested | 927 / 930 | 927 / 930 | 927 / 930 |

Both 40-file runs had 21 full calls and three partial calls. The partial sizes were 19, 30 and 38
on the first run and 17, 33 and 37 on the repeat. The earlier 20-file run had 43 full calls and five
partial calls. The new runs finished **54.20 s and 57.50 s sooner** than the recorded 20-file run
(**47.2% and 50.0% less elapsed time**). The comparison measures the combined effect of the larger
public calls and the corresponding increase in the download/readiness limit from 40 to 80. Timing
variation is visible even on the same workstation and target.

### Verification

- **PASS — Real native calls and rendered results.** In each run the public API received 927 files,
  returned 927 successes and reported zero failures. All 927 had visible native buffers, distinct names,
  rendered acknowledgements and matching viewer and application entries. The pending app, adapter and
  worker counts all reached zero, and the WebGL context was active.
- **FAIL — Displaying all 930.** Both runs missed the same three observations as the baseline,
  `A71EV2A-x0375a`, `A71EV2A-x0375b` and `A71EV2A-x0375c`, at the coordinate conversion stage.
- **PASS — Bulk removal and navigator arrows.** After the repeat, toolbar L cleared all 927 ligand
  entries from both registries, leaving two protein molecules and zero pending work. A row L reloaded
  hit x0188a. In Designs, Down transferred v1a to v2a and Up returned to v1a. Only the destination
  design ligand remained after each transfer, with zero pending operations.
- **PASS — Focused regression tests.** The adapter, bulk display pool and batched display hook suites
  passed all 98 tests. The adapter test held the first native call open and observed calls of 40, 40 and 3
  across 83 requests. The changed configuration passed ESLint and the changed tracked files passed
  `git diff --check`.
- **PASS — Full suite and production build.** `corepack yarn test --maxWorkers=4 --silent --testTimeout=30000`
  passed all 925 tests in 131 suites. `corepack yarn build` validated the Django bundle stats with the two
  existing Webpack size warnings. `corepack yarn verify:moorhen-assets` verified 262 files (76,158,196 bytes).
- **NOT RUN for this change** — Snapshot restoration, rotation and manual layout resizing. User acceptance is pending.

### Recommended manual checks

1. Select all 24 A71EV2A hit tags, clear the initial hit with L, then press L and confirm 930. Compare how long
   the first group and the full selection take to display.
2. Press L to clear the group, reload one hit using its row L, and check Down and Up with a design ligand active.

## Trial of 80 ligands per call (27 November 2026)

The user requested an 80-ligand cap on each public call and a repeat of the 930-ligand benchmark against 40.
The final 80-file configuration loaded the same 927 ligands in fewer calls. All measured 40-file runs
finished sooner. See the [timings and call counts](#comparison-with-40).

1. Set the cap in `js/config/viewer.js` and verify one active call, two full batches and a partial tail in the
   adapter regression test. First try scaling the existing two-batch pipeline to 160 observations across
   downloading and rendering. The smaller-group timer is 120 ms and Moorhen's internal rendering chunk is 20.
2. Repeat the [40-ligand trial's procedure](#trial-of-40-ligands-per-call-27-november-2026) on two fresh
   target pages. Record actual calls, time to first acknowledgement and settlement, successful visibility,
   failures and final registry counts. Exercise removal and the navigator arrows afterwards.

### Measurement

For each run, open the local Django Preview on A71EV2A with browser HTTP caching disabled and Display
controls closed. Select all 24 LHS tags and clear the default hit using toolbar L. Check for two coordinate
cache entries, zero displayed ligands and an 880 × 670 backing canvas. Click L again and start the timer
at **OK** on the 930-observation dialog. Count the files supplied to each public `batchLoadLigands` call.
Measure the first rendered queue acknowledgement, settlement including failed entries, and the next
animation frame. Compare the two fresh-page runs at each cap.

### Initial trial with 160 in flight

| Measure | 80 per call, run 1 | 80 per call, run 2 |
| --- | ---: | ---: |
| First rendered acknowledgement | 13.082 s | 13.788 s |
| Queue settled | 112.991 s | 129.123 s |
| Next animation frame | 113.003 s | 129.133 s |
| Public calls | 13 | 13 |
| Visible ligands | 920 / 930 | 921 / 930 |

Ten calls in each run carried 80 files. The three partial calls carried 17, 77 and 26 files in the
first run and 17, 77 and 27 in the repeat. All files supplied to the public API loaded, and all loaded
ligands had visible buffers and matching registry entries. Both runs ended with an active WebGL context
and zero pending work. **FAIL** for reproducing the 40-file baseline's 927 visible ligands.

The repeat counted 924 inputs at the adapter batch queue. Three failed at the known conversion step and
921 reached the public API. Six other requested IDs had coordinate and quality cache entries and never
entered the adapter queue. They differed from the seven additional missing IDs in run 1. An empty queue
alone therefore overstates successful completion.

For the next trial, keep the 80-file call cap and restore the 40-file benchmark's in-flight limit of 80
in `js/config/viewer.js`. Separating the two limits allows a direct comparison at the same admission limit.

### Control with 80 in flight

The first rendered acknowledgement was at 7.315 s, settlement at 128.841 s and the next frame at
128.852 s. The 24 public calls contained 17 files nine times, 21 twice, 25 once, 29 once, 55 once,
59 twice and 63 eight times. The adapter received 929 inputs. The three known conversions failed,
and all 926 files passed to Moorhen were visible at completion. The remaining hit, `A71EV2A-x5854a`,
was lost before the adapter. The application reported React's nested-update limit in its Redux store
subscription. **FAIL** for reproducing 927 visible ligands. This run identified the error directly.

To test large calls without losing observations, restore room for two groups of 80 and give React time
to process completions. The adapter publishes completed ligands to application callers in groups of 20
with a browser task between groups, and the bulk display hook uses one shared timer to refill completed
slots. Individual ligands retain their existing path. The per-observation queue owns each request through
readiness and continues to order removal and reload.

The completion-only change reached 925 visible in 127.691 s (first acknowledgement 14.607 s, 13 calls).
Two operations still reported React's nested-update error, including one before the first set of conversion
failures. **FAIL** for retaining all 927 baseline hits. To cover the other end of the operation, group
downloaded coordinates before publishing quality and display state. For a busy bulk pool the hook wakes
up to 20 already-claimed operations together every 16 ms. Waiting selections remain in the Redux intent
queue, and small selections can proceed immediately.

### Comparison with 40

A fresh-page 40-file control ran between the two final 80-file measurements. It used the same coordinate
preparation, publication and refill code as the final runs. Both configurations admitted at most two public
batches' worth of work. The previous 40-file runs used the earlier scheduler.

| Measure | Earlier 40, runs 1 / 2 | Final 80, run 1 | Same-session 40 | Final 80, run 2 |
| --- | ---: | ---: | ---: | ---: |
| Time to first rendered acknowledgement | 3.930 / 3.149 s | 5.076 s | 2.671 s | 3.650 s |
| Time to settled queue | 60.738 / 57.430 s | 138.537 s | 52.568 s | 65.650 s |
| Next animation frame | 60.743 / 57.471 s | 139.300 s | 53.224 s | 66.438 s |
| Public API calls | 24 / 24 | 13 | 25 | 13 |
| Mean files per public call | 38.63 / 38.63 | 71.31 | 37.08 | 71.31 |
| Visible / requested | 927 / 930 both | 927 / 930 | 927 / 930 | 927 / 930 |

Each final 80-file run made ten full calls. The three partial calls carried 1, 49 and 77 files in run 1,
and 20, 29 and 78 files in run 2. The same-session 40-file control made 21 full calls and four partial
calls of 1, 9, 38 and 39 files. Raising the cap saved **12 of 25 public calls** in the same-session
comparison. The two 80-file runs took **85.969 s and 13.082 s longer** to settle than the control.
The 40-file configuration finished sooner in every observed comparison. The large spread between
the two 80-file runs limits any estimate of a typical slowdown. These are end-to-end development
Preview measurements, including downloading, conversion, native rendering and React updates.

### Verification

- **PASS — API routing and displayed results.** Both final 80-file runs admitted all 930 observations.
  The public API received and loaded 927 files per run. All 927 ligands had visible buffers, distinct
  names, rendered acknowledgements and matching viewer and application registry entries. Pending app,
  adapter and worker counts were zero and the WebGL context was active. The same-session 40-file
  control also passed these checks. Neither final 80-file run reported a React nested-update error.
- **FAIL — Displaying all 930.** In all three final measurements, coordinate conversion failed for
  `A71EV2A-x0375a`, `A71EV2A-x0375b` and `A71EV2A-x0375c` before the public API call.
- **PASS — Bulk removal and navigator arrows.** Toolbar L cleared all 927 ligands after the last run.
  Both registries had zero ligands and the two protein molecules remained. Individual L reloaded x0188a.
  In Designs, Down transferred v1a to v2a and Up returned to v1a, with only the destination design ligand
  and zero pending app, adapter or worker operations after each move.
- **PASS — Regression coverage.** The focused adapter, bulk pool and batched display suites passed 99
  tests. The pool test releases 48 downloaded coordinates in groups of 20, 20 and 8 and checks that their
  completions schedule one refill. The adapter test exercises two full calls of 80 and a three-file tail
  and checks that the first 20 application objects can be acknowledged before the remainder.
  `corepack yarn test --maxWorkers=4 --silent --testTimeout=30000` passed all 926 tests in 131 suites.
- **PASS — Build and source checks.** `corepack yarn build` validated the Django stats with the two existing
  Webpack size warnings. `corepack yarn verify:moorhen-assets` verified 262 files (76,158,196 bytes).
  ESLint passed for the changed application code. `git diff --check` passed for the changed tracked files.
- **NOT RUN this time** — Snapshot save/restore, camera rotation and manual layout resizing. User acceptance is pending.

### Recommended manual checks

1. Open A71EV2A, select all 24 LHS tags and clear the default hit. Press L and confirm 930. Compare the
   first visible group and the settled display with the recorded 40-file timings.
2. Clear the loaded ligands with L, display one hit from its row, then use Down and Up with a design ligand active.

## Bulk L default after benchmarking

On 27 November 2026 the user chose 40 ligands per public call and retained the React fix. Setting
`MOORHEN_LIGAND_BATCH_SIZE` to 40 in `js/config/viewer.js` allows up to 80 observations in flight.
Moorhen renders in chunks of 20. Fragalysis prepares coordinates and publishes completions in groups
of up to 20 and uses a shared timer to refill freed slots.

The earlier same-session control used this configuration on all 930 A71EV2A observations. It settled in
52.568 s across 25 public calls. The two 80-file runs took 138.537 s and 65.650 s across 13 calls each.
All three runs displayed 927 ligands. The same three observations failed coordinate conversion before the
public API call. The [comparison table](#comparison-with-40) includes first-ligand and next-frame timings.

**PASS — Regression tests.** `corepack yarn test:ci --runTestsByPath js/viewer/MoorhenViewerAdapter.test.js
js/reducers/ngl/useDisplayLigandLHS.pool.test.js js/reducers/ngl/useDisplayLigandLHS.batched.test.js`
passed all 99 tests. The adapter sent 83 ligands in calls of 40, 40 and 3. The pool test exercised grouped
React updates and a shared refill timer. ESLint passed on the changed configuration, and `git diff --check` passed.

**PASS — Production bundle and assets.** `corepack yarn build` validated the Django bundle stats with the two
existing Webpack size warnings. `corepack yarn verify:moorhen-assets` verified all 262 files (76,158,196 bytes).

**NOT RUN — New browser timing.** The 52.568 s result comes from the earlier live control with the same
cap and React fix. User acceptance is pending.

**Manual check.** On A71EV2A select all 24 hit tags, clear the starting ligand with L and press L again.
Confirm 930, then check that 927 ligands appear. Press L to clear them and verify that the protein remains.

### Stage 3 follow-up. Water-free receptors for design interactions (2026-12-07)

The design member of an Interactions card pairs its ligand with the reference observation's aligned
`apo_desolv_file` and conformer. The resolver uses the explicit reference ID when available and accepts a unique
crystal/site match for older uploads. The card reports an unresolved reference separately from an unavailable
desolvated file. Experimental inspiration members use their own `apo_file`. Designs with a custom uploaded PDB
use that file. Moorhen excludes water residues before calculating design contacts, including for custom PDBs.
The analysis queue and result cache distinguish design calculations from experimental calculations.

- **PASS, automated.** The five focused suites for receptor selection, Review data, card rendering, contact
  jobs and native contact preparation passed all 22 tests. Cases include a missing desolvated file, an ambiguous
  reference, a custom PDB and the same coordinates requested under both water policies.
  The full `corepack yarn test:ci` run passed all 1,001 tests in 138 suites.
- **PASS, live Preview.** In an isolated Edge session on the local Django target, P335 requested the aligned
  `5f3z` file ending in `_delig-desolv.pdb` and completed its calculation. Switching to its experimental
  inspiration `5f41-a` requested `_delig.pdb`. P337 displayed the unresolved-reference message.
  Running the resolver against all 1,000 current API records identified 891 desolvated receptor URLs and
  109 ambiguous references.
- **PASS, build.** The production build and Django bundle-stats validation passed in an isolated copy of the
  working tree. All 262 Moorhen assets verified. Webpack reported its two size warnings. Targeted ESLint
  reported the two existing regex-spacing warnings in `moorhenReviewContacts.js`.

**Manual check for user acceptance.** Open P335 in Design Review and switch from the design to its first
inspiration. Check the two receptor filenames in the Network panel. For P337 in this upload, confirm the
card explains that it cannot identify the reference.

### Main 3D viewer reference files for RHS Protein and Complex (2026-12-08)

The shared object builders resolve a design's `virtual_ref_observation` against the loaded target
observations. Protein reads the reference's aligned `apo_file` so crystal waters are available for
inspection. Complex reads its `apo_desolv_file` and pairs it with the design's ligand. For uploads
without a reference ID, both controls keep the legacy order `apo_file`, `pdb_info`, then
`virtual_pdb_info`. An explicit reference with a missing observation or required file fails before
the viewer queues a render.

- **PASS, automated.** `corepack yarn test:ci --silent` passed all 1,028 tests in 140 suites. New cases
  exercise both file choices, the legacy fallback order, design ligand identity, and missing reference files.
- **PASS, live Preview.** On `mocassin-2026-12-08-A`, both controls for P369 (v23b, observation 437)
  loaded the aligned files for `3vws-b` (observation 314) over HTTP 200. The Protein file contained
  nine water residues. The Complex file contained zero. The ligand supplied to Complex matched P369's
  downloaded MOL file exactly. Both structures rendered and could be removed independently.
- **PASS, viewer controls.** Toggled the LHS hit protein, rotated the camera, and closed and reopened
  the Hits panel with P369's complex visible. The viewer retained the complex across both layout changes.
- **PASS, production build.** Built in an isolated copy to keep the live development bundle available.
  The Django webpack-stats check and all 262 Moorhen asset checks passed. Webpack reported its two size
  warnings. Targeted ESLint reported four pre-existing unused-variable warnings and zero errors.
- **NOT RUN, live snapshot round trip or switch.** The local API exposed zero saved snapshots for this check.

**Manual check for user acceptance.** Search the Design Navigator for `v23b`. Toggle P and C and inspect
the Network requests for the `3vws_A_1004` files ending in `_delig.pdb` and `_delig-desolv.pdb`,
respectively. Toggle C off and confirm P stays visible.

### Preview Clip Near and Clip Far (2026-12-10)

Moorhen 1.2 beta's General scene starts with `doClip: false`. Before the fix, moving either
Fragalysis slider changed the plane positions while the renderer continued drawing the entire
ligand. `MoorhenViewerAdapter.setParameters` now enables native clipping when it applies the
initial clipping settings or receives a changed clip value. A fog or background edit alone
preserves the native clipping switch. Saved snapshots continue to use the existing percentages.

- **PASS, regression test.** The new adapter case failed before the fix and passed afterward.
  It exercises initial defaults, independent near and far edits, and a fog edit with both clip
  values held constant. The adapter, range, host and viewer-boundary suites passed all 95 tests.
- **PASS, live Chrome.** On the local Django Preview for Flavi_NS5_RdRp, hit `3vws-a`, the
  focused ligand stayed visible at both clipping extremes before the fix. After reload, moving
  Clip Near from 0 to 50 cut through the ligand from the front, and 100 hid it. With Clip Near
  at 0, moving Clip Far from 100 to 50 cut through the opposite side, and 0 hid the ligand.
  Restoring 0 near and 100 far displayed the full ligand again. Also exercised rotation,
  opening and closing Designs, the hit sidechain toggle and the `v6a` design ligand toggle.
  The local stack displayed its service-status warning and Moorhen's UNL dictionary warning.
- **PASS, automated.** `corepack yarn test --maxWorkers=3 --silent --testTimeout=30000`
  passed 1,036 tests in 140 suites. `corepack yarn build` passed in an isolated copy, including
  Django bundle-stats validation, with the two existing size warnings. `corepack yarn
  verify:moorhen-assets` verified all 262 assets.
- **NOT RUN, live snapshot round trip or switch.** The local anonymous session had zero saved
  snapshots. User acceptance is pending.

**Manual check for user acceptance.** Reload Preview and open Settings on a visible ligand.
Start at Clip Near 0 and Clip Far 100. Move each slider separately toward 50, then back.
Check that each plane removes a different side and that the full ligand returns.
