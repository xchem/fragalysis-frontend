# Design Review 3D cards

Stages 1–5 were implemented and browser-verified on 2026-12-01. User acceptance is pending. This extends the [Design Review client plan](design-review-client-revision-implementation-plan.md) and the [Moorhen 1.2 beta integration](moorhen-1.2-beta-review.md).

## Requirements and confirmed decisions

- Each RHS design card offers 2D, Interactions and 3D in the same image area. In 3D it contains a live, view-only Moorhen canvas. The user can rotate, pan and zoom with the native controls hidden.
- Several visible cards can stay live and independently interactive alongside the main Preview. Opening a second card must keep the first one usable.
- Show the design ligand and its unique inspiration ligands in their supplied coordinates. Each inspiration with an event map can display its map independently inside that card. Several maps can be visible together.
- Save each card’s mode, enabled inspiration maps, rotation, pan and zoom in the snapshot. A valid saved camera takes precedence. With no saved camera, fit the ligands about their combined physical center of mass.

## Proposed defaults

- New cards open in 2D with all event maps off. Put the three-way mode selector in the image area and an accessible **Event map** checkbox beside each inspiration in 3D mode. Give a missing map an unavailable state and a failed map an individual retry. Keep map toggles outside the canvas and distinct from the existing thumbnail and center actions that operate on the main Preview.
- Keep a card’s camera and map choices when it scrolls out of view, changes mode, or the panel closes. Resume that view on return. A map toggle, redraw, card resize or late load must preserve a camera the user has positioned.
- Use the existing design and hit ligand representations and the observation event-density defaults. Identify any missing inspiration by name or ID, show the available ligands, and fit those that rendered. If the design coordinates fail, show a card-level error and retry so an inspiration alone cannot be mistaken for the design.

## Dependencies and current code

| Area | Evidence and consequence |
| --- | --- |
| Card identity and visibility | [RHS panel](../js/components/preview/review/RhsReviewPanel.js), [data model](../js/components/preview/review/reviewDataModel.js) and [grid](../js/components/preview/review/ReviewGrid.js). The model already deduplicates members and retains unresolved IDs. The grid mounts an extra row on either side. Use the design observation ID as the card key and the actual image viewport to decide which native hosts to start. |
| Host isolation | The [main host](../js/components/moorhenView/MoorhenView.js) registers itself with Preview and publishes picks and orientation there. The [adapter](../js/viewer/MoorhenViewerAdapter.js) listens to document events. In the installed Moorhen 1.2.0-beta.0 source map, `MoorhenWebMG` subscribes to document-wide zoom and right-click events, and `MainContainer` mounts menu components even when passing through `viewOnly`. The [development worker bridge](../js/components/moorhenView/moorhenWorkerBridge.js) also wraps the window’s Worker constructor for cross-origin assets. Independent stores alone leave all three concerns open. |
| Ligands and density | [Review geometry](../js/viewer/reviewLigandGeometry.js) and the adapter’s `centerReviewLigands` already fit the displayed molecules using atom masses, display transforms and canvas aspect. The [observation loader](../js/components/preview/tags/redux/dispatchActions.js) exposes `event_file` as `proteinData.event_info`. The adapter’s DENSITY event branch loads this as a standalone map with `isDifference: false`. Its separate EVENTMAP branch also constructs a protein and contacts. Use the observation density path for cards. |
| Snapshots | [Card image modes](../js/components/preview/review/ReviewInteractionImage.js) currently use `review.diagramMembers[cardId]` for Interactions. [Review settings](../js/constants/reviewSettings.js), [snapshot shapes](../js/components/snapshot/redux/utilitySnapshotShapes.js) and [snapshot actions](../js/components/snapshot/redux/dispatchActions.js) already normalize Review settings and distinguish initial hydration from in-place switching. Both Save and Share collect clean state before upload. |

## Stages

### 1. Prove simultaneous live Moorhen views

**Deliverable.** On the Django-backed Preview, mount two card-sized, view-only hosts beside the existing main canvas. Each owns a Moorhen instance, adapter, native store, command centre and renderer. Scope input, shortcuts, resize and cleanup to the owning host. The cards use the pinned assets and remain outside the main-view registry, display queues and picking handlers.

**Dependency and decision.** Test an isolated same-origin frame per card, with Moorhen initialized inside the frame’s own window and document. This is a proposed way to contain the beta’s global listeners and worker bridge. Prove that the deployed bundle and development asset origin both work under the existing headers. Confirm that toolbar, context menu and editing shortcuts stay inaccessible while drag, pan and wheel work. Measure startup and disposal before choosing the final host. If isolation or resource use prevents simultaneous live cards, record the reproduction and revisit the host design before enabling the mode.

**Automated checks.** Exercise delayed initialization, overlapping mounts, out-of-order unmounts and repeated cleanup. Extend host, worker-bridge and adapter/boundary tests where affected. Track workers, pending native operations, maps, molecules, WebGL contexts and buffers through disposal.

**Manual checks.** Load different structures into both cards. Drag, wheel and right-click each card with the other and Preview visible. Verify only the intended camera moves. Close the first card while the second loads, then rotate Preview and reopen the first card.

#### Stage 1 implementation and verification, 2026-12-01

**Implementation.** Selected one same-origin iframe per live card. A separate, build-matched Webpack entry runs Moorhen in the frame's document. Each frame owns its store, command centre, WebGL renderer, adapter, in-memory preferences and backup storage. The existing worker and Gemmi bridges recognize the inherited origin of a blank frame. The parent registers only the main viewer with Fragalysis. The frame suppresses editing shortcuts, file drops and context menus while leaving native camera input available. [Frame lifecycle](../js/components/moorhenView/card/createReviewCardFrame.js) · [Native host](../js/components/moorhenView/card/mountCardViewer.js)

**Historical proof entry.** Stage 1 used **Open 3D proof** and **Close 3D proof** at the bottom right of the card. Production proof sessions required the existing Moorhen proof setting and `?review3dProof=1`. Stage 2 replaced those buttons with the permanent three-mode selector on the normal target page. [Card integration](../js/components/preview/review/ReviewInteractionImage.js)

**Browser PASS.** Tested Edge 158.0.4370.45 with software WebGL2 on the local Django target A71EV2A / lb18145-1. Preview displayed the target and initial hit structures, and the 342 × 180 cards displayed v1a and v2a (observations 926 and 927). Used actual browser left-drag, middle-drag and wheel input and read the native renderer quaternion, origin and zoom before and after each gesture. Both frames reported cross-origin isolation.

| Surface receiving input | Development assets on a separate origin | Production bundle and assets under Django `/static/bundles/` | Largest change in any other view's camera component |
| --- | --- | --- | --- |
| v1a | Rotate, pan, zoom PASS | Rotate, pan, zoom PASS | 0 |
| v2a | Rotate, pan, zoom PASS | Rotate, pan, zoom PASS | 0 |
| Main Preview | Rotate, pan, zoom PASS | Rotate, pan, zoom PASS | 0 |

