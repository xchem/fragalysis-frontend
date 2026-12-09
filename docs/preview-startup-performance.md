# Preview startup performance (2026-11-17)

The full target download and existing list controls are unchanged. No API pagination, snapshot schema, viewer engine,
display queue, initial selection, or canvas lifecycle was changed.

## Changes

- Build temporary observation, tag-membership and compound-identifier indexes once per load. Pose and dataset assembly
  uses these indexes instead of repeatedly scanning the full target. Preserve source ordering, strict ID types,
  duplicate source records, object references and independent result arrays. Keep orphan poses and synthetic RHS poses.
- Compute a tag row's observation membership when its Select hits action is used. Previously every row scanned the
  target during mount and then rendered again to store the result. Memoize the selected-observation array passed to rows
  so unrelated parent updates do not redraw every row.
- Reuse one numeric, case-insensitive locale collator for tag-name sorting.
- Load Plotly through a local Suspense boundary when the Graphs panel mounts. The normal Preview starts with Designs
  closed, so the chart dependency is deferred. A saved layout with Designs open still loads its charts immediately.
  First opening may briefly show “Loading plots…”; the viewer and other panels stay mounted.

## Measurements

Chrome performance counters on the local development Preview recorded about 9.16 seconds of script execution, including React
development instrumentation. Plotly module initialization accounted for approximately 0.47 seconds in a fresh-load
trace even though Designs was closed. The production build now emits the 4.76 MiB chart dependency separately; its main
entry is 6.88 MiB. A live resource check confirmed the chart chunks were requested only after opening Designs.

An isolated Node 24.18.0 benchmark executed the previous and updated target-loading thunks with resolved API fixtures:
80 tags, one identifier and one pose per observation. Figures are medians of five runs after one warmup; emitted action
payloads were compared and were identical.

| Observations | Previous preparation | Updated preparation |
| --- | ---: | ---: |
| 930 | 21.92 ms | 1.89 ms |
| 5,000 | 541.16 ms | 9.36 ms |

These measure data preparation, not total page-load time. The browser baseline used a development bundle and the live
acceptance used the production build, so they do not establish a comparable overall startup speedup.

## Verification

- PASS: full Jest suite, 100 suites / 659 tests, 199.16 seconds. New coverage checks relationship traversal counts,
  ordering, strict IDs, duplicate memberships, independent arrays, orphan and synthetic RHS poses, activity ordering,
  stable tag-row props, current-data selection and deferred chart initialization.
- PASS: production build and backend stats validation, 30.641 seconds; two existing bundle-size warnings.
- PASS: Moorhen payload integrity, 275 assets / 114450225 bytes; targeted ESLint has no errors and existing unused-variable
  warnings only. Whitespace check uses `core.whitespace=cr-at-eol` for the existing tracked CRLF/mixed source files.
- PASS (live Chrome, local Django, A71EV2A / lb18145-1, production bundle): initial ligand/protein display, ligand off/on,
  rotation, tag Select/Unselect hits, Designs opening/closing/reopening, graph chunk loading and panel width resizing.
  The same canvas DOM object survived resizing and Designs toggles. No console errors were recorded. This target has
  no graph datasets, so plotting interactions could not be exercised.
- NOT RUN: authenticated snapshot save/restore, smooth same-project snapshot transitions, incremental snapshot removals,
  draggable layout switching and complete RHS transfer/memory acceptance. Snapshot/viewer/transfer automated coverage
  passes, but it does not replace these interactive checks. No saved snapshots were modified.

## Tooltip initialization pass against the current baseline (2026-11-17)

The baseline for this pass is commit `56738bc9b5b13f5dbecb5ef2157feae8324979f0`, which already includes the preceding
optimizations. Both sides of this comparison include those earlier changes.

- Defer the Markdown body and its style hook until MUI mounts the tooltip content. Closed tooltips still retain MUI's
  existing hover/focus/touch handling, delays, arrow and wrapper styling. Help text, links and path hints keep their
  previous markup and styles.
- Share one pair of window Shift listeners across mounted tooltips and remove them when the last tooltip unmounts.
  Shift presses update engaged tooltips; inactive tooltips avoid a React update. Hover/focus reads the shared modifier
  state, including Shift held before entering a control.
- Define the styled tag-mode switch once so parent updates preserve its DOM identity and keyboard focus.

### Production-browser measurements

Five alternating baseline/candidate pairs were run after warming both builds, in the same in-app Chromium browser at
1280 x 720 on the local Django stack, A71EV2A / lb18145-1. Every run loaded 930 observations, 736 LHS poses, 22 fetch/XHR
resources and three registered viewer objects. Designs remained closed. The baseline production asset was
`main-cdfc157794c118230912.js`; the candidate was `main-34220c6cab13a04365f0.js`. Distinct source hashes and runtime build
markers were checked, and identical temporary timing probes were applied to both. These were actual UI/viewer loads,
not synthetic data-preparation fixtures.

| Metric | Current baseline median (range) | Updated median (range) |
| --- | ---: | ---: |
| Main-thread startup work, network waiting excluded | 2,206 ms (2,043–2,274) | 2,073 ms (2,045–2,112) |
| JavaScript execution within that work | 1,125 ms (1,024–1,133) | 995 ms (976–1,023) |
| UI ready after final fetch/XHR response | 228 ms (224–237) | 229 ms (225–238) |
| Bundle execution to UI ready, including download waits | 7,867 ms (7,396–8,253) | 7,968 ms (7,796–8,146) |

Median main-thread work decreased by approximately 6%; JavaScript execution decreased by approximately 12%. The final
post-download tail was unchanged within variation. The overall wall-clock figures include variable backend/network
waits and do not establish an overall page-load improvement.

Main-thread work is Chrome's `TaskDuration` minus `DevToolsCommandDuration`; it includes JavaScript, layout, style and
other renderer work, while excluding network idle time. This is CPU work, not a reconstructed elapsed time with all
download intervals removed. Readiness required LHS/RHS data loaded, the existing fully-rendered UI marker, acknowledged
display intents, zero pending main-view objects and removal of the blocking modal, followed by a paint opportunity.
The post-data metric measures only the remaining tail, because UI work also occurs while downloads are in progress.