All **18 of 18** targeted gestures changed the intended camera component. The cards each had a native ligand representation and buffer. On the development run, central screenshot crops contained 1,052 and 902 foreground pixels respectively. Both cards reported native view-only mode and zero visible buttons inside the frame. Right-click and Delete preserved the ligands and exposed no controls. Resizing a card slot to 235 px resized its native canvas to 235 px.

**Lifecycle PASS.** In one simultaneous opening the two ligands were ready after 4.32 and 4.35 seconds in development, and after 5.42 and 5.44 seconds in the production check. Browser worker target counts settled at 21 with Preview alone, 42 with one card and 63 with two. Closing the first populated card while the second was starting took about 121 ms. The second completed, Preview remained interactive and the first card reopened. Closing the whole panel drained both cards in about 577 ms. Each released its ligand and representation buffer, its WebGL context reported lost, and the worker count returned to 21. Map counts were zero throughout this ligand-only proof. These are measurements from one machine. The cost of the additional workers makes dense-grid testing in stage 5 important.

**Preview regressions checked in the production build.** The existing 2D group action took Preview from three molecules to five and back to three while the other card kept its camera and ligand. Existing project 1 snapshots 1 → 2 → 1 settled at eight, six and eight main molecules. The main canvas kept its identity, the restored quaternion, origin and zoom matched snapshot 1, and a DOM observer saw no blocking dialog on either switch.

**Automated verification.** The focused host, bridge, Gemmi, RHS panel, native adapter, map and boundary run passed 8 suites / 94 tests. The frame regression cases cover delayed bundle loading, stale callbacks, out-of-order closure while a sibling stays live, and repeated disposal during pending deletion. `yarn build` passed the Django stats validator with the two bundle-size warnings. `yarn verify:moorhen-assets` verified 262 files (76,158,196 bytes). Targeted ESLint found six errors and one warning in the existing worker-bridge test. A check against its HEAD version reproduced the same seven findings.

| Jest check | Result |
| --- | --- |
| `yarn test:ci` with the repository's default timeout | **FAIL.** 133 of 136 suites and 973 of 979 tests passed in 852 s. Five tests exceeded 5 s. A sixth could not find the Edit button in the target blog settings suite. The first part of this run overlapped the production build and browser checks. |
| `yarn test:ci --runTestsByPath js/components/preview/review/RhsSharedFilters.test.js js/components/target/targetList.test.js js/components/target/TargetBlogSettings.test.js --testTimeout=30000` | **PASS.** All 56 tests in the three affected suites passed in 241 s, including the Edit-button assertion. The timeout override applied only to this rerun. |

**NOT RUN.** Hardware GPU and other-browser acceptance, large grids, live card map disposal, and writing a new snapshot. Edge supports the state-preserving DOM move used to keep the frame's worker alive while a card unmounts and native deletion finishes. Browsers without that API still need a forced-unmount check. The browser used anonymous local access. Event-map controls and card snapshot persistence have their own implementation stages.

**Recommended manual checks.** Start or restart `yarn start` to load the new Webpack entry. Open two proof cards on the same target, rotate the first, pan the second, then zoom Preview. Close one while the other is loading and reopen it. User acceptance is pending.

#### Stage 1 follow-up — missing proof button on the normal target page, 2026-12-01

The original stage 1 entry required `?review3dProof=1` even during local development. On the user's ordinary A71EV2A target URL, Chrome showed **Interactions** on all five cards and no **Open 3D proof** button. Restarting the stack still evaluated the same URL condition. The RHS panel now offers the control on development target pages by default. Opening a card still starts its native viewer on demand. [RHS panel](../js/components/preview/review/RhsReviewPanel.js) · [Regression test](../js/components/preview/review/RhsReviewPanel.test.js)

| Follow-up check | Result |
| --- | --- |
| Chrome on the original Django target URL | **PASS.** All five cards gained the button. Opened v1a and v2a from that page. Both finished loading, and a screenshot confirmed two distinct ligands visible together in the card canvases. Preview reported ready. |
| Default card entry and lazy initialization | **PASS.** The new RHS panel assertion failed before the fix. After the fix, the two fixture cards each offered the button with both frames still unmounted. `yarn test:ci --runTestsByPath js/components/preview/review/RhsReviewPanel.test.js js/components/moorhenView/card/createReviewCardFrame.test.js js/components/preview/review/ReviewInteractionImage.test.js` passed 3 suites and 5 tests. |
| Build and static payload | **PASS.** `yarn build` validated the Django stats contract with the existing two bundle-size warnings. `yarn verify:moorhen-assets` verified 262 files (76,158,196 bytes). Targeted ESLint passed for the RHS panel and its test. |
| Follow-up coverage | **NOT RUN.** The full Jest suite and the independent camera gesture matrix were not repeated for this button-visibility change. Their stage 1 results are recorded above. User acceptance is pending. |

**Recommended manual check.** Use **Open 3D proof** on another card in the normal development target page, rotate its ligand, then choose **Close 3D proof** to return to its image.

### 2. Add the mode selector, ligand scene and initial camera

**Deliverable.** Connect the proven host to the RHS card image slot. Use the card model’s design and inspirations, their original MOL/SDF or legacy inline coordinates, and card-owned adapter object names. Load ligands with individual auto-centering disabled. Once the requested ligands settle and the canvas has dimensions, apply a valid card camera or call `centerReviewLigands` once. Each unique ligand contributes its supplied atoms, including explicit hydrogens and isotope masses. Density contributes no mass.

**Depends on** stage 1. Start work only for visible 3D cards. Bound concurrent startups and downloads while allowing every visible 3D card to become live. On scroll, mode change or target change, cancel waiting work, ignore stale completions and drain native work before releasing the host. Retain the card’s plain settings across virtualization, keyed by observation rather than grid position.

**Automated checks.** Cover three-way switching, legacy Interactions member navigation, the existing 2D group action, duplicate and missing inspirations, partial failure, render readiness and single camera application. Extend Review grid, image, geometry and adapter tests, including differently sized ligands, an isotope and delayed work after unmount.

**Manual checks.** Compare two cards that share an inspiration. Open a design with no inspirations and another with unequal-sized ligands. Check the initial fit, switch modes, scroll away and back, and resize the grid. Check the main scene and existing thumbnail actions throughout.

#### Stage 2 implementation and verification, 2026-12-01

The card image now has a **2D / Interactions / 3D** selector in development and production. Fresh cards open in 2D. An existing snapshot's diagram member still opens Interactions, and switching directly from 3D back to Interactions resumes that member. The 2D image and inspiration thumbnails retain their main-Preview actions. [Selector](../js/components/preview/review/ReviewInteractionImage.js)

The 3D view loads the design and the card model's unique inspirations from their original MOL/SDF coordinates. The adapter uses the existing thin design bonds, hit ligand representation and observation colours. The card waits for the representations and a sized canvas, fits once about the combined physical center of mass, and waits for the rendered camera to settle before enabling input. A missing inspiration is named in the card. A failed design shows an error with Retry. [Card scene](../js/components/preview/review/Review3DImage.js) · [Ligand loading](../js/components/preview/review/reviewCardScene.js) · [Mass calculation](../js/viewer/reviewLigandGeometry.js)