| Pair | Baseline main-thread work | Updated main-thread work |
| --- | ---: | ---: |
| 1 | 2,043 ms | 2,112 ms |
| 2 | 2,206 ms | 2,045 ms |
| 3 | 2,274 ms | 2,103 ms |
| 4 | 2,086 ms | 2,069 ms |
| 5 | 2,207 ms | 2,073 ms |

Raw measurements and probe metadata are in ignored `bundles/preview-benchmark/round2-browser-results.json` for this
workspace. The backend stats were restored to the normal candidate production bundle after testing.

### Validation and remaining caveat

- PASS: 100 Jest suites / 663 tests, 157.324 seconds. Regressions cover deferred content styles, shared listener cleanup,
  avoiding inactive-tooltip updates, Shift held before hover, path hints, Markdown/link overrides, Alt interaction and
  closing transitions. Tag-switch identity and keyboard focus survive observation data updates.
- PASS: production build and backend stats validation, 34.543 seconds, with the two existing bundle-size warnings;
  275 Moorhen assets / 114450225 bytes verified. Targeted ESLint has no errors and the two existing unused imports only.
- PASS (live): normal tooltip hover, Shift-hover path discovery, and Alt entry into tooltip content followed by
  dismissal with the production build. The target and native scene render successfully; no console errors were recorded.
- Existing mismatch with AGENTS.md: `showDebugPathOnly` allows Shift to reveal a path for `disabled: true`, despite the
  guide describing complete suppression. This pass preserves the current implementation; that separate behavior has
  not been changed.

## Anonymous Preview benchmark, 8 December 2026

The local Django stack exposed one public target to signed-out users, Flavi_NS5_RdRp under lb18145-1. The November
target A71EV2A reached the access message before Preview mounted and was excluded. All successful loads below
contained 1,347 observations, 323 LHS poses, two acknowledged initial display commands and three registered objects.

### What the user waits for

These are three first visits in separate Chrome incognito contexts and the normal reload immediately following
each visit. Times start at direct navigation to the target, with HTTP caching enabled and the running development
bundle. Dialog durations measure the title's presence in the DOM, including its exit transition. Scene readiness
requires both data-loaded flags, the LHS list ready, completed display commands, zero pending main-view objects,
the visible Moorhen scene, dismissal of the modal and a frame opportunity.

| Metric | First visit, median (range) | Same-session reload, median (range) |
| --- | ---: | ---: |
| “Data download progress” duration | 5.28 s (4.49–5.40) | 5.94 s (4.49–7.85) |
| “Rendering of UI in progress” duration | 6.33 s (5.95–7.68) | 5.99 s (5.94–6.53) |
| Portion of that dialog overlapping the pose request | 5.19 s (3.74–5.31) | 4.18 s (3.88–4.91) |
| Pose response complete to dialog removal | 2.21 s (1.14–2.37) | 2.11 s (1.04–2.35) |
| Moorhen initialization start to adapter registration | 1.33 s (0.74–1.40) | 1.25 s (0.95–1.44) |
| Navigation to dialog removal | 15.12 s (14.05–15.63) | 14.74 s (12.77–16.39) |
| Navigation to visible, ready scene | 15.91 s (15.40–17.18) | 15.47 s (14.02–17.59) |

Across the six loads, 63–83% of the rendering dialog overlapped the GET to `/api/poses/`. The request carried
about 217 kB including HTTP overhead. Chrome measured 3.81–5.38 s from request sent to first response headers.
The entire request took only 2–12 ms longer. Nearly all of that elapsed time was waiting for a response from the
local stack. Browser timing cannot distinguish database work, Django serialization or proxy queuing.
The earlier `/api/site_observations/` GET carried about 2.21 MB and took 3.73–6.95 s. Reloads still fetched both
endpoints under the application's GET cache policy.

[The target loader](../js/components/preview/tags/redux/dispatchActions.js) awaits the observations, starts the
pose request and returns its promise from inside a `try`. Its `finally` immediately clears `dataAreDownloading`
and sets `dataAreDownloaded`. The outer thunk resolves later, after it has assembled and dispatched the poses.
[The dialog](../js/components/loading/DataDownloadProgressDialog.js) picks the rendering title whenever the
download flag is false and the LHS readiness gate is still open. On the normal route the
[LHS initializer](../js/components/preview/molecule/poseListLHS.js) needs a registered viewer and poses.
The [list](../js/components/preview/molecule/poseList.js) then waits for visible rows to register and report ready,
followed by two animation frames. A further 0.21–0.45 s elapsed between the LHS-ready flag and dialog removal
in these runs.

A separate development CPU profile found a 1.63 s main-thread task during the pose request and a 1.88 s task
immediately after the response. Both spent most sampled time in React render/commit paths, including development
instrumentation. An earlier 1.07 s task included roughly 0.52 s in shader initialization. CPU work overlaps network
waiting, so adding those durations would double-count time.

The same profile recorded 1,546 follow-up activity GETs for RHS review scores after the initial target activity GET.
The [score provider](../js/components/preview/review/ReviewScoreProvider.js) starts this work after RHS data loads.
The [score reader](../js/components/preview/review/reviewDataApi.js) reads per observation and per unique compound,
with up to four requests in progress. The scene was ready at 16.92 s and the last activity response finished at
29.78 s. Using network idle as the startup metric would charge nearly 13 extra seconds to the blocking dialog.

### Request scheduling experiment

In the candidate, the browser started the normal pose GET alongside the observation GET and consumed its result
at the original point in the thunk. Both versions used the real API, existing cache policy, observation/pose joins,
and display queue. For development runs, both variants received the main script through the same browser-level
response override. Times from that comparison belong to its own control. The normal first-visit/reload table above
uses the original asset delivery.

| Fresh incognito development loads | Pair 1 | Pair 2 | Pair 3 | Median |
| --- | ---: | ---: | ---: | ---: |
| Current scheduling, time to scene | 14.87 s | 14.39 s | 14.13 s | 14.39 s |
| Start poses alongside observations | 12.94 s | 12.39 s | 13.12 s | 12.94 s |

The development experiment reduced the median by 1.46 s (10%). Every pair improved. Median rendering-dialog
duration fell from 5.95 s to 4.53 s. The remaining UI work became more visible on the critical path when the data
arrived earlier. Implementation should also keep download and error ownership through the pending pose promise.
Relabeling the interval alone would improve the explanation and leave elapsed startup time unchanged.

A second comparison used the repository's production Webpack configuration and the same Django document, API and
GPU. Only the test contexts used the isolated production build and loopback static server. Within each build the
pair order was current/candidate, candidate/current, current/candidate. Each load used a fresh incognito context.

| Fresh incognito production-build loads | Pair 1 | Pair 2 | Pair 3 | Median |
| --- | ---: | ---: | ---: | ---: |
| Current scheduling, time to scene | 14.44 s | 13.35 s | 13.64 s | 13.64 s |
| Start poses alongside observations | 9.85 s | 9.35 s | 10.63 s | 9.85 s |
| Current scheduling, rendering-dialog duration | 5.78 s | 5.50 s | 6.20 s | 5.78 s |
| Start poses alongside observations, rendering-dialog duration | 2.02 s | 1.90 s | 2.39 s | 2.02 s |

With the current production bundle, 77–80% of the rendering dialog overlapped the pose request. From navigation,
the adapter registered at a median 2.16 s, the dialog switched to rendering at 6.74 s, disappeared at 12.62 s and
the initial scene was ready at 13.64 s. The median time after the pose response until dialog dismissal was 1.26 s.
Overlapping the two requests saved 3.79 s (28%) on median scene readiness. The candidate still issued exactly
one observations GET and one poses GET per load. This is a local result on one target.

### Moorhen initialization and the blocking dialog

The [viewer host](../js/components/moorhenView/MoorhenView.js) starts a 300,000 ms timer on mount. It starts the
Gemmi module and worker bridge, mounts the native container, waits for Coot and user preferences, and registers
the adapter. Registration clears the timer. The later “Preparing view…” interval covers preparing the initial
scene. On all 18 measured successful loads, adapter registration preceded the rendering dialog.

A separate incognito failure test served the same local Moorhen assets from a temporary loopback server and
returned HTTP 503 specifically for both native Coot WASM variants. This isolated the failure to the test page.
Gemmi loaded, all four requests to the 64-bit and 32-bit files had returned 503 by 5.35 s, and both sets of
target data finished loading by 14.05 s. The LHS pose list had its 323 poses, but its initialization flag stayed false because the adapter
never registered. The progress dialog continued to say “Rendering of UI in progress”; the viewer was in an
aria-hidden background container while that modal was open. At 304.66 s from navigation, viewer telemetry reported
`phase: timeout`, 300.006 s after initialization started. The viewer badge changed to the timeout error and the
blocking dialog still said “Rendering of UI in progress.” This reproduces a way the two symptoms can occur
together. Identifying the cause of an individual intermittent timeout requires evidence from that load.

The measured changes point to three frontend improvements. Start observations and poses together, keep download
progress active through pose receipt, and expose worker startup or failure in the blocking dialog when the LHS
is waiting for the adapter. Reporting the failed native dependency as soon as both variants fail would give
the user an actionable error several minutes earlier in this failure case.

### Measurement and verification

- **PASS, live browser.** Chrome 148.0.7778.168, top-level headless window, 1440 × 900, hardware WebGL on an NVIDIA
  GeForce RTX 3050 Ti, local Django on port 8080. The probe checked the signed-out Django identity and document
  isolation in every measured load. The development entry was `main-3276ba3fc31bf43084fe.js` and the production
  entry built from commit `dddd7c9e` was `main-a76f68abc77a0a11bd62.js`. Three incognito contexts supplied the
  ordinary cold/reload pairs, followed by separate fresh contexts for the scheduling comparisons. Server/database
  caches were allowed to warm. The production timings describe the local stack.
- **PASS, build and assets.** Isolated production Webpack build in 58.3 s with the two existing size warnings.
  `corepack yarn verify:moorhen-assets` verified 262 files / 76,158,196 bytes. The active development server
  continued to serve its original bundle throughout. No application or backend source changes were made.
- The probe observed dialog text, selected Redux transitions, viewer telemetry, long tasks and Chrome network
  timings. One additional run sampled the CPU and continued recording activity requests after the scene became
  usable. Existing dictionary 404s and a COEP-blocked external JSME script also occurred on successful loads.
  The repeated dialog measurements are DOM observations rather than frame-by-frame recordings of the screen.
- Raw run JSON, CPU profile and probes are local to this checkout under
  `bundles/preview-benchmark/2026-12-08/`. `python bundles/preview-benchmark/2026-12-08/report.py` summarizes
  the ordinary cold/reload runs. `p1`–`p3` are production controls, `pov1`–`pov3` are the corresponding candidates.
- **NOT RUN.** Deployed-site measurements and user acceptance. The previous A71EV2A benchmark used different data
  and a different revision. Its results cannot establish a regression on Flavi_NS5_RdRp.

## Implemented Preview startup changes, 8 December 2026

The requested changes were to load observations and poses concurrently, identify the downloading, viewer startup
and UI rendering phases, surface Moorhen failures promptly, and rerun the signed-out benchmark above.

1. **Target loading.** The [target thunk](../js/components/preview/tags/redux/dispatchActions.js) starts both
   requests together after tag categories arrive. It joins the results before publishing observations and poses
   in the original order. Once both responses arrive, it clears the network flag and yields one event-loop turn
   so React can update the dialog before the list work. Readiness still requires successful data preparation.
   Either rejection reaches the download error handler. The caller marks LHS data loaded and enables RHS loading on success.
2. **Progress and startup errors.** The [dialog](../js/components/loading/DataDownloadProgressDialog.js) reports
   downloading while the target request is outstanding. When both loading and Moorhen startup are in progress,
   the download dialog describes both. If the data arrive first, it shows “Starting Moorhen” until the main adapter
   registers. “Rendering UI” then follows the existing visible-row readiness check. Design data can load in the
   background, and the original dialog dismissal conditions still apply on successful loads.