Only visible 3D images start native hosts. Up to two cards initialize at a time, loading one ligand at a time per card. Ready cards stay live while the next cards start. Leaving 3D, scrolling out of view, or closing the panel aborts pending work and disposes that frame. The workspace keeps the card's 3D selection and last rendered camera by observation ID during the current target/snapshot session. Durable snapshot settings belong to stage 4. [Workspace](../js/components/preview/review/ReviewWorkspace.js)

**Chrome — combined center of mass PASS.** Opened the normal Django target A71EV2A / lb18145-1. All five cards offered all three modes. Inspected the two live native molecule lists, then independently read the original MOL atom coordinates, multiplied by element mass, and compared the resulting centers with the negative rendered camera origins. Inspiration 10 appeared once in each card. Main Preview retained its three original molecules.

| Card | Native design and inspiration IDs | Supplied atoms per ligand | Combined center (Å), rounded | Largest coordinate error (Å) |
| --- | --- | --- | --- | --- |
| v1a | 926 and 3, 10 | 23, 14, 13 | (7.684508, 13.491534, 12.334502) | 1.8 × 10⁻¹⁵ |
| v2a | 927 and 14, 16, 10 | 14, 15, 13, 13 | (7.773280, 13.389504, 8.269481) | 0 at measured precision |

**Chrome — modes and camera PASS.** Rotated, panned and zoomed v1a. Its quaternion, origin and zoom changed, while all three camera values on v2a and main Preview stayed identical. Switched v1a through Interactions, advanced from design P810 to inspiration A71EV2A-x0188a, returned to 2D, and reopened 3D. The positioned camera returned within 6 × 10⁻⁸ per component. Changing card size from 100% to 50% and back resized the live slots. At a 1024 × 900 viewport, scrolling to the last row released both first-row viewers. Returning to the first row and closing/reopening the panel restored both molecule groups and their cameras. A transient native camera animation observed on remount prompted the readiness check above.

**Chrome — final readiness and Preview regressions PASS.** Reloaded the final development bundle in Chrome. Both fresh card origins matched the independently calculated centers at measured precision when loading finished. Positioned v1a, scrolled the first row out and back, and sampled immediately after loading. Both cards recovered the same rotation, pan and zoom with zero measured difference. The existing v3a 2D group action took Preview from three molecules to six and back. Toggling the x0278b inspiration thumbnail on v2a took Preview to four and back to three. Both card cameras and their molecule counts stayed unchanged during these actions.

| Automated verification | Result |
| --- | --- |
| `yarn test:ci --runTestsByPath` for Review3DImage, ReviewInteractionImage, RhsReviewPanel, reviewDataModel, ReviewGrid, ReviewWorkspace, reviewLigandController, createReviewCardFrame, reviewLigandGeometry, MoorhenViewerAdapter, viewerBoundary, poseTransfer, snapshot dispatchActions and utilitySnapshotShapes, useDisplayLigandLHS.pool and useStructureOperationQueue | **PASS.** 16 suites, 200 tests. Includes design-only retry, a delayed coordinate request abandoned on mode change, deferred camera readiness, camera restoration, bounded startup and cancellation, and existing snapshot/Preview regressions. |
| `yarn build` and `yarn verify:moorhen-assets` | **PASS.** Django Webpack stats validated. Two existing bundle-size warnings. Verified 262 files (76,158,196 bytes). |
| `yarn exec eslint` on all eight stage 2 JavaScript source and test files | **PASS.** No findings. |
| Full Jest suite and a production-browser run of the final selector | **NOT RUN.** Stage 2 used the focused suites and the Django-backed Chrome development session. Stage 1's separate production host check is recorded above. |

**Fixtures and acceptance.** The five designs on this target each have inspirations. The design-only case, unresolved inspiration, failed design coordinate request, explicit isotope and delayed cancellation are covered by automated fixtures. Event maps, durable snapshot settings and dense-grid resource testing remain in stages 3–5. User acceptance is pending.

**Recommended manual checks.** Open v1a and v2a in 3D together and rotate just one. Switch it to Interactions, browse its inspirations, then restore 3D. Close and reopen Design Review to compare the positioned cameras.

### 3. Add independent inspiration event maps

**Deliverable.** Bind each inspiration checkbox to that card’s set of enabled observation IDs. Resolve the matching event file and use the adapter’s event-only density loading, contour defaults and fractional-origin handling. Fetch on enable. Await native map readiness, order toggles per card and inspiration, and dispose the correct map after a rapid uncheck. Loading, unavailable and failure states belong to the individual inspiration.

**Depends on** stage 2 and a mapped observation in the same coordinate frame as its ligand. Keep the map selection in card settings so horizontal scrolling in the inspiration strip and card virtualization preserve it.

**Automated checks.** Extend inspiration controls and native map tests. Exercise two maps on one card, the same inspiration on two cards, a missing event file, a rejected download, off/on during a delayed contour and teardown during load. Assert correct alignment on the fractional-origin fixture, camera stability, native buffer removal and isolation from Preview’s selections.

**Manual checks.** Overlay two real event maps, compare each with its inspiration using Preview as a reference, then remove just one. Toggle a shared inspiration’s map on the other card and verify the first card keeps its own selection and camera.

#### Stage 3 implementation and verification, 2026-12-01

Each inspiration thumbnail in 3D mode now has an **Event map** checkbox. All maps start off. A missing event file disables that checkbox. The card reports pending work and offers a local retry after a load or removal error. It remembers enabled observation IDs during the current target/snapshot session, including while thumbnails are scrolled away, the card is suspended, or the mode changes. New snapshots will gain durable map selections in stage 4. [Inspiration strip](../js/components/preview/review/ReviewInspirations.js) · [Card settings](../js/components/preview/review/ReviewCardView.js)

The card requests only the selected observation's event file, after the ligand camera is ready. It uses the observation colour, the target's default rendering style and the existing event density defaults (1σ, full map). Its isolated adapter owns each map by inspiration ID, waits for the contour to finish, and orders same-name loads and removals. Each request can cancel its own download. Map changes leave the ligand scene mounted. [Map controls and rendering](../js/components/preview/review/ReviewEventMap.js) · [Moorhen density path](../js/viewer/MoorhenViewerAdapter.js)

**Chrome — simultaneous maps and camera PASS.** On the Django-backed A71EV2A target, rotated, panned and zoomed v1a before checking its two event maps. Both had visible native contour buffers at the same time. Compared all four quaternion values, all three camera-origin coordinates and zoom before and after the toggles. The largest absolute change was **0** on v1a, the other four live cards, and main Preview.