3. **Native failure reporting.** The installed Moorhen beta invokes its instance's asynchronous `startInstance`
   method from a passive effect and drops the promise. The [main host](../js/components/moorhenView/MoorhenView.js)
   now observes that instance's original promise, restores its method on teardown and ignores late rejections
   after unmount. Its error path covers native Coot startup after the runtime has exhausted its fallback. A viewer
   error boundary also reports lazy chunk or React rendering failures. The blocking dialog presents the error and a
   Reload Preview action, including during a data download. The five-minute watchdog still covers silent hangs.
   Startup errors live in the mounted Preview, outside saved Redux state.

### Anonymous Preview benchmark after implementation

The local Django target Flavi_NS5_RdRp/lb18145-1 was opened signed out in Chrome using the same real API and
hardware WebGL as the original benchmark. Three pairs of first visits used a fresh incognito context for each load,
alternating which production build ran first. The previous build was `main-a76f68abc77a0a11bd62.js` and the
implemented build was `main-331ff8efce7f6ec61670.js`. Server and database caches were allowed to warm.

| Production build, fresh incognito | Before, median (range) | After, median (range) |
| --- | ---: | ---: |
| Navigation to visible, usable scene | 15.80 s (14.26–17.76) | 9.45 s (9.12–10.39) |
| Navigation to dialog dismissal | 14.32 s (13.42–16.91) | 8.59 s (8.27–9.50) |
| Time showing the rendering title | 6.33 s (5.37–9.73) | 0.93 s (0.90–1.13) |
| Time showing the download title | 5.89 s (5.80–7.10) | 6.21 s (5.58–6.25) |
| Gap between starting the observations and poses GETs | 4.92 s (4.14–4.95) | 1 ms (0–1) |
| Moorhen initialization to adapter registration | 0.74 s (0.73–0.79) | 0.70 s (0.68–0.76) |

All three pairs improved, with a 6.35 s (40%) decrease in median time to the usable scene. Each page issued one
GET to each endpoint. In the previous build, the pose GET was pending for 86–90% of the rendering title's time.
In the updated build, the title switched to “Rendering UI” 7–11 ms after the last of the two responses completed.
The pose GET still took 4.62–4.81 s, almost all of it waiting for response headers. The browser cannot attribute
that time to a particular part of the backend. Moorhen started during the download on all ordinary loads.
The durations above measure dialog text in the DOM and include the exit transition.

Three additional fresh incognito visits and their immediate reloads used the running development bundle
(`main-af8ea2f2c47876a6d7ed.js`). The median scene times were **12.32 s** for a first visit and **10.88 s** for
a reload. The median rendering-title durations were 2.05 s and 2.08 s respectively. All twelve timed loads
finished with 1,347 observations, 323 LHS poses, both initial display commands acknowledged, three registered
objects, zero pending objects and a visible scene after dialog dismissal. No uncaught exceptions were recorded.
Raw timings and the local summarizer are under `bundles/preview-benchmark/2026-12-08/implemented/`.

### Failure and fallback checks

- **PASS, both Coot WASM variants unavailable.** The same browser-local 503 test brought up “Moorhen viewer failed”
  at 4.00 s from navigation, while target data were still downloading. The last 503 arrived at 3.97 s. The dialog
  showed the CootInitialize exception 35 ms later, with a Reload Preview action. The prior version still displayed
  its rendering dialog after its 300 s initialization watchdog fired.
- **PASS, recoverable Coot failure.** Returning 503 for just the 64-bit WASM allowed the 32-bit WASM to load
  successfully. The viewer registered, both initial display commands completed, and no failure dialog appeared.
- **PASS, slow successful worker.** With a 12 s delay on the native WASM response, the dialog switched from
  “Downloading data” to “Starting Moorhen” at 11.03 s, then to “Rendering UI” at 18.47 s. The scene became visible
  at 20.53 s.
- **PASS, retry after restoring assets.** A separate run blocked both WASM variants, restored normal responses
  and clicked **Reload Preview** in the failure dialog. Chrome recorded a reload on the same target. The signed-out
  scene was ready in 11.33 s, with both display commands complete and three registered objects. All fault, delay
  and recovery runs are excluded from the timing comparison.

### Automated verification

- **PASS.** `corepack yarn test:ci` ran all 139 suites / 1,015 tests in 346.7 s before the final timing adjustment.
  The first production trace showed the title changing 0.57 s after the pose response, during a 0.58 s main-thread
  task. After moving the download-to-render handoff ahead of that work, a focused rerun of the target thunk, dialog,
  viewer host/selection/worker bridge, snapshot actions/shapes and viewer boundary passed 8 suites / 41 tests.
  New coverage holds either request pending, rejects the pose request, checks phase and error precedence, checks
  same-project dialog suppression, isolates a failed lazy import, and rejects native startup before and after unmount.
- **PASS.** `corepack yarn build` completed in a separate build directory against the installed dependencies.
  The final Webpack build compiled in 45.9 s with the two existing size warnings. The Django stats validator passed.
  `corepack yarn verify:moorhen-assets` verified 262 files / 76,158,196 bytes. SHA-256 checks confirmed the
  five application source files in the build matched the working tree. Targeted ESLint found zero errors
  and 11 existing unused-variable warnings.
- **PASS, live interaction.** In a separate signed-out visit, the Hits and Designs buttons each toggled their
  panel and returned it to its original state. Resizing the window changed the canvas from 864 × 752 to 704 × 617.
  Two pointer drags changed the native camera quaternion. The page retained the same canvas and a single main
  adapter registration, and the startup dialog was closed after the interactions.
- **Local setup recovery.** A staging file move followed a dependency junction. All 23,081 affected files were
  restored to the working tree's `node_modules` and individually compared by SHA-256 with their originals.
  `corepack yarn install --immutable` passed. The existing development server served the updated bundle.
- **NOT RUN.** Deployed-site timing, authenticated snapshot save/restore, incremental snapshot removal, and
  camera restoration across an interactive same-project switch. The benchmark used a signed-out public target.
  The snapshot regression suites passed. User acceptance is pending.

### Suggested acceptance checks

1. Open Flavi_NS5_RdRp/lb18145-1 while signed out. The dialog should name the target download, mention Moorhen
   while it starts, and show “Rendering UI” briefly before the initial ligand and protein appear.
2. With a slower connection to the viewer assets, watch for “Starting Moorhen” after the target download finishes.
   If both Coot WASM variants fail, the dialog should show the viewer error. Restore the assets and select
   **Reload Preview** to return to the target.

## Detecting the 32-bit Moorhen runtime

The requested warning is for scientists who display large ligand selections. Moorhen 1.2.0-beta.0 includes a
read-only Coot command, `is64bit`, which calls the loaded native module. The package uses the same command in
its About panel. The shipped 32-bit Coot build caps its linear memory at 2 GiB and the 64-bit build at 8 GiB.
These limits apply to the Coot worker's memory. The browser also allocates memory for JavaScript, Gemmi and
graphics resources.

The [main viewer](../js/components/moorhenView/MoorhenView.js) queries its own command centre once after adapter
registration. A completed boolean reply identifies the active Coot build, including when a 64-bit-capable browser
has fallen back to 32-bit. A confirmed 32-bit session displays a persistent warning above the viewer status and
keeps pointer input available for rotating and selecting structures. The viewer element exposes
`data-coot-runtime-bits` as `32` or `64` after confirmation. The query runs outside the startup readiness gate
and command history. A failed or unrecognized reply leaves the architecture unknown.

### Verification

- **PASS, unit tests.** The host tests exercised a delayed 32-bit reply across layout moves, a 64-bit reply,
  an unsuccessful command and a missing result. The eight focused suites, including the host, worker bridge,
  adapter, viewer boundary, loading dialog and snapshot regressions, passed all 121 tests. Targeted ESLint
  reported no errors or warnings.
- **PASS, build and assets.** The production Webpack configuration compiled in 28.8 s with the two existing size
  warnings. Bundle output and Django stats were directed to an isolated directory. The stats validator passed
  and `corepack yarn verify:moorhen-assets` verified all 262 assets.
- **PASS, signed-out Preview.** On Flavi_NS5_RdRp, the normal production build reported 64 with no warning. A
  second session received HTTP 503 for just `moorhen64.wasm`. The real 32-bit Coot worker started with 64-bit
  Gemmi, the viewer reported 32, and the warning was visible above the ready badge with pointer events disabled.
  Both sessions completed the two initial display commands with three registered objects. A third session
  blocked both Coot binaries and showed the existing startup failure in place of a memory warning.
  The local browser records and screenshot are under `bundles/preview-benchmark/2026-12-08/runtime-warning/`.
- **NOT RUN.** Deployed-site measurements and user acceptance. The warning reports the build's memory ceiling.
  These checks did not attempt to exhaust it.

**Manual check.** In an incognito session, block only `*/moorhen64.wasm` in DevTools request blocking and reload
the public target. Once the scene appears, check that the 32-bit warning is still visible in the lower-left
corner and rotate the scene. Clear the block and reload on a memory64-capable browser. The startup badge
should disappear once the scene appears.

### Preview startup badge, 9 December 2026

The main Preview now removes its startup badge when the adapter is ready and the initial scene is visible.
Startup errors and the 32-bit memory warning still appear. The viewer host exposes the adapter state through
`data-moorhen-adapter-status` after the badge disappears.

- **PASS, automated.** All six tests in `MoorhenView.test.js` passed, including startup failure, deferred
  presentation and the 32-bit warning after scene reveal. Targeted ESLint passed. The isolated production build
  and Django stats check passed with the two existing bundle-size warnings. All 262 Moorhen assets verified.
- **PASS, local Chrome.** On Flavi_NS5_RdRp/lb18145-1, the 64-bit Preview showed “Starting Moorhen runtimes...”
  followed by “Preparing view...”. The canvas was present with no status badge after the scene became visible.
  The first visit encountered aborted tag and snapshot requests. A fresh visit completed the transition.
- **NOT RUN, user acceptance.** Reload the target and watch the lower-left corner from startup until the scene appears.

## Deployed anonymous Preview and Design Review, 8 December 2026