| Chrome check | Result |
| --- | --- |
| Compare v1a with main Preview | **PASS.** The x0188a and x0229b meshes contained 111,628 and 104,172 line indices, respectively. Their three-axis centers, minimum and maximum rendered coordinates, and index counts matched the same maps loaded through the hit navigator in Preview. Cleared both reference maps afterward. |
| Shared inspiration on v1a and v2a | **PASS.** Enabled x0229b on v2a, then unchecked it on v1a. The remaining v1a x0188a buffer and v2a x0229b buffer retained their original IDs. Both card cameras stayed fixed. |
| Leave and return to 3D | **PASS.** With both maps enabled, switched v1a to 2D and back. The two contours returned with the same index counts and the positioned camera. v2a kept its own map visible. |
| Final production bundle in Chrome | **PASS.** A fresh Django tab loaded the production assets from `/static/bundles/`. v1a rendered the same two visible meshes. Unchecking x0188a preserved the x0229b buffer. Repeated on/off/on toggles ended with exactly one mesh per selected inspiration. Maximum camera change was 0 throughout. |

| Automated verification | Result |
| --- | --- |
| `yarn test:ci --runTestsByPath` for Review3DImage, ReviewInspirations, ReviewInteractionImage, ReviewGrid, ReviewWorkspace, reviewDataModel, RhsReviewPanel, reviewLigandController, moorhenMapNative, moorhenMapUtils, MoorhenViewerAdapter, viewerBoundary, createReviewCardFrame, poseTransfer, snapshot dispatchActions and utilitySnapshotShapes, and useStructureOperationQueue | **PASS.** 17 suites, 199 tests. Coverage includes a missing file, failed load and removal retries, stale contour completion, abort and ordered cleanup, horizontal thumbnail virtualization, two viewers sharing a hit, and native Coot contours on a synthetic fractional-origin map. |
| `yarn build` and `yarn verify:moorhen-assets` | **PASS.** Django Webpack stats validated with the two existing size warnings. Verified 262 files (76,158,196 bytes). |
| Targeted ESLint | **PASS** for the changed card source and tests and the native adapter implementation. **FAIL** for the existing native adapter test file, with 68 errors and 2 warnings. Its HEAD version produced the same lint messages. |
| Full Jest suite, durable map settings in new snapshots, dense-grid stress, and user acceptance | **NOT RUN.** The focused suites and both Chrome builds were exercised here. Snapshot round trips and stress verification belong to stages 4 and 5. |

**Recommended manual check.** Choose **3D** on v1a, position the camera, then check **Event map** below x0188a and x0229b. Enable x0229b on v2a and uncheck it on v1a. Only the v1a copy should disappear. User acceptance is pending.

### 4. Round-trip card settings through snapshots

**Deliverable.** Extend `selectionReducers.review` with sparse per-card settings. Store an explicit mode, unique enabled inspiration IDs and an optional Moorhen camera consisting of `quat4`, `origin` and `zoom`. Validate finite camera components, usable quaternion and positive zoom. Keep `diagramMembers` for the chosen interaction member. With no explicit mode, a legacy member entry means Interactions and an absent entry means 2D. An invalid or absent camera takes the center-of-mass path. Preserve old snapshots in both storage locations.

**Depends on** stages 2 and 3. Capture the owning renderer’s latest camera at gesture completion and before suspension, and sample or flush live cameras at the common clean-state boundary for Save and Share. Preserve the last recorded camera for unmounted cards. Guard writes by target and snapshot revision so the outgoing card’s cleanup or an older async load cannot overwrite the incoming view. Restore after canvas and ligand readiness. Map completion must not trigger another fit. Keep native objects, files, pixels and pending work outside serialized Review state.

**Automated checks.** Exercise initial hydration, same-project A → B → legacy switching, immediate save after a wheel or drag, offscreen cards, repeated restore and stale teardown callbacks. Use distinct cameras and map selections for two cards. Verify old snapshots start clean, the main orientation and queues retain their existing semantics, and both existing snapshot images are uploaded with the state. Check full-page capture of visible card canvases and the existing main-view-only capture.

**Manual checks.** Give two cards visibly different rotations, pans, zooms and maps. Move one offscreen, save, reload, and compare both cards. Switch in place to a snapshot with different choices and then an old Interactions snapshot. Check the main Preview camera, canvas, Share images and absence of a blocking render dialog during the switch.

#### Stage 4 implementation and verification, 2026-12-01

Save and Share now persist sparse `selectionReducers.review.cardViews` records keyed by design observation ID. Each changed card stores its explicit mode, selected event-map IDs and optional camera. Restore whitelists and copies the camera’s four quaternion components, three origin coordinates and positive zoom. With an absent or invalid camera, the card fits its ligand group at the combined center of mass. Older snapshots still resolve Interactions from `diagramMembers` and otherwise open in 2D. [Card settings](../js/constants/reviewSettings.js) · [Card mode and maps](../js/components/preview/review/ReviewCardView.js) · [Image selector](../js/components/preview/review/ReviewInteractionImage.js)

Each ready card samples its own rendered camera after a gesture and immediately before suspension. Save and Share also sample every ready card synchronously before cleaning the Redux state. Offscreen and closed cards retain their last sample. Target, Review revision and viewer ownership guard against outgoing callbacks. A restored camera is applied after ligand loading and canvas sizing, before enabling maps. [Camera registration](../js/components/preview/review/reviewCardCameras.js) · [Card scene](../js/components/preview/review/Review3DImage.js) · [Snapshot save paths](../js/components/snapshot/redux/dispatchActions.js)

Share captures a frozen image from each ready card and inserts it into the full-page DOM clone. The Preview thumbnail continues to capture the main viewer. The integration suite also exposed a duplicate React key shared by the grid and Export action that left stale cards after filtering. The grid now has its own key within each snapshot scope. [Screenshot capture](../js/components/userFeedback/browserApi.js) · [RHS panel](../js/components/preview/review/RhsReviewPanel.js)