The reported target was [Flavi_NS5_RdRp/lb18145-1 on the Tibor development stack](https://fragalysis-tibor-default.xchem-dev.diamond.ac.uk/viewer/react/preview/target/Flavi_NS5_RdRp/tas/lb18145-1).
Chrome 148 used fresh incognito contexts and the normal browser cache without artificial network throttling.
The deployed production entry was `main-cde9476789db5b244eb6.js`. All deployment interactions were reads.

### First visit

The first ordinary visit reproduced the problem. The document arrived, but Preview had no interface while Chrome
received the 7.17 MB main JavaScript file. That request took 150.43 s. Chrome's request timing recorded 0.13 s
from sending it to the first response headers. A separate command-line GET received 1.57 MB in 35.0 s before
its measurement limit, about 45 kB/s. The observed transfer rate describes this client and route.

At 161.19 s from navigation the browser requested the shared viewer chunk `744-c2639206fe268bfb7758.js`.
At 281.22 s the blocking dialog reported “Loading chunk 744 failed” with a timeout. The 120 s chunk loader
expired before the browser had the code to start native Moorhen. The download dialog was still waiting for target
data when the error appeared. The page never reached a usable scene on this visit. A previous local benchmark
on the same target recorded a median 9.45 s to a usable scene with the preceding production build.

| Static asset | Size on the deployed server | Local gzip size, level 6 |
| --- | ---: | ---: |
| Main JavaScript | 7.17 MB | 2.26 MB |
| Shared viewer chunk 744 | 3.75 MB | 0.97 MB |
| 64-bit Coot WASM | 19.35 MB | 6.40 MB |
| 64-bit Gemmi WASM | 1.99 MB | 0.63 MB |

The deployed main script arrived without HTTP content encoding. Header checks for the native binaries also
returned their full sizes despite advertising Brotli and gzip support. The local compression comparison used the
matching build and installed native assets. A deployed timing with compression enabled is still needed. The static
server supplied ETags and last-modified timestamps without explicit freshness on the sampled files.
At the first visit's main-script transfer rate, an uncached 19.35 MB Coot binary would take roughly seven
minutes. This is a bandwidth estimate. The failed cold visit stopped earlier, during JavaScript loading.

A second fresh anonymous visit encountered a different failure. The main script started returning HTTP 200 but
Chrome ultimately reported `net::ERR_CONNECTION_RESET` 217.63 s into the request. At 269.58 s the document
reported itself complete, its body contained no visible text and the viewer had never mounted. In this case the
React error dialog itself cannot run. A normal reload in that same incognito context downloaded the main script
in 198.38 s, then failed on the same viewer chunk about 326 s after the reload.

A second normal reload in that context reused the main script (HTTP 304 in 0.45 s) and the shared viewer
chunk. This time native Moorhen started. The 1.99 MB Gemmi binary took 70.8 s to download. The 19.35 MB
64-bit Coot binary started about 133 s after navigation. It had returned HTTP 200 and was still downloading
when the five-minute Moorhen initialization watchdog fired, **343.3 s after the reload**. The observations
and poses requests also had response headers without a completed transfer at that point. Across these visits,
a refresh could move the failure to a later stage as more scripts became available in the browser cache.

### Separating target API time from asset delivery

In a diagnostic browser session, the HTML, target API, ligand coordinates and third-party resources still came
from their original servers. Browser request interception supplied this build's Fragalysis JavaScript and
Moorhen assets from the local checkout. The deployed page, origin and Coot worker isolation policy were
preserved. One preliminary replay omitted the worker response's embedder policy, so Chrome blocked that worker;
it was discarded and repeated with the deployed policy. Only the corrected replay is reported below.

Even with the static assets available locally, the deployed target took 107.51 s to its first usable scene.
The Moorhen adapter registered in 1.05 s. The observations and poses requests both started 29.12 s after
navigation. Observations took 63.5 s for 2.43 MB, including 8.29 s to first headers. Poses took 68.7 s for
0.22 MB, including 63.56 s to first headers. Both arrived without HTTP compression. Browser timings can locate
the delay before or after response headers. They cannot distinguish database work, application serialization,
ingress queuing or transport contention before those headers reach the browser.

### Design Review scores

Opening Review at 109.48 s showed “Loading scores…” until 292.59 s, a wait of **183.1 s**. The first score
requests had already started before Review opened. The deployed API served **1,000 observation GETs and 546
compound GETs**, all with HTTP 200, transferring 7.57 MB in total. The first started at 106.74 s and the last
finished at 292.07 s. Median individual request duration was 427 ms, of which 368 ms elapsed waiting for the
first headers. The [reader](../js/components/preview/review/reviewDataApi.js) runs four requests concurrently
and publishes the complete set at the end. Ten options then became available in the header score selector.
The earlier local network profile also issued 1,546 follow-up GETs for this target.

A separate signed-out browser experiment used the existing property-name filter. It fetched the target's
22 property definitions in one request and read each distinct name, using the same four-request concurrency and no-cache
policy. That reduced the read to **23 requests total** and returned 17,378 records. It still took **177.8 s**
and downloaded **6.69 MB of uncompressed JSON**. Gzipping those actual response bodies in the browser produced
**0.284 MB** combined. This experiment measured grouping by property name, including JSON parsing and the
compression measurement. It did not change the live UI or measure server-side gzip performance. There were
no foreign-target properties in those responses on this deployment. Two observation-level record-ID sets
matched the ordinary reader. Their individual reads returned 18 scores each in 0.38 s and 0.14 s, illustrating
the opportunity to prioritize visible cards. This fixture had no compound-level rows to validate. A generally deployable
reader still needs target scope, permission checks and full score compatibility.

### 3D cards v2a and v3a

The same session opened the two cards pictured while scores were still loading. Instrumentation recorded frame
creation, the real adapter callback, each native ligand load and completion of the camera fit. All five design
and inspiration coordinate requests still went to the deployed media endpoint.

| From selecting 3D on both cards | v2a / P337 | v3a / P338 |
| --- | ---: | ---: |
| Card's own native viewer ready | 2.09 s | 2.77 s |
| Ligands visible, camera fitted, controls available | **5.79 s** | **7.76 s** |
| Design and inspiration files | 2 | 3 |

As a separate cold-asset check, a fresh signed-out Chrome context ran the production frame entry for v2a in
a minimal same-origin HTML shell. The frame, all its scripts, and its dependencies used the deployed URLs.
The entry script arrived. Then the shared 3.75 MB chunk 744 timed out after 120 s. The frame reported the
failure 121.16 s after opening, before it could request a ligand. This reproduces a card-level failure without
the main Preview or the score reader running in that page.

In the [card UI](../js/components/preview/review/Review3DImage.js) the same “Loading 3D ligands…” text covers
waiting for a startup slot, loading the frame bundle, initializing its independent Moorhen runtime, fetching
coordinates, building representations and fitting the camera. Two visible cards may start at once. The
five-minute card watchdog starts when a slot is granted. The [frame host](../js/components/moorhenView/card/mountCardViewer.js)
also lacks the main Preview's observer for a rejected native `startInstance()` promise. That can leave a
native failure waiting for the card watchdog. The error observed in the cold-asset check was a JavaScript chunk
timeout.

### Changes indicated by the traces

1. Enable compressed delivery of large JavaScript and WASM assets on the deployment and check JSON API
   compression. Preserve WASM MIME type and isolation headers. Give content-hashed bundles explicit long-lived
   caching. Moorhen's stable filenames need a versioned URL or revalidation when the pinned package changes.
   Verify with a cold anonymous navigation and a reload over the affected route. The Django shell could also
   display a load failure and retry action if its main script fails before React starts.
2. Reduce the score response volume and round trips together. Both request patterns took about three minutes
   on this route. A compact, paginated, permission-filtered API read scoped to the
   target and covering observation and compound scores would remove the per-ID requests. Preserve computed-set
   and upload provenance, target property filtering, and legacy score sources. Expose pending scores on the
   cards while loading, and prioritize the selected metric or visible cards when full-grid sorting permits it.
3. Give 3D cards separate statuses for waiting for a slot, starting the viewer, and loading ligands. Forward
   terminal native startup failures to the existing Retry action. Fetch the small design and inspiration files
   during viewer startup while preserving cancellation and native load order. Each visible 3D card owns its
   own frame, worker and WebGL state. Prior [local measurements](design-review-3d-card-plan.md) also found
   significant browser memory use per card. Increasing concurrent viewer startups would require separate memory
   and responsiveness measurements.

The browser traces are local under `bundles/preview-benchmark/2026-12-08/deployed-review/`. These single-run
diagnostics used one client. Some independent runs overlapped on that connection. They establish the observed
failure stages and request volumes, and do not estimate the failure rate across scientists' workstations.
The local Django service was offline for this investigation. Local comparisons refer to the earlier recorded
benchmarks. No backend logs or deployment configuration were available to attribute the slow responses to a
specific server component.

## Follow-up implementation and anonymous recheck, 8 December 2026

The user requested early scores on visible Design Review cards, separate 3D loading stages, immediate native
failure feedback, roughly tenfold longer timeouts, compression guidance for Tibor and another signed-out
benchmark. Changes are confined to the frontend. The existing per-observation and per-compound API queries
remain the source of scores. A compact backend score endpoint is deferred.

1. **Visible scores.** The virtual grid reports the observation IDs in the actual viewport on opening, scrolling,
   resizing and reordering. The existing four readers prioritize their observation and compound requests, share
   requests for common compounds and finish pagination. A card publishes once both reads and the target's
   property definitions are complete. Briefly coalesced updates retain already published cards. Background
   completion enables score sorting for the full Review and RHS navigator, including a restored score sort.
   The reader retains completed visible scores on a later failure and exposes Retry. Test by opening Review,
   scrolling to a distant row while scores are pending, and sorting on a metric after all rows arrive.
2. **3D card startup and timeouts.** After a visible card acquires one of the two startup slots, it fetches
   coordinates while its frame downloads the viewer and starts Moorhen. It then imports the prepared coordinates
   in scene order, applies visibility and fits or restores the camera. The overlay names each stage, including
   simultaneous downloads. A design download or terminal native error reaches Retry immediately. Main and card
   viewer startup limits are 50 minutes, previously five. Production and development Webpack chunk limits are
   20 minutes, previously two. Test by opening three cards in 3D, withdrawing the queued card, then retrying
   a failed frame and rotating a loaded one. User acceptance is pending.
3. **Deployment and measurement.** Recheck the public signed-out route and separate the deployed frontend from
   runs using the new production bundle against live target data. Record which assets came from Tibor in each
   case. Deploying the new frontend and changing nginx are platform operations.

### Verification

The route, target, browser settings and read-only procedure matched the earlier benchmark. Chrome used a
fresh incognito context for each run. These single-client measurements overlap in part and include ordinary
network and machine load. The production frontend on Tibor was still `cde9476789db5b244eb6`.

| Browser check | Result |
| --- | --- |
| Unmodified Tibor, cold anonymous navigation | **FAIL.** The 7.17 MB main script took 226.7 s. Webpack reported the shared viewer chunk 744 timeout at 373.7 s (6m 14s) from navigation. The viewer had not mounted. |
| Revised frontend, cold viewer assets from Tibor | **PASS, 25m 27s to usable without refreshing.** Only the changed main and viewer-host JavaScript were supplied locally. The deployed shared chunk took 133.4 s and completed beyond the old 120 s limit. Gemmi WASM took 75.8 s. The observations and poses requests took 312.0 s and 330.9 s. Coot's 19.35 MB 64-bit WASM returned HTTP 200 but its first two transfers reset after 403.1 s and 277.2 s. The third request for the same binary completed in 574.4 s. Native startup to adapter registration took 22m 33s, beyond the former five-minute limit. Chrome then showed “Rendering UI” for under one second. |
| Revised frontend, local static assets with the real Tibor document, APIs and ligand files | **PASS.** First usable Preview scene at 146.2 s. After cards appeared, v1a and v1b displayed numeric scores at 1.47 s, v2a and v3a at 2.43 s and v3b at 3.05 s. The selector offered ten metrics. Full score sorting became available at 246.8 s after cards appeared. The 1,000 observation and 546 compound responses all returned HTTP 200. The earlier baseline waited 183.1 s to publish any fetched scores. |
| Two simultaneous 3D cards in that run | **PASS.** The two card scenes completed 9.57 s and 10.68 s after the 3D selections. The DOM trace showed viewer-code download, overlapping Moorhen startup and coordinate downloads, and ligand rendering. The earlier local-static control finished these cards in 5.79 s and 7.76 s. These runs establish the staging and early fetch behavior. They do not establish a reduction in total 3D time. |
| Final production frontend, scroll during background loading | **PASS.** Fresh signed-out context, local static assets, all target and coordinate responses from Tibor. Preview was usable at 139.1 s. The first five visible scores arrived in 0.88–2.52 s after the cards appeared. The two pictured 3D cards finished in 5.27 s and 6.91 s from selection. After scrolling 68% down the grid, all five newly visible cards (v340a through v342b) had numeric scores within 2.42 s of scrolling. Full-grid score sorting was still pending. |
| Final production card, real native failure and retry | **PASS.** A loopback server deliberately dropped the card's Coot data archive request. The frame reported “Moorhen failed to start. Failed to fetch” 0.25 s after native startup began. After restoring the file, a fresh frame reached native readiness in 3.08 s from reopening. Jest separately exercised the Retry button and cancellation of obsolete callbacks. |

The initial revised-browser run used build `ad9437477fb8fdbf1a27`. The final build
(`90bf3e38052eaba5c476`) also excludes grid gaps from score priority and names Moorhen in the native error.
Local raw traces are in `bundles/preview-benchmark/2026-12-08/deployed-review/`. The
[Tibor compression instructions](moorhen-static-deployment.md#response-compression-on-the-tibor-development-stack)
identify the nginx settings and public GET checks.

**Build and checks.** The final production build and Django bundle-stats validator passed with the two
existing Webpack size warnings. The asset integrity check verified 262 Moorhen files (76,158,196 bytes).
Targeted ESLint on the changed score and card implementation passed after capturing the viewport subscription
owner in the effect. The focused run encountered two five-second Jest timeouts in shared-filter tests while
browser runs were active. The broader run used a 30-second test timeout. One existing UI assertion expected
“No scores available” immediately on mount. It was updated to check “Loading scores…” first and the empty
result after the read settles. The corrected controller suite passed all 36 tests. The final complete run
(`corepack yarn test:ci --testTimeout=30000`) passed all 1,020 tests in 139 suites in 242.8 s.

**Recommended manual check after rollout.** Open the target in a fresh signed-out window, show Designs and
Review, scroll several screens while scores load, and switch three visible cards to 3D. Check a restored
score sort after the background read finishes. User acceptance and a public test of the deployed changes
and compression remain pending.

## Cold Preview visits on public staging and production, 8 December 2026

These measurements start at direct navigation to a public target's Preview page. Each visit used a new
Chrome 148 process, a fresh profile and a private browser context on the same machine. The page reported
an anonymous user. Runs were sequential, with ordinary browser caching during the visit, no refresh,
no artificial throttling and all assets and API responses served by the deployed sites. Server, proxy
and operating-system caches were outside the benchmark's control.

| Target | Public staging project | Production project | Available observations / poses on staging and production |
| --- | --- | --- | --- |
| Flavi_NS5_RdRp | [lb32627-71](https://fragalysis.xchem.diamond.ac.uk/viewer/react/preview/target/Flavi_NS5_RdRp/tas/lb32627-71) | [lb42888-6](https://fragalysis.diamond.ac.uk/viewer/react/preview/target/Flavi_NS5_RdRp/tas/lb42888-6) | 1,799 / 328 on staging and 347 / 345 on production |
| CHIKV_Mac | [lb32633-6](https://fragalysis.xchem.diamond.ac.uk/viewer/react/preview/target/CHIKV_Mac/tas/lb32633-6) | [lb32633-6](https://fragalysis.diamond.ac.uk/viewer/react/preview/target/CHIKV_Mac/tas/lb32633-6) | 514 / 236 on each |

Counts are from the anonymous, target-filtered observations and poses APIs. CHIKV_Mac controls for the
different Flavi projects. The staging main bundle was `5de7a789934a3b196391` and the production main
bundle was `f8054c1e107cce957044`.

The browser's viewer-selection event identified **Moorhen on staging** and **NGL on production**.
A usable scene required the target lists to be ready, a visible viewer, the initial display commands
acknowledged, viewer objects registered, zero pending objects and the blocking dialog dismissed.
The benchmark saved a screenshot at the end of each visit. First content means Chrome's first
contentful paint. All times below are elapsed from navigation unless described as durations.

| Deployment | Target and visit | First content | First usable 3D scene or terminal failure |
| --- | --- | ---: | --- |
| Staging | Flavi_NS5_RdRp 1 | 3m 34s | FAIL at 5m 40s, chunk `744` timed out |
| Staging | Flavi_NS5_RdRp 2 | 3m 45s | FAIL at 5m 46s, chunk `744` timed out |
| Staging | CHIKV_Mac | 3m 10s | FAIL at 5m 23s, chunk `261` timed out |
| Production | Flavi_NS5_RdRp 1 | 3m 43s | PASS at 6m 34s |
| Production | Flavi_NS5_RdRp 2 | 3m 38s | PASS at 6m 22s |
| Production | CHIKV_Mac | 4m 15s | PASS at 7m 04s |

Across all six visits, the HTML finished in 0.39–2.28 s. Neither host applied HTTP content encoding
to the main JavaScript. From first to last byte, those bodies transferred at 28.5–38.2 kB/s on this
client's route. First content appeared 0.5–1.5 s after the main script finished. These timings identify
where the browser waited. They cannot distinguish an origin bandwidth limit from an intermediary or
the client's network path.

On the first staging Flavi visit, the 7.17 MB main script received its first byte at 2.39 s and its
last at 212.89 s. The shared viewer script (`744`, 3.67 MB) started at 219.92 s. The app disappeared
at 340.19 s with a Webpack `ChunkLoadError`. Chrome finished receiving the script with HTTP 200 at
362.40 s. Observations and poses finished in the background at 424.34 s and 435.84 s. At 453.77 s the
page still had no visible text or canvas. The failure preceded native Moorhen initialization.

On the second staging Flavi visit, observations and poses had already finished at 327.48 s and
330.91 s. The app displayed “Rendering of UI in progress” from 327.6 s until chunk `744` timed out
at 346.4 s. The matched CHIKV_Mac visit failed on chunk `261` at 322.5 s. On that visit `744`
had finished at 321.86 s, just inside the 120-second window. All three visits lost the interface
before the browser recorded a native Moorhen initialization event.

On the first production Flavi visit, the 7.22 MB main script received its first byte at 2.17 s
and its last at 222.04 s. The NGL adapter initialized in 0.14 s once its scripts arrived. Observations
finished at 364.03 s, then poses ran from 364.06 s to 377.87 s. The dialog said “Rendering of UI in
progress” from 364.1 s to 381.3 s, so 13.8 of those 17.2 seconds overlapped the poses request. The
initial protein PDB finished at 393.4 s and the usable scene was recorded at 393.65 s. The screenshot
shows the ligand and its surrounding protein.

On the repeat production Flavi visit, the poses request overlapped 19.6 of the 21.2 seconds labelled
“Rendering of UI in progress”. The same overlap on CHIKV_Mac was 11.2 of 14.2 seconds. Compression of
the main and viewer JavaScript would directly reduce the bytes on the longest transfers. The longer
chunk timeout addresses the staging failure independently. The improvement in elapsed time from either
change still needs a deployed recheck. [Measured compression on both sites](moorhen-static-deployment.md#measured-http-gzip-on-diamond-staging-and-production-8-december-2026)

The local per-visit Chrome network traces, UI and viewer events, and final PNG screenshots are in
`bundles/preview-benchmark/2026-12-08/public-cold/`.