| Chrome check on the local Django stack | Result |
| --- | --- |
| Two live cards through Share and fresh snapshot load | **PASS.** Rotated, panned and zoomed v1a and v2a separately, enabled x0188a on v1a and x0229b on v2a, and selected the x0332a Interactions diagram on v3a. Share created [snapshot 13](http://127.0.0.1:8080/viewer/react/projects/9/13). Changed the modes and opened the saved URL. All 16 renderer camera values matched exactly, both native map buffers were visible on their original cards and the chosen Interactions member returned. Untouched cards opened in 2D. |
| Normal Save with a suspended viewer | **PASS.** Switched v1a to 2D and changed v2a’s map to x0305a. Save created [child snapshot 14](http://127.0.0.1:8080/viewer/react/projects/9/14) with v1a’s previous camera and map as well as v2a’s current view. Returning v1a to 3D restored its exact camera and x0188a. |
| Same-project switching | **PASS.** Selected snapshots 14 and 13 from the snapshot list. The main Preview retained its canvas identity. After switching back to 13, both cards had the original visible native maps and the maximum absolute camera difference was zero. |
| Legacy snapshot | **PASS.** [Snapshot 6](http://127.0.0.1:8080/viewer/react/projects/4/6) had a stored diagram member and no card records. It reopened v1a in Interactions on x0188a and the four other cards in 2D. Choosing 3D started with both maps off and fitted the group to the exact same default origin as a fresh target. |
| Share images | **PASS.** Inspected both 1280 × 720 uploads for snapshot 13. The full-page image visibly contained both card ligand/map scenes. The separate thumbnail showed the main Preview protein, ligand and viewer controls. |
| Production build, offscreen suspension and main Preview | **PASS.** Loaded snapshot 13 through Django’s production assets. At 700 × 1000, scrolled the one-column grid until each card’s frame detached, then returned to both cards at the original window size. Each resumed its original map and all eight camera values. Added x0229b density in the main Preview and switched to snapshot 14. The extra native map was removed, and a DOM observer recorded zero blocking dialogs during the switch. |

| Automated verification | Result |
| --- | --- |
| Focused Jest run | **PASS.** `yarn test:ci --runTestsByPath` passed 173 tests across 15 suites covering Review cards, settings, maps, workspace/grid, frame lifecycle, snapshot save/switch/merge, screenshot capture, the native adapter, viewer boundary, display queue and pose transfer. Cases include saving before a gesture callback, a suspended card, outgoing cleanup after hydration, A → B → inline legacy → A, malformed camera data and waiting for both Share images. |
| Full Jest run | **FAIL on first run.** `yarn test:ci` passed 988 of 991 tests in 136 of 137 suites. All three failures were in `RhsSharedFilters.test.js`. They reproduced stale cards after filtering and led to the grid key fix. |
| Filter regression rerun | **PASS.** `yarn test:ci --runTestsByPath js/components/preview/review/RhsSharedFilters.test.js` passed all 17 tests at the default timeout after the fix. The duplicate-key warning disappeared. The suite still reports GridLegacy deprecation and asynchronous React `act` warnings. The post-fix checks covered 190 tests across 16 suites; the entire suite was run once. |
| Build and assets | **PASS.** `yarn build` validated the Django stats contract with the two existing bundle-size warnings. `yarn verify:moorhen-assets` verified 262 files (76,158,196 bytes). Restored the running development server’s bundle references after the production browser check. |
| Targeted ESLint | **PASS.** Zero errors. The 18 unused-variable warnings in the selection reducer and snapshot actions matched the rule and message counts in HEAD. |
| User acceptance and dense-grid resource measurements | **NOT RUN.** User acceptance is pending. Stage 5 covers sustained grid load. |

**Recommended manual check.** Open snapshot 13 and compare v1a and v2a. In the Snapshots list select snapshot 14, where v1a opens in 2D and v2a shows x0305a. Switch v1a to 3D to recover its saved view. Select snapshot 13 again to restore both original maps and cameras.

### 5. Verify the integrated grid under load

**Deliverable.** Record results for a representative target on the Django stack, including a dense visible grid at 50% card size. Compare Preview alone, Preview plus two live cards, and all visible cards in 3D. Record visible/live canvas counts, time to first usable card and to all cards ready, tab memory, worker/context counts and native resources after repeated scroll/open/close cycles. Look for context loss, growing resource counts after settling, or input affecting another view.

**Depends on** stage 4, a target with multiple mapped inspirations and a legacy snapshot fixture. Record any unavailable fixture explicitly.

**Automated checks.** Run affected Review, snapshot, native adapter, boundary, display-queue and pose-transfer suites first. Then run `yarn test:ci`, `yarn build` and `yarn verify:moorhen-assets`. Record results separately from browser observations.

**Manual checks.** Mix all three modes, change sorting and filters, resize the panel and switch snapshots during a pending map load. Verify scrolling, main-view ligand and map toggles, pose transfer and layout movement. Reopen Review and compare the restored cameras and maps with the saved views.

#### Chrome measurements, 2026-12-01

Used [Django snapshot 13](http://127.0.0.1:8080/viewer/react/projects/9/13) on A71EV2A in Chrome 148 on Windows (Core i7-12700H, 20 logical processors, 31.7 GiB RAM). At 50% card size and a 2560 × 1313 CSS-pixel viewport, all five available designs fitted in one row. Both 3D configurations kept the same two event maps visible, x0188a on v1a and x0229b on v2a. The three additional cards displayed ligands only.

| Production configuration | Live WebGL contexts | Worker scopes | Card ligands / contoured maps | First card usable, median | All 3D cards usable, median | Chrome page memory |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Preview alone, Review closed | 1 | 21 | 0 / 0 | — | — | 3,862.9 MiB |
| Preview and two 3D cards | 3 | 63 | 7 / 2 | 7.03 s | 7.03 s | 11,148.3 MiB |
| Preview and all five 3D cards | 6 | 126 | 16 / 2 | 7.05 s | 16.01 s | 22,084.9 MiB |

Timed three warm reopens per configuration on production build `823c03e90fbf38b608c4`, with no concurrent build or Jest run. Timing started at the Review click and stopped on the first animation frame with the ligand canvas fitted and accepting input. Confirmed map contours separately after settling. The two-card runs finished in 7.885, 7.025 and 7.025 seconds. The five-card runs finished in 15.049, 16.011 and 19.021 seconds. Chrome's `measureUserAgentSpecificMemory()` estimated memory attributed to the page and its workers. These are individual settled samples. Physical process RSS, peak GPU memory, cold downloads and targets with more than five visible designs were unmeasured.

At 590 × 900 the grid displayed three live cards at the top and two at the bottom. Three end-to-end scroll cycles alternated between 84 and 63 worker scopes and restored all eight camera values on every return. At full width all five scenes returned, including both contours. Rotating, panning and zooming v4a changed only v4a's camera. The other four cards and the main Preview had zero camera drift.

Across reopen and scroll cycles, 46 instrumented retiring frames reached page hide with zero native molecules, maps, ligand representation buffers and contour buffers. Their WebGL contexts were released during disposal. No mounted viewer lost its context. After closing Review the page settled at 21 workers and 3,857.6 MiB. An early diagnostic retained a detached frame through its map-name array. Copying names into the parent page removed that measurement artifact. A further closed-panel sample measured 3,854 MiB.

#### Sorting fix and integrated checks

**FAIL before the fix.** Reversing the grid moved keyed card elements with live iframes. Chrome reset their iframe documents and a card could remain on “Loading 3D ligands…” or show “File is not a constructor”. The grid now gives a new 3D scene key only to a mounted card that React will physically move behind a retained sibling. This lets that scene save its camera and dispose while its original document is still connected. The replacement uses the existing bounded startup queue and restores the card's map selection. A filter that only removes other cards keeps surviving viewers live. [Grid](../js/components/preview/review/ReviewGrid.js) · [RHS panel](../js/components/preview/review/RhsReviewPanel.js) · [Mode selector](../js/components/preview/review/ReviewInteractionImage.js) · [Regression test](../js/components/preview/review/ReviewGrid.test.js)

| Chrome check on fixed production build `1f4b961d87e41fce6a88` | Result |
| --- | --- |
| Mixed modes and rapid reorder | **PASS.** With three 3D cards, one Interactions card and one 2D card, reversed the order, filtered to the single red design, cleared the filter and reversed twice during startup. All three native scenes returned with their original ligand counts, contours and exact cameras. |
| Reopen and scroll | **PASS.** A further warm reopen took 5.98 s for two cards. With five it took 6.02 s to the first and 13.04 s to all five. At 50%, settled memory measured 11,170.0 MiB and 22,068.8 MiB respectively. Scrolled from three visible cards to two and back, then restored full width. All five cameras matched and both contours returned. |
| Native cleanup | **PASS.** All 30 additional instrumented retiring frames reached page hide with zero native molecules, maps, representation buffers and contour buffers. All 30 contexts were released. Zero context losses occurred on mounted cards. Closing Review returned to zero card iframes, one main context, 21 worker scopes and 3,872.1 MiB of page memory. |
| Resize and layout movement | **PASS.** Dragged the Review divider from a 540 px grid viewport to 607 px and back with five cards live. Switched Default → NGL left → Default with two cards live. The main canvas kept the same Chrome DOM identity and every tested card retained its exact camera and contours. |
| Main Preview and pose transfer | **PASS.** Toggled x0229b ligand and density on and off in the main viewer. Confirmed one new native ligand and one contoured main map. Transferred the active RHS ligand v1a → v2a → v1a using the toolbar. All five card cameras and their two contours stayed unchanged. |
| Snapshot switch during a pending map | **PASS.** Delayed one x0229b event fetch in v1a's frame and switched 13 → 14 after the request started. Its abort signal fired. Snapshot 14 showed only v2a in 3D with its x0305a contour. Switching back to 13 restored both original maps and exact cameras. The main canvas kept the same identity throughout. No snapshot was written during stage 5. |
| Development bundle | **PASS.** Restored the running development server's Django stats. Both main and review-card bundle URLs returned HTTP 200 on port 3030. Loaded snapshot 13 on that bundle, selected 50%, reversed the two live cards and closed Review. Both native maps and exact cameras returned after sorting. All four sampled retiring frames released their native resources. |

| Automated verification | Result |
| --- | --- |
| Focused and regression suites | **PASS.** Before the sorting fix, 163 tests across 14 Review, snapshot, native adapter, viewer boundary, display-queue and pose-transfer suites passed. After the fix, `yarn test:ci --runTestsByPath` passed 30 tests across ReviewGrid, Review3DImage, ReviewInteractionImage and RhsSharedFilters. The added test covers reversal, a physically moved middle card whose index stays the same, and filter removal/reinsertion that preserves the other scenes. |
| Full Jest suite | **PASS.** `yarn test:ci` passed 991/991 tests before the fix and 992/992 after it. Both runs covered all 137 suites. |
| Production and asset integrity | **PASS.** `yarn build` validated the Django stats contract with the two existing bundle-size warnings. `yarn verify:moorhen-assets` verified 262 files (76,158,196 bytes). |
| Static checks | **PASS.** Targeted ESLint on all four changed JavaScript files completed without warnings. Prettier reported all four formatted. |

**Recommended manual check.** Open snapshot 13 at 50%, switch the remaining three cards to 3D and rotate one of them. Reverse the sort, narrow the window, scroll to the other row and back, then close and reopen Review. Check that the rotation and two mapped inspirations return to their respective cards. User acceptance is pending.

### Follow-up. Give the inspiration picture row to the 3D viewer, 2026-12-04

The user requested more vertical space for Moorhen when a design card switches to 3D. At 100% card size, the image area now grows from 180 to 248 px by reclaiming the 68 px inspiration picture row. The 540 px card still fits the same grid row. Each card uses its own selected mode, including when a saved mode is restored. [Card layout](../js/components/preview/review/ReviewCard.js) · [Card view](../js/components/preview/review/ReviewCardView.js)

In 3D the strip keeps its inspiration names, detail links, center buttons and event-map controls. A compact visibility button takes over the picture's main Preview show/hide action. Switching to 2D or Interactions restores the pictures. [Inspiration strip](../js/components/preview/review/ReviewInspirations.js) · [Inspiration action](../js/components/preview/review/ReviewInspirationImage.js) · [Ligand button](../js/components/preview/review/ReviewLigandImage.js)

| Verification | Result |
| --- | --- |
| Automated mode and strip checks | **PASS.** `yarn test:ci --runTestsByPath` passed 18 tests across ReviewInspirations, Review3DImage, ReviewInteractionImage and ReviewGrid. The [strip regression test](../js/components/preview/review/ReviewInspirations.test.js) covers opening in saved 3D mode, horizontal scrolling, changing modes and preserving the selected map. |
| Full Jest suite | **FAIL.** `yarn test:ci` passed 988 of 989 tests across 138 suites. The score-ordering case in RhsSharedFilters expected four mounted cards and found eight. Re-running that case in the isolated copy with all six files from this change restored to their pre-change versions reproduced the same four extra cards. The working tree already had a change from one to three overscan rows in ReviewGrid. |
| Build and static checks | **PASS.** Ran `yarn build` in an isolated copy of the working tree to keep the running Django development bundle available. The stats validator passed with the two usual bundle-size warnings. `yarn verify:moorhen-assets` verified 262 files (76,158,196 bytes). Targeted ESLint and Prettier passed on all six changed JavaScript files. |
| Live Chrome on the Django-backed A71EV2A target | **PASS.** At 100%, v1a had two pictures and a 180 px image area in 2D and Interactions. In 3D it had zero pictures, a 248 px image area and a 342 × 222 px native canvas. v2a stayed in 2D. Both inspiration IDs fitted in full. Toggled x0229b in the main Preview and displayed the x0188a event map in the card. The map selection survived mode changes and closing and reopening Review at 50% card size. |
| Snapshot workflow | **NOT RUN** on the live stack for this layout change. Saved 3D mode is covered by the card and strip tests. |

**Recommended manual check.** Switch a card with inspirations to 3D, rotate its ligands and toggle an event map. Switch back to 2D and check that its inspiration pictures return. User acceptance is pending.

### Follow-up. Fit the details below the 3D viewer, 2026-12-04

The user reported a vertical scrollbar below each 3D canvas, with the inspiration heading or comment history out of sight. The fixed 248 px image area left too little room for the details. In 3D the details now take their content height, and Moorhen fills the remaining card height. The details use a 4 px row gap. The inspiration strip reserves space for a horizontal scrollbar only when the browser needs one. [Card layout](../js/components/preview/review/ReviewCard.js) · [Card details](../js/components/preview/review/ReviewCardDetails.js) · [Inspiration strip](../js/components/preview/review/ReviewInspirations.js)

| Verification | Result |
| --- | --- |
| Live Django page | **PASS.** Opened A71EV2A designs v1a and v2a together in 3D. At both 100% and 50% card size, each details region had a 207 px client height and a 207 px scroll height, with History inside the card. At 100% the two 540 px cards each had a 255 px image area and a 230 px viewer frame. Opened and closed v1a's History, then returned it to 2D and verified the inspiration pictures and 180 px image area returned while v2a stayed in 3D. |
| Focused Jest and static checks | **PASS.** `yarn test:ci --runTestsByPath` passed 39 tests across ReviewInspirations, Review3DImage, ReviewGrid, reviewMainStatus and RhsReviewPanel. Targeted ESLint, Prettier and `git diff --check` passed. |
| Broader verification | **NOT RUN.** The full Jest suite, production build and snapshot round-trip were outside this focused layout check. The browser check used the development bundle. |

**Recommended manual check.** Switch the pictured v6a and v6b cards to 3D and open History without scrolling inside either card. User acceptance is pending.

### Follow-up. Card inspiration visibility and the Designs navigator, 2026-12-04

The user specified that each inspiration’s target icon controls the card’s own Moorhen viewer in 3D. In 2D and Interactions it still centers the main Preview on a displayed inspiration. The eye continues to control main Preview visibility. The user also scoped the “hits” label changes to the Designs side and requested that Show all designs start enabled on a fresh Preview.

The [inspiration target button](../js/components/preview/review/CardInspirationToggle.js) changes visibility on the loaded molecule. The card keeps its camera, design, other inspirations and event maps in place. The [card settings](../js/constants/reviewSettings.js) store hidden inspiration IDs so scrolling a card out of view, changing modes or restoring a snapshot can recreate its visibility choices. Older snapshots show every available card inspiration. The [Moorhen adapter](../js/viewer/MoorhenViewerAdapter.js) orders visibility changes with native disposal for the same object name.

The Designs wrappers provide the wording for the tag controls, navigator selection buttons and displayed-observations filter. [Preview startup](../js/components/preview/Preview.js) enables the Designs list filter once on a fresh target. Snapshot restoration and direct-display links retain their existing initialization paths.

| Verification | Result |
| --- | --- |
| Card, adapter, snapshot settings and filter tests | **PASS.** Six focused Jest suites passed 115 tests. They cover separate cards sharing one inspiration, unchanged camera calls, resuming a hidden ligand, snapshot serialization, disabling unavailable ligands, queued disposal and side-specific filter labels. |
| Full Jest suite | **FAIL on the full run, PASS on the isolated retry.** `yarn test:ci --silent` passed 990 of 991 tests across 138 suites. The structure-filter reset test in `RhsSharedFilters.test.js` exceeded Jest’s five-second timeout. The same test passed on its own with the original timeout. The final card-toggle and native-disposal tests also passed when rerun after the adapter change. |
| Production build and static assets | **PASS.** Ran `yarn build` in an isolated copy of the frontend so Django could keep serving its development bundle. The Webpack stats validator passed with the two usual bundle-size warnings. `yarn verify:moorhen-assets` verified 262 files (76,158,196 bytes). The changed paths passed `git diff --check`. The application files had eight existing ESLint warnings. The native adapter test file retained the same 68 lint errors and two warnings as HEAD. |
| Local Django Preview | **PASS.** On Flavi_NS5_RdRp, v1a and v1b shared 5f41-a. Toggling it off in v1a changed the ligand pixels there and left the v1b canvas identical. Toggling it back on restored the original ligand pixels exactly. The main Preview eye stayed off until clicked separately. With the main ligand visible, the centering button worked in 2D and Interactions. Show all designs was pressed on first opening Designs, and a manual switch to off survived closing and reopening the panel. Show all hits remained off. |
| Live snapshot save and restore | **NOT RUN.** The local Preview was signed out. The automated snapshot round-trip and card remount checks cover the stored choices. |

**Recommended manual check.** Rotate a 3D card, toggle a shared inspiration and compare it with the adjacent card. Open a saved snapshot with Show all designs switched off and check its saved card choices. User acceptance is pending.

### Follow-up. Correct the 3D eye and target, and adjust panel layout, 2026-12-04

The user revised the preceding icon assignment. In every mode the target centers the main Preview on a displayed inspiration. In 3D the eye now shows or hides that inspiration inside the individual card, retaining the card camera and its saved visibility choices. The two picture-based modes keep their main Preview actions. [Inspiration strip](../js/components/preview/review/ReviewInspirations.js) · [Card eye](../js/components/preview/review/CardInspirationToggle.js)

The four tag actions now use the panel width with compact spacing. The user’s bold warning, including the surrounding asterisks, sits at the center of the blue Design review title bar. [Tag controls](../js/components/preview/tags/details/tagDetails.js) · [Review header](../js/components/preview/review/ReviewPanel.js)

| Verification | Result |
| --- | --- |
| Live Django Preview | **PASS.** On Flavi_NS5_RdRp, displayed 5f41-a in the main Preview, opened v1a in 3D, hid the inspiration with the eye, and used its enabled target. The card ligand stayed hidden when centering. The main ligand was still displayed on return to 2D. Showing the inspiration restored the original card ligand pixels exactly. The warning had computed font weight 700 and its center was within 0.001 CSS pixels of the header midpoint. |
| Four-button layout | **PASS.** The live session was signed out. A separate browser fixture used the actual Tag Details component, theme and signed-in controls. In a 400 px panel, all four buttons, including Edit tags, had the same top coordinate of 41.15 px on first render. |
| Automated checks | **PASS.** Five focused Jest suites passed 55 tests covering the card eye, mode switches, main Preview controls, tag details and the Review workspace. The tag details test passed again after adjusting the button padding. The isolated production build and Webpack stats check passed with the two usual bundle-size warnings. The asset check verified 262 Moorhen files. |
| Broader verification | **NOT RUN.** The full Jest suite and live snapshot save/restore were outside this control and layout correction. |

**Recommended manual check.** With the same inspiration displayed in the main Preview and in a rotated card, hide it using the eye and then click the target. Confirm the main view centers while the card retains its rotation and hidden ligand. User acceptance is pending.

### Follow-up. Restore chlorine bonds in the 3D card, 2026-12-07

The reported v28a/P377 design and its DENV2-RdRp-x0153b inspiration each contain a single carbon–chlorine bond. Moorhen 1.2.0-beta.0 produces a PDB atom named `Cl1` and a ligand dictionary that names it `CL1`. Its native bond mesh consequently omits the bond. The two chlorines are 0.23 Å apart in the overlaid structures.

The card enables a molecule-local correction in the existing adapter. For a chlorine-bearing MOL/SDF it runs Moorhen's coordinate-preserving conversion, matches the PDB chlorine name to the uppercase numbered chlorine entry in that molecule's generated dictionary, and loads the dictionary before drawing. An absent matching entry leaves the name as supplied. The original MOL/SDF still supplies the card fit and contact inputs. [Card host](../js/components/moorhenView/card/mountCardViewer.js) · [Moorhen adapter](../js/viewer/MoorhenViewerAdapter.js)

**Risk assessment.** Keep the workaround for the pinned beta. The change is confined to the card's in-memory import. Every restored bond in the browser comparison matched the original MOL bond table. Nearby double-bond drawing offsets shifted by up to about 0.003 Å while the atoms retained their coordinates. The remaining dependency is Moorhen's generated PDB and dictionary format. When upgrading Moorhen, repeat the comparison with the workaround switched off. If the native importer draws the source bonds correctly, remove the workaround.

| Verification | Result |
| --- | --- |
| Browser comparison using the production card frame | **PASS.** Compared imports in Edge with the correction off and on for v28a, DENV2-RdRp-x0153b, 6xd0-a, v4a, v53a, v307a and v350a from Flavi_NS5_RdRp. Verified all 12 added bonds against the source atom pairs, including the N–Cl bond in v307a. All atom positions matched and all previously rendered bond segments were retained. All three of v28a's ligands also loaded together and its inspiration could be hidden and shown again. |
| Controls and limits | **PASS.** The chlorine-free 5hmx-a file, the same file with chlorine mentioned in an SDF comment, and a salt with a separate chloride ion produced matching geometry before and after the change. A V3000 copy of v53a recovered both bonds. The native converter rejected a standalone chloride fixture and two minimal dichloromethane fixtures in both paths. These three inputs cannot verify rendering. |
| Automated checks | **PASS.** The full Jest run passed 1,006 tests in 138 suites. After tightening the input checks, the focused card, adapter and boundary suites passed 91 tests, including conversion and dictionary failure cleanup. The final adapter rerun passed 82 tests. The production build and Webpack stats check passed with the two bundle-size warnings. The asset check verified 262 files. |
| Deployment and acceptance | **NOT RUN.** The browser loaded the local production card with files from the target. The local Django stack was offline. Deployed Preview and user acceptance remain pending. |

**Recommended manual check.** Open v28a/P377 in 3D, hide both inspirations, and rotate the design to see its C–Cl bond. Show DENV2-RdRp-x0153b again and rotate to inspect its bond in the overlay.

### Follow-up. Restore chlorine bonds in the main Preview, 2026-12-09

The user requested the same correction for all LHS and RHS ligands. The main Preview and the review cards now share the corrected individual MOL/SDF import. Bulk hit selections reuse the same name correction on each converted PDB before Moorhen reads the batch. Each ligand supplies its own bond dictionary. The original MOL/SDF continues to supply coordinates for fitting and contacts. [Moorhen viewer adapter](../js/viewer/MoorhenViewerAdapter.js)

| Verification | Result |
| --- | --- |
| Browser, local Django Preview | **PASS.** Loaded the target's actual MOL files through the running main viewer adapter. The rendered mesh connected both halves of the source C–Cl bond for RHS v28a/P377 and LHS DENV2-RdRp-x0153b. A mixed bulk load rendered one chlorine bond in x0153b and both in 6xd0-a. Chlorine-free 5hmx-a produced the same 35 bond segments in individual and bulk loads. Removed all six test objects successfully. |
| Navigator controls | **PASS.** In a fresh local Preview, searched for 6xd0-a in Hits and v28a in Designs, clicked each row's L button and verified that both ligand objects appeared in the main viewer. |
| Automated | **PASS.** Seven focused Jest suites passed 131 tests covering the adapter, mixed batches, LHS/RHS display hooks, card rendering, the viewer boundary, pose transfer and snapshot shapes. The isolated production build and Django bundle stats validator passed with the two usual bundle-size warnings. The asset verifier checked 262 files. |
| Broader checks | **NOT RUN.** The full Jest suite and a live snapshot save/restore were outside this ligand-import change. User acceptance is pending. |

**Recommended manual check.** Display v28a/P377 and DENV2-RdRp-x0153b in the main Preview. Hide one at a time and rotate to inspect each C–Cl bond. Select multiple hits including 6xd0-a and inspect its two chlorine bonds.

### Follow-up. Restore bonds for all two-letter elements in Preview and review cards, 2026-12-11

The bromine report exposed the same import bug as chlorine. Moorhen 1.2.0-beta.0 generates a coordinate atom named `Br1` and a bond dictionary referencing `BR1`. The mismatch affects atoms with two-letter element symbols regardless of their bond partner. The shared adapter now matches the fixed-width PDB atom name to an uppercase numbered entry in that molecule’s dictionary only when the element also agrees. This applies to individual designs and hits, bulk hit loads, and review-card designs and inspirations. The original MOL/SDF supplies the coordinates and bond definitions. [Moorhen adapter](../js/viewer/MoorhenViewerAdapter.js) · [Regression tests](../js/viewer/MoorhenViewerAdapter.test.js)

| Verification | Result |
| --- | --- |
| Native element sweep | **PASS.** Tested one explicit single bond for each of the 118 element symbols using synthetic substitutions and the installed Moorhen WASM renderer. All 104 two-letter symbols had mismatched names and a missing bond before the correction. All 104 rendered the specified atom pair afterward. All 14 one-letter names already matched. The C–H bond was visible with hydrogen display enabled. |
| Bond order | **PASS.** A synthetic C=Se double bond recovered all four colored cylinder segments. Its C=O control rendered the same four segments before and after the correction. |
| MOL variants | **PASS.** The native renderer recovered the C–Br bond with a right-aligned V2000 element field and with a continued V3000 atom record. A regression test keeps element-like text in SDF properties out of the import decision. |
| Local Django Preview in Edge | **PASS.** Checked the actual rendered bond endpoints for the RHS design v32a/P385 and LHS hit DENV2-RdRp-x1094a in the main viewer and the v32a 3D card. Repeated the hit check in a mixed bulk load. The chlorine, fluorine and iodine controls retained their source bonds. A separate bromide ion remained visible and unbonded in all three paths. Hide, show and removal completed in each viewer. Rotating the card preserved its own v32a bond. Both canvases survived a resize event. |
| Automated checks | **PASS.** Seven focused Jest suites passed 132 tests. The full Jest run passed 1,036 tests in 140 suites. After broadening V2000 field alignment, the adapter suite passed all 84 tests again. The final production build and Django bundle stats validator passed with the two usual bundle-size warnings. The asset check verified 262 Moorhen files. The adapter passed ESLint and its test file retained the same 70 pre-existing diagnostics. |

**Risk assessment.** The correction changes only the in-memory atom name used to look up existing bonds. It preserves atom positions, bond orders and the per-molecule dictionary. It depends on the pinned importer’s generated naming convention. Repeat the native comparison when upgrading Moorhen. Live snapshot save/restore and deployed user acceptance are pending.

**Recommended manual check.** Display v32a/P385 in the main viewer and open its 3D review card. Rotate each to inspect the carbon–bromine bond. Then display DENV2-RdRp-x1094a from Hits and inspect its bromine.

## Open questions and deferred scope

The product decisions needed to plan the feature are resolved. Stage 5 measured five visible 3D cards on one Windows machine. Each extra live viewer added 21 worker scopes on that machine, and five cards plus Preview exceeded 21 GiB of Chrome-attributed memory. Larger grids and other hardware remain unmeasured. User acceptance is pending. Per-map contour editors, additional density types and protein display are outside this revision.

## Original planning verification, 2026-12-01

- **PASS — source inspection.** Traced the existing card modes, inspiration deduplication, event-file mapping, mass-weighted fit, host lifecycle and both snapshot save entry points. Checked the installed Moorhen source map for document-level input and the container’s view-only rendering path.
- **PASS — plan checks.** A local Node check resolved all 14 relative links, confirmed the backlink and found an automated and a manual check section in each of the five stages. The new file had no trailing whitespace. `git diff --check` passed for the existing plan, with Git’s LF-to-CRLF working-copy warning.
- **NOT RUN — application tests, build, asset verification and browser checks.** This change is a plan. The native concurrency, visual alignment, snapshot and performance checks above are scheduled for implementation.
- **User acceptance pending.** Append actual code paths, results, limitations and remaining manual checks after each implemented stage.
