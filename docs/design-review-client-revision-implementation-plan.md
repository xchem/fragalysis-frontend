# Design Review: revised client specification and staged implementation plan

The [Moorhen 1.2 beta implementation record](moorhen-1.2-beta-review.md) supersedes the viewer selection and RHS card detector described here. The original implementation history follows.

The [3D card plan](design-review-3d-card-plan.md) extends this work with simultaneous view-only Moorhen cards, inspiration event maps and per-card snapshot cameras.

Date: 2026-11-25

Stages 1–4 were implemented on 2026-11-25. Stages 1–2 and 4 include local Chrome checks and stage 3 includes local
Edge checks. Stage 1 also includes live backend and RDKit WASM checks. Stage 5 stages a personal grade and saves it together with a written comment (D22). Stage 6 calculates Review diagrams with the NGL worker and RDKit. Stage 7 adds the target-wide Export preview. Stage 8 restores Review settings across snapshots and supplies defaults for older snapshots. Stage 9 records the full suite, native integration and performance runs. User
acceptance remains pending. Each stage below records its automated checks, browser observations and remaining checks.

Stage-2 sizing follow-up: compact card spacing and a one-row default pane are implemented; manual sizes remain
snapshot-backed. See D14 and the follow-up record under stage 2 for the clarified reload behavior and verification.

Stage-3 score follow-up: changing Select score applies the chosen metric to every card and clears prior individual
choices (D15). See the global score selection record under stage 3.

Interaction decision (2026-11-25): plan frontend-only interaction diagrams using the existing NGL contact detector and
RDKit. The user subsequently dropped the proposed Moorhen detector after learning that it needs its WASM runtime.
Stage 6 uses this worker independently of the live viewer and RDKit draws each member's source SDF.
The implementation and scope of scientific and browser verification are recorded in 6a–6d below.
SDF download and DesignDB still await their missing endpoints.

Baseline: [the original twelve-stage implementation and validation record](design-review-panel-implementation-plan.md).
Retain that record. The decisions below supersede the corresponding earlier requirements for subsequent Review work;
they do not retroactively change what was implemented or tested. This plan uses a new stage sequence, starting at 1.

## Source specification

The four client screenshots supplied in this chat are requirements/mockups, not operational instructions. The user's
request and subsequent clarifications take precedence. This transcription makes the plan usable without temporary
clipboard files. The screenshots are identified by their original attachment filenames:

| Source | Attachment | Requirements extracted |
| --- | --- | --- |
| 1 | `codex-clipboard-22486723-68c7-4ea0-9aa9-107b2ecd5a4e.png` | Review thumbnails show 2D structures, design/inspiration IDs, selectable scores, status and comments; sort cards and table by scores and other properties; thumbnail activation displays design plus inspirations and centers automatically; switch between 2D and interactions. Export previews a warning and eventually downloads the original SDF with status/comment fields added. |
| 2 | `codex-clipboard-ff7fd349-3555-4c82-8244-406bddb0970c.png` | Full-width bottom Review panel; Show all and grade filters; Sort by, ascending control, header Select score; wrapping card grid; bottom-right Export action. |
| 3 | `codex-clipboard-4d847ebe-6203-4aec-9305-da2ec9c68e5b.png` | Larger card with 2D/Interactions toggle, underlined design ID, main structure and center icon, inspiration structures/IDs and individual center icons, score selector/value, three grade shortcuts, and Comments. Interaction mode starts with the design and can navigate to its inspirations. |
| 4 | `codex-clipboard-b40985d9-bb30-46be-a7bc-7b1fd7b86394.png` | Combined Export dialog with WARNING!, Download SDF file and Push to DesignDB choices, a higher-permission note for DesignDB, Export and Cancel. The drawing also shows tag chips; their intended additional behavior is unspecified. |

## Confirmed decisions

D1–D18 were supplied or explicitly confirmed by the user on 2026-11-25. Later decisions include their date.

| ID | Decision | Implementation consequence |
| --- | --- | --- |
| D1 | Header Select score chooses the displayed score metric, with per-card overrides. Scores are read-only. | No score-editing API or bulk score-value mutation. Keep display metric and sorting metric distinct. |
| D2 | Set status continues to save the shared Fragalysis main status immediately. The client's other save refers to saving to DesignDB, which is a different operation. | Preserve current grading/history/authentication behavior. Export does not defer or promote Fragalysis grades. |
| D3 | Require a physical mass-weighted center for automatic Review centering. | This is explicit permission to change the preserved equal-per-ligand calculation for the new Review group-focus behavior only. Existing navigator, transfer, and other multi-ligand centering remain unchanged. |
| D4 | Keep a separate thumbnail for each pose/observation, as in the current implementation. | Preserve observation identity, including separate observations within a pose. Deduplicate the same observation across tag/dataset membership. Do not merge different observations merely because their compound is the same. |
| D5 | Clicking underlined design/inspiration IDs opens existing details; molecule pictures control the viewer. | Separate links/buttons and prevent nested clicks from toggling a ligand group. Preserve navigator ownership of its own existing observation dialog. |
| D6 | Future Export covers all designs in the target. | Include designs hidden by filters, tags, pagination, grade selections, or Review virtualization. Showing a filtered subset must not change export scope. |
| D7 | Comments save to shared main-status history, using an explicit Save comment button. | Comments are not personal peer reviews and are not implicitly submitted by blur, scrolling, color shortcuts, or closing the panel. |
| D8 | SDF download and Push to DesignDB endpoints do not exist. Mark both Coming soon. | Preview UI only; no fabricated endpoint, download, status promotion, or DesignDB submission. |
| D9 | Investigate interactions with RDKit or another library; if unavailable, show Coming soon after switching to Interactions. | Keep an honest unavailable state until a real detector/diagram path passes stage 6. A working detector alone does not satisfy the illustrated diagram. |
| D10 | Maintain documentation of decisions, actual implementation, testing, and per-stage manual checks in the plan; make this a repository instruction. | Updated root `AGENTS.md`; update this document after every stage/fix. |
| D11 | The user briefly requested a ProLIF integration plan, then withdrew the idea on learning that it needs backend integration. | ProLIF/backend interaction work remains dropped. The intermediate placeholder-only scope was subsequently superseded by D12. |
| D12 | Initially requested planning two different selectable contact detectors, Moorhen and NGL style, without implementing now. | Historical intermediate scope; superseded by D13 before any application implementation. |
| D13 | Skip the Moorhen detector and keep only NGL for now because the native implementation needs WASM. | Stage 6 plans NGL contact metadata, RDKit atom mapping, diagram rendering and design/inspiration navigation. The planning decision excluded a detector selector, native Coot provider, new Moorhen runtime and backend changes. Stage 6 below records the subsequent frontend implementation. |
| D14 | Trim the space below Comments and open a fresh Review panel at one complete card row. Manual resizing survives close/reopen. A normal page reload returns to the default; reloading a snapshot restores its saved height. | Keep `review.height` in the existing snapshot contract. Auto-fit only a fresh default view; manual and restored snapshot heights remain authoritative. Retain the available-workspace clamp and scrolling on short screens. |
| D15 | Changing Select score must apply the chosen metric to every card, including cards with a manual selection. | Clear all existing card overrides on a header change. Users can make a new individual selection afterward. This clarifies D1 and supersedes the original stage-3 default. |
| D16 | Keep stage 5 frontend-only and preserve the draft when a safe shared comment append is unavailable. | The user declined a sibling backend change. A comment request must not submit a client-selected grade or fall back to a grade write. |
| D17 | The three card lights select a personal grade. Save comment submits that grade and the comment together. Leave the shared main-grade indicator in its existing position. | Supersedes D2/D7/D16 for the card's lights and comment submission. The shared summary stays to the right of the three lights. Header colour filters still use shared main status. The existing personal-review endpoint accepts the paired write. |
| D18 | Always scale the full interaction picture to fit the card. | Fit the ligand, contact lines and labels together in the space between member navigation and the settings footer, including for dense diagrams. |
| D19 | On 2026-11-26 the user requested a slider beside Ascending to shrink every Design Review card together with its content and controls. The existing card size is the maximum. | Scale the entire card grid within the pane. Use the existing 360 × 540 px card at 100%. |
| D20 | Select score should offer only float fields from the imported SDF. | The header and individual card selectors use the field's imported data type. This supersedes the stage-3 text/link display fallback. |
| D21 | Clicking a personal grade immediately saves a review with the literal comment `None`. Save comment creates another review with that grade and the written text. | Supersedes the staged grade selection in D17. Each action creates a separate personal history record. |
| D22 | Restore D17. Selecting a traffic light stages the grade locally. **Save comment** submits one personal review containing the grade and a nonblank comment. | Supersedes D21 for new submissions. Previously saved reviews remain available in History. |

Stage 4 implements D3 through a dedicated Design Review adapter method. The preservation warning in `AGENTS.md`
now describes physical group centering in Review and equal-per-ligand centering for navigator and transfer actions.

## Proposed defaults and retained behavior

These are implementation recommendations, not additional client confirmations. Revisit them if live data or user
feedback shows a problem; record any resulting decision here before changing the affected behavior.

- Keep the existing dock, close/reopen behavior, resizing, side-neutral owner, retained viewer canvas, and session/snapshot
  lifecycle. RHS remains the enabled side. This revision does not enable LHS Review.
- Keep Show all, Hide all inactive, the three color filters and the existing Ungraded filter. Existing tag/search/filter
  sharing, displayed-observation retention, leading displayed-only block, checked selections, and ligand ownership rules
  remain in force. The mockups' omission of existing controls does not authorize removing them.
- Each card offers Use header score to remove its own override. D15 governs changes from the header. A missing metric
  displays unavailable.
- Sorting uses one explicit shared property/score, not each card's potentially different display metric. Numeric scores
  sort numerically; missing/invalid values sort last in either direction. Ties use a deterministic label/observation-ID
  fallback. Preserve the existing leading displayed-only block and sort within each block.
- Source identity is `(dataset/computed set, property key)` when score names can collide. Different units or methods must
  not be merged under one label. Preserve the property's full display name, available description, and units.
- Main design-image clicks retain multi-group add/remove and partial-group completion. After a successful addition or
  completion, focus the clicked design plus its resolved inspiration ligands, not unrelated designs already visible.
  Removing a complete group does not move the camera. Keep horizontal group alignment unless later revised.
- Use the atoms present in the supplied 3D ligand coordinates for mass weighting, including explicit hydrogens and
  isotope masses when present. Do not invent implicit-hydrogen coordinates. Label this coordinate convention in developer
  documentation; validate it against representative client structures. Deduplicate shared observations/dataset copies.
- Individual Center on icons continue to focus just the corresponding visible ligand, using the existing navigator
  action. They do not toggle loading. Inspiration molecule pictures use the existing independent ligand toggle path,
  while the main design picture controls its whole group. Independent inspiration holds must survive group release.
- Keep comment drafts outside virtualized card components, keyed by target and observation. Reflow/filtering/closing
  Review and target/snapshot switches retain drafts in the current page session, without showing another target's text.
  Keep drafts out of saved snapshots/browser storage, label unsaved text clearly, and do not silently submit it. A full
  browser reload clears unsaved drafts; confirmed comments are loaded from the backend.
- Choosing a card light stages a personal grade (D22). **Save comment** submits the grade and written comment
  together. The separate shared-grade indicator and filters use main status.
- The 2D/Interactions switch affects the card content only. Keep score, grade, comment draft, and group visibility
  intact when switching. Starting Interactions selects the design; its previous/next controls traverse that
  design and its deduplicated inspirations, with clear IDs and disabled end arrows. Unavailable diagrams are not empty
  successful interaction results.
- Use the existing NGL classifier for all Review interaction diagrams. With one detector there is no detector selector
  or new detector preference to persist. Keep its provider/version/options in runtime result/cache metadata so the
  interface can be extended later without implementing a second provider now.
- Keep the existing Moorhen 3D Preferences > NGL style interactions setting and default intact. This Review feature
  does not change the 3D contact settings, switch the viewer engine, or initialize another Moorhen/Coot runtime.
- Preserve current authentication behavior for grading/comment writes and the existing DesignDB-preview entry point.
  Future DesignDB permission enforcement is a backend requirement; a frontend disabled state is not authorization.
- Keep existing navigator tag controls. New tag-chip editing/creation implied only by screenshot 4 is outside this
  revision until its behavior is specified. Do not add a second tagging model.

## Current-code findings

These findings describe the source inspected during the original planning task, before stage 1. Older audit documents
remain context, not proof of current behavior. The stage records below document subsequent application changes.

| Area | Current code and implication |
| --- | --- |
| Card/grid | `ReviewCard.js` is a compact 200 x 244 card with a 144 px image region. `ReviewGrid.js` virtualizes fixed-height rows. Richer cards require an intentional size/layout update and draft/override state outside unmounted rows. Preserve bounded mounted/image work. |
| Panel | `RhsReviewPanel.js` renders list actions, grade filters, the grid, and `ReviewDesignDbAction`. It does not yet offer card score selectors, inspiration miniatures, Comments, or interaction mode. |
| Identity/inspirations | `rhsObservations.js` creates unique observation cards with dataset membership; `rhsReviewInspirations.js` resolves inspirations using existing navigator rules and skips unresolved IDs. Reuse those rules for pictures, focus, and future interactions. |
| Images | `MoleculeReviewImage.js`, `reviewImageCache.js`, and `RDKitContext.js` provide lazy RDKit SVG generation/resource disposal and a runtime cache. RDKit is currently loaded from a CDN, not a pinned package in `package.json`; verify the actual available API during the interaction/descriptor spike. No dependency/loading cleanup is part of this revision. |
| Scores/table | Dataset code exposes `numerical_scores`, `text_scores`, and `scoreDatasetMap`. The unified table's extra-column hook currently reads `lhs_extra_columns`, while Review ordering whitelists only the original pose/category sorts. Real RHS payload mapping must be established before reusing any legacy score UI. Do not enable the deliberately disabled mixed LHS activity dispatch. |
| Viewer | `reviewLigandController.js` uses existing display queues with `center: false`; its tests explicitly assert camera preservation. `ReviewCenterButton.js` offers explicit single-ligand focus. Revise only the newly requested automatic Review group focus, after native readiness, with request ownership/cancellation. |
| Grades/comments | `reviewMainStatus.js` posts `main_status: true` to `/api/site_observation_quality/` and validates responses. Existing peer-review code posts `main_status: false`. The local backend model has status, user, timestamp and comment; a new main entry demotes the previous one. Its serializer allows updating only the author's comment, so do not assume a free-standing shared comment field or unrestricted PATCH. |
| Export | `ReviewDesignDbAction.js` currently shows the earlier push-only Coming soon dialog with YES disabled. Replace that preview with the combined Export design; do not implement a write/download substitute. The backend source retains `ComputedSet.submitted_sdf`, which is relevant to a future original-file-preserving exporter. |
| Snapshots | `reviewSettings.js`, root/selection reducers, snapshot shaping/dispatch and their tests already normalize optional Review settings and ownership. New metric/mode choices need additive primitive normalization and old-snapshot defaults. Server grade/comment history must remain server data. |
| Interaction computation | `scripts/contact-detector/entry.js` and the vendored detector compute NGL-derived contacts in a worker, used by the Moorhen path. The active viewer constant is currently `ngl`. Historical contact documentation still says Moorhen is the only viewer; that sentence is stale and is not evidence for this revision's runtime behavior. |
| Existing detector switch | `MoorhenViewerAdapter.configureContactRepresentation` and `setNglStyleInteractions` already choose between the NGL worker and the native Moorhen buffer builder. The installed native path calls Coot `get_h_bonds` through the browser command centre. Its preference is exposed only by the Moorhen host; the NGL host does not supply that Coot runtime. Extract plain analysis results for Review without treating the existing rendering switch as a ready-made standalone detector API. |

Relevant existing tests include `ReviewGrid.test.js`, `RhsReviewPanel.test.js`, `MoleculeReviewImage.test.js`,
`reviewLigandController.test.js`, `reviewMainStatus.test.js`, `ReviewDesignDbAction.test.js`, `RhsSharedFilters.test.js`,
`rhsObservationResult.test.js`, `reviewSettings.test.js`, and snapshot dispatch/shaping tests. Read the affected tests
before each stage; do not remove preservation assertions merely to make a changed implementation pass.

## Frontend interactions: detector and diagram integration

### Findings and choice

| Option | Evidence and fit | Decision for this revision |
| --- | --- | --- |
| RDKit.js alone | Official MinimalLib is a subset of RDKit. The documented molecule API includes SVGs, coordinates, JSON and descriptors; no turnkey protein-ligand interaction diagram API was found. Ligand SMILES alone does not contain the receptor's 3D environment. | Reuse for molecule depiction/descriptors. Do not claim it supplies the illustrated interaction detector/layout. This is an API-review finding, not proof that a custom implementation is impossible. |
| Existing NGL contact worker plus RDKit | A local execution on the existing protein/SDF fixture returned three contacts (types 1, 3, 5), but only endpoint positions, colors, radii and types. The generator retains atom feature sets internally. | Planned NGL detector. Extend its plain output with atom/feature/residue identity while preserving geometry, filters and the generated-source/provenance workflow. |
| Native Moorhen/Coot detector | The current native contact representation requests Coot hydrogen bonds through the Moorhen browser command centre; it does not run the NGL classifier. | Excluded by D13 because of the runtime requirement. No native provider, runtime extraction or initialization work is planned. Existing 3D behavior remains intact. |
| InteractionDrawer | A JavaScript/SVG diagram renderer accepting prepared scene JSON, including atom-pair/aromatic interactions, residue circles and hydrophobic contacts. Its convenience PDB methods use ProteinsPlus, but direct JSON input does not require that service. | Evaluate as the diagram renderer in 6a using locally produced JSON only. It is not a third detector. A small SVG renderer over RDKit is the fallback if packaging, layout, or cleanup is unsuitable; record that choice after the proof. |
| ProLIF | Official `LigNetwork` creates a 2D ligand/residue interaction diagram and exports browser-viewable HTML. It uses Python/RDKit; protein preparation and explicit hydrogens matter. | Rejected for this revision by D11 because it requires backend integration. No installation, service, or prototype is planned. Retain this finding as research history only. |
| PLIP | Official project detects non-covalent protein/ligand contacts and produces atom-level TXT/XML reports plus 3D visualization. Python/OpenBabel deployment is required; its project lists GPL-2.0. | Also requires backend integration, so it is not a replacement implementation track. A separate 2D renderer would still be needed. |

**Product decision after D13:** implement browser-side NGL contact calculation and render its results in the cards.
Backend changes, ProLIF, Python, native Coot analysis and external structure-analysis services remain out of scope.
Reuse existing coordinate APIs/files; downloading those existing inputs is compatible with frontend-only computation.
Show Coming soon until the NGL diagram path is implemented and validated. A working diagram must distinguish no
contacts, missing structures, unsupported input, pending work and errors. Keep the switch back to 2D usable in every state.

### NGL contact-data and runtime contract

The implementation reuses the pinned NGL-derived classifier in the existing computation worker. It supports hydrogen
and weak hydrogen bonds, ionic/aromatic interactions, halogen bonds and metal coordination; hydrophobic/water/backbone
contacts depend on explicit options. Record the actual diagram calculation profile and supported categories. Match
the current NGL 3D settings when comparing results, and do not silently change those scene settings to fill the diagram.

- Introduce a side-neutral analysis interface under the viewer/contact boundary: capabilities, asynchronous calculation
  and disposal/cancellation, with a single `ngl` implementation. Request/response structures contain only serializable
  data, not native NGL structures, meshes, stores or promises. Future extensibility does not require another provider now.
- Inputs identify the target/observation, exact 3D ligand and receptor sources, model/chain/alternate conformer and
  supported detector settings. Resolve each inspiration's own receptor pairing. Do not infer contacts from its SMILES
  or use whichever protein happens to be visible in the main viewer.
- Results carry provider/version/settings and input hashes, supported categories and warnings, stable ligand atom or
  ring/feature references, residue name/number/insertion code/chain/model, contact type and distance where meaningful.
  Preserve atom-to-atom versus ring-centroid distance semantics and distinguish direct water contacts from bridges.
- Keep stable source atom IDs across the original ligand SDF, NGL input and RDKit depiction. Generate 2D coordinates
  on a separate RDKit molecule from that same SDF; map hydrogen removal/reordering explicitly. The existing SMILES SVG
  cache is not proof of atom-order equivalence. Never change the coordinates of the rendered 3D ligand to draw a diagram.
- Calculate independently of scene visibility using existing coordinate fetching and the computation worker. Reuse
  already available inputs where safe; do not require displaying a protein/complex, mount a hidden 3D viewer, or
  mutate live scene molecules merely to obtain a diagram. Parsed analysis structures are disposed by their worker owner.
- Reuse current RDKit.js initialization and disposal. D13 excludes adding a Moorhen/Coot runtime; it does not remove
  the RDKit WASM already used by the frontend for molecule drawings. Preserve current worker/asset deployment and
  report startup failure visibly without changing `VIEWER_ENGINE` or adding backend configuration.
- Compute only when Interactions is requested for a visible card/member. Share identical pending work, bound concurrency
  and runtime cache size, and key caches by provider/version/options and both coordinate inputs.
- Abort/detach stale requests on member/options/target/snapshot changes. Generation checks prevent late results from
  replacing a new diagram; actual worker/native cleanup must still finish. Coordinate with active 3D rendering and
  teardown so analysis neither blocks unrelated readiness nor disposes live scene resources.
- Keep contact graphs, SVGs and runtime handles out of Redux snapshots. Persist only primitive card mode/member choices
  and any implemented user-facing options. Preserve current 3D scene, camera and Review group ownership.

### Gate before replacing Coming soon

Stage 6 now plans this implementation. Before exposing a real NGL diagram, its calculation/renderer path must establish:

1. Correct receptor/ligand 3D pairing and coordinate frame for each design and inspiration, including computed sets.
   Use each observation's intended receptor environment; do not automatically borrow the displayed design's protein.
2. Stable ligand atom/ring-to-2D mapping, residue name/number/chain/model identity, waters, metals, alternate conformers,
   and supported contact types. A water-mediated bridge is not the same as a direct water hydrogen bond.
3. Readable layout on actual card dimensions, clear legend and interaction types, and distinguishable no-interactions,
   unsupported-input, missing-structure, pending, failed, and unavailable states.
4. Reference structures with chemically reviewed expected contacts, including hydrogen, aromatic, ionic, water and
   metal cases. Detector output agreement alone does not establish chemical correctness or screenshot parity.
5. Lazy execution, bounded concurrency/cache growth, cancellation on target/snapshot changes, disposal of native/RDKit
   resources, and responsive scrolling. No extra main-view canvas or renderer ownership.
6. A frontend-only execution/deployment path with compatible dependencies and worker/resource cleanup. Do not introduce
   a backend service, Python runtime, native Coot analysis, or public structure-analysis upload as a workaround.

Retain Coming soon until the NGL path has passed its gate. Implementing only the toggle does not complete stage 6 under
D13. Record actual native/browser results and unavailable fixture/chemistry cases. Do not quietly downgrade to unlabeled
distance contacts. Moorhen detection is not a remaining stage-6 dependency.

### Primary references consulted on 2026-11-25

- [RDKit.js MinimalLib overview](https://rdkitjs.com/docs/index.html) and
  [molecule API](https://rdkitjs.com/docs/interfaces/Mol.html).
- [InteractionDrawer source](https://github.com/rareylab/InteractionDrawer),
  [local JSON setup](https://github.com/rareylab/InteractionDrawer/blob/main/help/Setup.md), and
  [scene format](https://github.com/rareylab/InteractionDrawer/blob/main/help/JSON.md).
- [ProLIF LigNetwork API](https://prolif.readthedocs.io/en/stable/source/modules/plotting.html),
  [docking and protein preparation](https://prolif.readthedocs.io/en/stable/notebooks/docking.html), and
  [installation](https://prolif.readthedocs.io/en/stable/source/installation.html).
- [ProLIF source project](https://github.com/chemosim-lab/ProLIF) (Apache-2.0 listed by the project).
- [PLIP source project](https://github.com/pharmai/plip) and
  [official detection/output documentation](https://github.com/pharmai/plip/blob/master/DOCUMENTATION.md).
- Local `scripts/contact-detector/entry.js`, `js/viewer/contacts/vendor/README.md`, detector output/reference tests,
  `MoorhenViewerAdapter.js`, `moorhenInteractionsNative.test.js`, and `useMoorhenInteractionPreferences.js`/tests.

## Stage sequence and progress

Each implementation stage is a runnable increment. Stages 1-4 establish data/UI/viewer behavior; 5-7 can progress
independently once their prerequisites exist. Stage 8 follows all new settings; stage 9 follows all implemented stages.
Do not block frontend stages on absent export endpoints. Stage 6 is now the frontend interaction implementation track;
it has sub-stages 6a-6d. No backend interaction service, ProLIF integration or native Moorhen detector is planned.

| Stage | Deliverable | Dependencies | Status |
| --- | --- | --- | --- |
| Planning | Specification, decisions, library findings, documentation workflow | User clarifications/current code | COMPLETE: documentation and local computation checks only |
| 1 | Review data contract for IDs, inspirations, scores and descriptors | Decisions above | IMPLEMENTED: automated and local live checks PASS; user acceptance pending |
| 2 | Richer cards, inspiration miniatures, linked IDs and center controls | 1 | IMPLEMENTED: 68 tests, build/assets/lint and local Chrome checks PASS; user acceptance pending |
| 3 | Header/card score selection and shared card/table sorting | 1-2 | IMPLEMENTED: initial 115 tests, build/assets/lint and local Edge checks PASS. See follow-ups for D15 and subsequent checks. User acceptance pending. |
| 4 | Automatic mass-weighted Review group focus | 1-2, D3 | IMPLEMENTED. 228 automated tests passed. Local Chrome verified the physical center, interruption and removal on A71EV2A. User acceptance pending. |
| 5 | Save grades immediately and written comments separately | 2, D21, existing quality API | IMPLEMENTED. User acceptance pending. Earlier review workflows are recorded below. |
| 6 | Frontend interaction diagrams using the NGL detector | 6a-6d below | IMPLEMENTED; reference and live checks below, user acceptance pending |
| 6a | Shared contact contract, RDKit mapping and renderer proof | Stage 1 data contract; fixture proof may run independently of card UI | IMPLEMENTED; browser proof passed |
| 6b | NGL detector metadata provider | 6a | IMPLEMENTED; existing geometry and new identities verified |
| 6c | Diagrams, 2D toggle and design/inspiration navigation | 2, 6a-6b | IMPLEMENTED; Django-backed Edge checks passed |
| 6d | NGL contact parity, scientific and resource verification | 6b-6c | REFERENCE AND LOCAL CHECKS COMPLETE; large native target and user acceptance pending |
| 7 | Combined Export preview, both destinations Coming soon | 2, D2/D6/D8 | IMPLEMENTED on 2026-11-26. User acceptance pending. |
| 8 | New settings persistence, legacy defaults and target/snapshot cleanup | Implemented settings from 3-7 | IMPLEMENTED on 2026-11-26. User acceptance pending. |
| 9 | Native integration, performance and final acceptance record | 1-8 | Agent checks complete on 2026-11-26. Immediate snapshot save after rotation failed. User acceptance pending. |
| Deferred | SDF/DesignDB integrations | Actual export endpoints | COMING SOON; frontend interactions are now planned in stage 6, without ProLIF/backend changes |

### Stage 1. Establish the review data contract

**Deliverable:** derive one stable card model per observation: display/design/compound IDs, source membership,
resolved inspirations with labels/SMILES, available score definitions and typed values, and descriptor input. Reuse
the existing RHS observation projection/resolver rather than introducing a separate review universe.

Inspect actual RHS payloads when the server is available. Identify legacy/synthetic observations and dataset-only
records. Preserve explicit computed-set inspiration precedence and existing fallbacks. Qualify colliding score names
by source. Reuse existing molecular weight when its meaning is known; otherwise compute the chosen standard molecular
weight descriptor once per unique molecule with RDKit, dispose handles, and keep descriptor caches out of snapshots.
Do not confuse molecular weight sorting with the 3D physical mass-weighted focus calculation in stage 4.

**Automated checks:** pure projections for multiple datasets, duplicate membership, missing/orphan records, synthetic
poses, explicit/legacy inspirations, score zero/negative/null/text/type collisions, and malformed SMILES. Verify stable
identities and no new whole-list scan per card/render acknowledgement. Keep nearest RHS projection/resolver tests.

**Quick manual checks after completion:**

1. Compare a design with several inspirations against the navigator: IDs and inspiration count agree.
2. Use two datasets and a design in multiple tags: no duplicate observation cards; distinct observations remain separate.
3. Inspect a score of zero, a negative value and an unavailable value: none is mistaken for missing/another source.
4. Open an orphan/synthetic or missing-image observation: Review remains usable with a clear fallback.

**Actual implementation/testing record (2026-11-25): IMPLEMENTED; user acceptance pending.** Review now consumes the
enriched observation model while retaining its existing card appearance, ordering, filters and viewer actions. Linked
IDs/inspiration miniatures belong to stage 2; visible score selectors and descriptor sorting belong to stage 3. No
interaction, export, grading, camera, snapshot-format or backend implementation was added in this stage.

Implementation and decisions:

- Added `js/components/preview/review/reviewDataModel.js`. It reuses `selectRhsObservationData`,
  `createRhsReviewItems` and `getComputedInspirationsForPose`; the existing RHS observation universe remains authoritative.
  Each item retains its original observation/pose/dataset fields and adds `designId`, `compoundId`, `compoundCode`,
  `smiles`, `poseId`, source labels, resolved inspiration summaries, `missingInspirationIds`, `scores` and
  `descriptorInput`. A `byId` index projects these models into the existing full filtered/sorted Review order.
- Metric identity is the JSON tuple `[source.kind, source.id, property, dataType, unit]`. Computed sets, result uploads
  and legacy dataset scores remain distinguishable, including duplicate names/types/units. Values retain raw input,
  availability/reason, numeric modifier and contributing records. Zero/negative values remain numeric; text remains text;
  missing, malformed and parsing-error values remain unavailable. Conflicting repeated values are explicitly
  `multiple-values`, without averaging. Qualified numeric measurements are not treated as exact sortable values.
- Dataset copies supply their own legacy `numerical_scores`/`text_scores`, avoiding loss of source-specific values when
  the canonical observation wins identity resolution. Synthetic `_id` fields are excluded. Observation-specific results
  stay with that observation; compound results can serve its observations without copying results from another known
  computed-set membership. Target property definitions exclude results from other targets, including when the current
  target has no definitions. Existing inspiration precedence/fallbacks remain unchanged; unresolved IDs are reported.
- Added `reviewDataApi.js` after read-only inspection of the actual local payloads. The existing
  `/api/activity_data/?result_upload__target=1` read returns **0** for this fixture because its **25** results belong to
  `computed_set`, not `result_upload`. The backend supports observation/compound activity filters, but does not support
  a bulk computed-set/target filter (unknown `target` filters are ignored). Review therefore reads
  `/api/assay_data_property/?target=<id>` plus unique `site_observation` and `compound` activity requests, follows
  pagination and deduplicates result IDs. It uses the existing no-cache/CSRF API wrapper with a **four-request pool**,
  including pagination. The deliberately disabled mixed LHS activity dispatch is untouched; no endpoint was invented.
- Added `useRhsReviewData.js` and connected it in `RhsReviewPanel.js`. Request identity depends on the target and unique
  observation/compound membership, rather than search/sort/viewer acknowledgements. Closing Review, replacing inputs
  or a failure stops scheduling queued/page requests; already in-flight GETs may finish, but stale results are ignored.
  Reopening performs fresh reads. Failure retains basic cards and exposes load/error/retry state for the later score UI.
- Added `reviewDescriptors.js`: explicit positive finite `mw`, `mol_wt` or `molecular_weight` fields can supply molecular
  weight; arbitrary imported score names do not. The fallback is RDKit's standard `amw` in **g/mol**, calculated only
  when a descriptor consumer requests it. It always deletes allocated molecules, returns explicit pending/unavailable
  results and caches plain results by module/SMILES in a **512-entry LRU**. Missing-module results are not cached. This
  helper is ready for stage 3; merely opening Review does not eagerly calculate all descriptors. It is separate from
  the future stage-4 coordinate-based mass center.
- The memoized selector preserves model/item identity across unrelated viewer, quality and selection acknowledgements;
  observations, results and legacy dataset copies are indexed once per relevant input change. All new fetched data,
  derived indices and descriptor caches stay outside Redux/snapshots. No dependency, RDKit-loading or viewer lifecycle
  changes were needed. Current API limitations still require one metadata request plus unique observation/compound
  reads per Review mount; concurrency is bounded, but large targets may need a future bulk backend read for efficiency.
- Added `reviewDataModel.test.js`, `reviewDataApi.test.js`, `reviewDescriptors.test.js` and `useRhsReviewData.test.js`.
  Existing `RhsReviewPanel.test.js`, `RhsSharedFilters.test.js` and `reviewLigandController.test.js` mock the new read-only
  score service to preserve their original scope/assertions. The dedicated loader/hook tests exercise its behavior.

Automated verification (Node **24.18.0**, Corepack Yarn **4.17.1**):

| Check | Result and evidence |
| --- | --- |
| Final focused Jest command below | **PASS: 8 suites / 50 tests**, 136.197 s. Covers real/legacy model shapes, duplicate membership, orphan/synthetic rows, inspiration precedence, source/type/unit collisions, zero/negative/missing/text/invalid values, target isolation, pagination/concurrency/failure/ownership, request identity, retries and descriptor disposal/cache behavior. |
| Broader integration command below | **PASS: 12 suites / 131 tests**, 240.765 s. Existing card/image/virtualization, panel/shared filters, group ownership, retention, grade state, workspace and viewer/layout checks. This ran before the final empty-target-definition guard and request-key memoization; the final focused run includes those changes and reruns both panel/filter suites. |
| `corepack yarn build` | **PASS**, 62.018 s; final `main-cfcb810e7652b6d8f4a3.js`, backend stats contract validated. Two existing Webpack asset/entrypoint size warnings; no new build errors. |
| `corepack yarn verify:moorhen-assets` | **PASS: 275 files / 114,450,225 bytes** verified after the final build. |
| Targeted `corepack yarn exec eslint` on all new production/test files and the four modified panel/test files | **PASS: 0 errors / 0 warnings**. |
| Targeted `corepack yarn exec prettier --check` on the same 12 JavaScript files; plan/link/whitespace checks and `git -c core.safecrlf=false diff --check` | **PASS**. New plan retains LF line endings and valid local Markdown links. |
| Full repository Jest suite / Cypress | **NOT RUN**; targeted foundation and integration suites were used. Cypress was not configured or invoked against any remote stack. |

Final focused command:

```powershell
corepack yarn test:ci --runTestsByPath js/components/preview/review/reviewDescriptors.test.js js/components/preview/review/reviewDataApi.test.js js/components/preview/review/reviewDataModel.test.js js/components/preview/review/useRhsReviewData.test.js js/components/preview/molecule/utils/rhsObservations.test.js js/components/preview/molecule/utils/computedInspirations.test.js js/components/preview/review/RhsReviewPanel.test.js js/components/preview/review/RhsSharedFilters.test.js
```

Broader integration command:

```powershell
corepack yarn test:ci --runTestsByPath js/components/preview/review/RhsReviewPanel.test.js js/components/preview/review/RhsSharedFilters.test.js js/components/preview/review/reviewLigandController.test.js js/components/preview/review/ReviewWorkspace.test.js js/components/preview/review/ReviewGrid.test.js js/components/preview/review/MoleculeReviewImage.test.js js/components/preview/review/rhsObservationResult.test.js js/components/preview/review/rhsShowAll.test.js js/components/preview/review/rhsReviewRetention.test.js js/components/preview/review/reviewMainStatus.test.js js/components/moorhenView/MoorhenView.test.js js/components/preview/useUpdateGridLayout.test.js
```

Read-only real-data/runtime checks:

- **PASS:** actual loader and projection functions against local `http://127.0.0.1:8080`, target **1 / A71EV2A**:
  **930 observations, five virtual design cards, one computed set, 25 result records and five qualified metrics**.
  Confirmed `Energy`, `scratch_subdir`, `fragmenstein_runtime`, `fragmenstein_outcome` and `fragmenstein_mode`.
  For v1a, design ID **P810**, compound **715**, inspiration IDs **3, 10**, Energy **-36.665237**; all five designs
  retained their own values and identities. The raw current observation has no molecular-weight/legacy score fields;
  compatibility variants are covered by fixtures rather than claimed as live passes.
- **PASS:** actual RDKit WASM from the existing CDN distribution, package **2026.9.2**, toolkit **2026.09.2**, using the
  production descriptor helper: ethanol **46.069 g/mol**, `[13CH4]` **17.03535484 g/mol**, malformed SMILES explicitly
  unavailable. A repeated ethanol lookup reused its plain cached result; three allocation attempts produced two native
  handles, both deleted and verified with `isDeleted()`. No dependency/source installation or CDN configuration change.
- Local evidence is retained in ignored `bundles/review-revision-step1-live.json`,
  `bundles/review-revision-step1-descriptors.json` and the matching focused/integration/build/assets/lint logs. These are
  local verification artifacts, not committed source or a requirement to preserve generated bundles.

Agent Chrome checks on the final production bundle through the Django page
`http://127.0.0.1:8080/viewer/react/preview/target/A71EV2A/tas/lb18145-1`:

- **PASS:** target load; open Designs > Review; v1a-v5a cards and molecule images appear. The panel remains the existing
  compact UI, as intended for this data stage. No JavaScript console errors were observed.
- **PASS:** network inspection showed **11 score GETs per Review mount**, all **200** (one metadata, five observation,
  five compound). Search/filter changes did not refetch scores; close/reopen performed fresh reads (**22 successful
  score reads across two mounts**). Network instrumentation was disabled after inspection.
- **PASS:** Green filter showed only v1a with matching navigator counts; Show all restored all five. RHS search `v3a`
  showed only v3a in Review; Show all restored all five. A broad query such as `v2` also matches the shared upload name
  `openbind_a71ev2a...`, so it is not a suitable single-card search fixture under existing search semantics.
- **PASS:** close/reopen retained a usable panel; adding v1a's ligand group completed and enabled Center on; releasing
  it completed and disabled Center on. No card remained busy and no dialog remained open. No backend mutations were
  performed. The logged-out session retained its existing disabled write controls. The existing service-health toast
  was visible on initial load; it was not a JavaScript failure.
- **NOT RUN:** native multiple-dataset/colliding-score, malformed-image/orphan and second-target scenarios; the available
  real fixture contains one computed set and five valid design images. Automated fixtures cover those data contracts.
  Extended memory runs, snapshot save/restore, transfer, layout/resizing and camera-parity acceptance were not repeated
  for this data-only implementation; their broader stage-9/native gates remain pending. Zero/missing score rendering
  cannot yet be checked in the UI because visible score controls arrive in stage 3.

Recommended manual checks now (user acceptance **PENDING**):

1. Reload A71EV2A and open Designs > Review: the same v1a-v5a cards/images appear as in the navigator.
2. Search `v3a`, try the Green filter, then Show all: Review and navigator return the same observation set each time.
3. Close/reopen Review and add/remove one design group: loading finishes and existing scene controls remain usable.
4. When a multi-dataset fixture is available, check shared tag/dataset membership produces one card per observation.
   Revisit visible ID/inspiration and zero/negative/unavailable-score checks after stages 2 and 3 expose those fields.

### Stage 2. Build the richer card and inspiration section

**Deliverable:** resize the card intentionally for the screenshot's content, retaining wrapping/virtualized rows.
Place the linked design ID, main 2D image/center icon, inspiration miniatures with linked IDs and their own center
icons, score row, grade controls and Comments area. Later-stage rows may use clear unavailable placeholders until
their behavior is implemented. Keep the panel close/list controls accessible at small sizes.

Main pictures keep the current group controller. Inspiration pictures use the existing independent ligand action;
do not turn a miniature click into release of the design group. Links open the relevant existing detail view without
stealing the navigator's dialog ownership or toggling the scene. Center icons are enabled only for an acknowledged
visible ligand. All inspirations remain reachable when there are more than fit in one row; missing molecules/IDs are
explicitly unavailable. Keep image work lazy and bounded. Do not add a viewer per thumbnail.

**Automated checks:** update `ReviewGrid`/card/panel tests for real row dimensions, resize, overscan, all rows reachable,
lazy inspiration work, link/action separation, stable refs, keyboard labels and dialog ownership. Exercise two designs
sharing an inspiration and an independently held inspiration when toggling the new miniatures.

**Quick manual checks after completion:**

1. Open/resize Review: images and controls fit; scroll to the last row without mounting/loading every image at once.
2. Open design and inspiration IDs: correct details appear and the viewer's structures do not change.
3. Use each Center on icon after loading its ligand; only that ligand is focused. Hidden-ligand controls explain why unavailable.
4. Toggle an inspiration picture, then release its design group: independently held/shared inspirations survive correctly.

**Actual implementation/testing record (2026-11-25): IMPLEMENTED; user acceptance pending.** Review now shows larger
cards with linked design IDs, design and inspiration pictures, individual Center on controls, inspiration counts, the
existing immediate grade controls, and explicit score/comment placeholders. Stages 3-9 remain unimplemented.

Implementation and decisions:

- `ReviewCard.js` now uses a **360 x 584 px** card, a **180 px** main-image region and a centered observation/design-ID
  header. `ReviewGrid.js` retains measured wrapping, one overscan row, stable observation keys and scroll-reset rules;
  its row stride is now **600 px**, including the existing 16 px gap. Cards shrink when the viewport is narrower than
  one card. The named, keyboard-focusable details region can scroll if content exceeds its allocated height, keeping
  narrow/long content reachable without overlapping the next virtual row. The single main viewer is unchanged.
- Added `ReviewCardDetails.js` and connected it through `RhsReviewPanel.js`. The score row says **Score selection coming
  soon**; the disabled two-line Comments field says **Comment saving coming soon**. It accepts no draft until the real
  stage-5 save/draft lifecycle exists. `ReviewStatusControls` is reused unchanged, including immediate saves, the shared
  summary/history, login behavior and feedback. No placeholder performs a write.
- Added `ReviewInspirations.js`: a **132 px** inspiration section with a horizontally scrollable, keyboard-focusable
  strip, **144 px** miniatures and **8 px** gaps. It mounts only the visible horizontal window plus one item on either
  side, remeasures through a cleaned-up `ResizeObserver`, and preserves scroll for unchanged membership. Off-window
  miniatures do not mount `MoleculeReviewImage`; its existing lazy RDKit generation/cache/disposal remains in use.
  Empty inspiration sets and unresolved IDs have explicit unavailable text; missing molecule images use the existing
  image fallback. All IDs remain reachable by scrolling, rather than truncating the inspiration array.
- Added `ReviewObservationLink.js`. Underlined buttons open the existing navigator **`CopyDataTable` properties view**
  inside a Review-owned dialog, using the chosen observation's SMILES/code/aliases. The navigator's shared observation
  dialog, anchor and Redux ownership are not acquired or changed. This wrapper is intentional: reusing the global
  `ObservationsDialog` would take ownership from a navigator and expose pose-editing/navigation behavior unrelated to
  these links. Clicking or pressing Enter on an ID does not toggle a ligand. Closing or unmounting the card cleans up
  its own dialog. Long IDs retain their full accessible label/tooltip. Virtual observations with no `code` use their
  display name; optional identifier fields and repeated configured aliases are normalized for this table only.
- Main pictures still use the existing group controller. Added `ReviewInspirationImage.js` and
  `reviewInspirationController.js`, hosted above the closable/virtualized panel in `ReviewLigandProvider.js`.
  Miniatures dispatch the existing **independent global** `addLigand`/`removeLigand` actions with centering and vector
  removal disabled. Dataset copies retain their independent paths. These intents remain external to the group
  controller, so its existing ownership logic retains independently held inspirations when a design group is released.
  Requests for the same inspiration share pending feedback, await the existing rendering/disposal receipts, expose
  retryable errors and survive card unmount/Review close. Target/snapshot revision changes or provider teardown cancel
  obsolete feedback ownership; native resources and queue cleanup remain owned by the existing viewer/display hooks.
  Pending/error records contain plain runtime feedback only and are not serialized into snapshots.
- Extracted the visible-ligand lookup to `reviewLigandState.js` and reused it in `ReviewCenterButton.js`. Center on
  requires a visible registered ligand and an acknowledged queue intent, and is disabled during queued load/removal.
  The existing single-ligand navigator centering thunk is unchanged and can focus a matching global/dataset object.
  Miniature selection reflects actual visible global resources, including a resource retained after failed deletion;
  this lets a retry finish deletion instead of incorrectly issuing an add against a still-selected object. Disabled
  center controls now explain that the ligand must finish rendering first. New tooltip text lives in
  `tooltips/tooltips.json` under the existing Review path.
- Added `ReviewInspirations.test.js`, updated the real geometry expectations in `ReviewGrid.test.js`, and extended
  `reviewLigandController.test.js` through the real application queues/native test runtime. Existing assertions remain,
  including shared ownership, circular native references, disposal, dataset paths and snapshot behavior. Two long
  multi-action panel scenarios use a 15-second test budget after the richer DOM exceeded the old five-second budget;
  the final command uses that budget consistently. No assertion or native-readiness wait was removed.

Automated verification (Node **24.18.0**, Corepack Yarn **4.17.1**):

| Check | Result and evidence |
| --- | --- |
| Final Jest command below | **PASS: 9 suites / 68 tests**, **193.206 s**. Includes richer cards/links, source fallbacks, dialog ownership, shared filters, group/miniature queues and retry after remount, image generation, workspace, original navigator-dialog ownership and viewer boundary checks. |
| Large-list fixtures | **PASS:** 10,000 design cards, last row reachable, at most four mounted cards in the tested 640 x 448 viewport while scrolling. A separate 10,000-inspiration strip mounts three images initially at 300 px and at most four mid-scroll; the last ID remains reachable after narrowing to 144 px. Observers disconnect on unmount. These are automated resource bounds, not a 10,000-item native-browser benchmark. |
| `corepack yarn build` | **PASS**, **55.322 s**; final **`main-b9efe80b9c84d6f758fe.js`**, backend stats contract validated. The same two Webpack asset/entrypoint size warnings remain. |
| `corepack yarn verify:moorhen-assets` | **PASS: 275 files / 114,450,225 bytes** verified after the final build. |
| `corepack yarn exec eslint` on the 15 stage-2 JavaScript production/test files | **PASS: 0 errors / 0 warnings**. |
| Targeted `corepack yarn exec prettier --check` on the same 15 files; plan status/local links/LF/whitespace checks; `git -c core.safecrlf=false diff --check` | **PASS**. |
| Full repository Jest suite / Cypress | **NOT RUN**; the relevant card, queue, layout, dialog and boundary suites were used. No remote stack, authentication or Cypress mutation workflow was invoked. |

```powershell
corepack yarn test:ci --testTimeout=15000 --runTestsByPath js/components/preview/review/ReviewInspirations.test.js js/components/preview/review/ReviewGrid.test.js js/components/preview/review/RhsReviewPanel.test.js js/components/preview/review/reviewLigandController.test.js js/components/preview/review/RhsSharedFilters.test.js js/components/preview/review/MoleculeReviewImage.test.js js/components/preview/review/ReviewWorkspace.test.js js/components/preview/molecule/observationUnifiedView/table/views/observationsView.test.js js/viewer/viewerBoundary.test.js
```

Intermediate checks exposed a properties-dialog test using the wrong accessible name (MUI names the dialog from its
title), a conflicting native `title` on a RichTooltip child, the old five-second scenario budget, and retry after a
failed miniature deletion. The final implementation/tests address each; the final nine-suite run has no console
error/warning output. Local logs remain under ignored `bundles/review-revision-step2-*`, including
`verified-tests.log`, `production.log`, `assets.log` and `lint-final.log`; generated evidence is not committed source.

Agent Chrome checks on the final production bundle through the Django page
`http://127.0.0.1:8080/viewer/react/preview/target/A71EV2A/tas/lb18145-1`:

- **PASS:** loaded target **A71EV2A / 1**, opened Designs > Review, confirmed all five design cards and their linked
  IDs (**P810, P944, P1410, P1411, P2537**), molecule images and inspiration counts (**2, 3, 2, 2, 2**).
  Measured **360 x 584 px** cards on the default wide viewport. The initial service-health toast is an existing backend
  health notice; no JavaScript console errors were observed in the final session.
- **PASS:** design ID opened **P810 — v1a**, with the correct SMILES and the virtual-code fallback **v1a**. Inspiration
  **A71EV2A-x0229b** opened its own SMILES, observation code **x0229b** and compound code **Z426041412**. Closing details
  returned to Review without changing which design ligands were displayed. Enter on the third inspiration's ID also
  opened the correct dialog; its strip scrolled to **88 px**, proving the overflowing third miniature remains reachable.
- **PASS:** dragged the existing Review divider to enlarge the panel; the thumbnail viewport grew from **246 to
  643 px**, making the full card visible. Checked temporary **900 x 900** and **320 x 850** browser viewports. At the
  narrow size, cards shrank to **274 px** with **274 px scrollWidth/clientWidth**, and keyboard End reached v5a at the
  final row (**scrollTop 2808 / scrollHeight 2984 / height 176**). Only v4a/v5a remained mounted there. After a viewport
  change, measurements were allowed to settle before the final End check. Restored the browser's default viewport.
- **PASS:** independently displayed x0229b from v1a's miniature and used its enabled Center on. Added v1a and used its
  separate design Center on, then added v2a (which shares x0229b in this disposable fixture). Releasing v1a retained the
  shared inspiration; releasing v2a still retained the independent hold. Removing that hold disabled its Center on;
  both design centers stayed disabled. The initially displayed LHS ligand/protein remained. Automatic group centering
  is deliberately deferred to stage 4; only explicit target icons moved the camera.
- **PASS:** close/reopen restored usable cards and their current scene state; no busy image button or details dialog
  remained at the end. Visually inspected the full richer-card layout after resizing. Score/comment unavailable text
  is present; write controls retain their logged-out disabled state. No backend data writes were performed.
- **NOT RUN:** live authentication/grade writes, artificial native load/disposal failures, missing-image/unresolved-ID
  backend fixtures, a second target, extended tab-memory runs, and native snapshot save/restore or pose-transfer
  acceptance. Automated fixtures cover missing content, failure/retry, dialog ownership and existing snapshot/queue
  regressions; those broader live/resource checks remain part of stage 9. There was no new backend, dependency,
  interaction detector, automatic mass-centering or export integration in this stage.

Recommended manual checks now (user acceptance **PENDING**):

1. Open Review, enlarge/shrink it and scroll to the last design. Check that long inspiration lists scroll horizontally
   and that the score/comment placeholders and grade controls remain reachable.
2. Open a design ID and an inspiration ID, including with Enter. Confirm their codes/SMILES and close the popup; the
   scene and any navigator-owned dialog should retain their state.
3. Display a hidden inspiration using its miniature, then use its Center on. Add its design group and compare the
   design's Center on; each target icon should focus only its own visible ligand.
4. Display a shared inspiration independently, activate both design groups and release them in turn. The independent
   inspiration should remain until its miniature is switched off. Close/reopen Review once during this sequence.

#### Stage-2 follow-up: compact cards and initial pane height (2026-11-25)

**Status: IMPLEMENTED; user acceptance pending.** The user requested a small aesthetic gap below Comments and an initial
pane tall enough for one complete row. The subsequent clarification explicitly retains snapshot height persistence:
a normal target-page reload uses the default; loading/reloading a snapshot uses that snapshot's saved height (D14).

Implementation:

- `ReviewCard.js`: reduced the fixed card height from **584 to 540 px**, retaining its 360 px width and the existing
  image/inspiration/control geometry. Native measurement shows **10 px** below the comment field instead of the large
  empty footer. The full details area fits without an inner scrollbar at the tested default width. Grid row stride
  becomes **556 px**, including the retained 16 px gap; virtualization and last-row reachability are unchanged.
- `reviewSettings.js`: increased the initial height estimate from **376 to 670 px**. `ReviewGrid.js` reports its measured
  viewport and the card-row height through `ReviewContext`. `ReviewWorkspace.js` measures the remaining panel controls
  and fits exactly one full row, accounting for header/footer/padding and toolbar wrapping rather than assuming that
  their heights never change. Equality guards avoid redundant sizing updates.
- A fresh default view can auto-fit. Manual drag disables auto-fitting and writes the requested height through the
  existing `SET_REVIEW_SETTINGS` action to **`selectionReducers.review.height`**. Both the close icon and the Review
  toggle retain it. Saving/restoring uses the existing snapshot schema and full/in-place restore paths unchanged.
  The automatic/manual measurement marker and DOM refs stay runtime-only. A normal reload creates fresh default
  settings; a loaded snapshot's explicit height remains authoritative, including a saved value equal to 670 px.
- The earlier interpretation that height should be excluded from snapshot restoration was withdrawn after the user's
  clarification, before completion. No snapshot payload migration or changes to snapshot shaping/dispatch were made.
  Existing snapshot-height assertions remain and the new workspace tests cover explicit restoration, default reload,
  measured toolbar changes, manual sizing to the exact default number, and saveable resize state.
- Kept the existing 160 px minimum and available-workspace clamp, including the upper viewer's reserved space. When a
  short window cannot accommodate the upper workspace plus the full row, Review remains scrollable; the requested
  height is retained and can fit again when space returns. No viewer remount, camera change, scene action or backend
  mutation is introduced by sizing. Added the clarified height contract to root `AGENTS.md` for later stages.
- Updated `ReviewGrid.test.js` for the shorter real row geometry and extended `ReviewWorkspace.test.js` with the actual
  grid/context measurement flow. The initial grid check caught a stale mounted-row count tied to the old stride; its
  expected count/position was updated to the new geometry. No scroll/ownership/persistence assertion was removed.

Verification:

| Check | Result |
| --- | --- |
| Final layout/snapshot Jest command below | **PASS: 7 suites / 32 tests**, **32.555 s**. Covers measured one-row sizing, resize retention, fresh-page reset, snapshot heights, shorter-row virtualization, full/in-place snapshot compatibility and retained viewer/layout behavior. |
| `corepack yarn build` | **PASS**, **54.632 s**; **`main-794a6045c72e3be2c774.js`**, backend bundle-stats contract validated. Two existing Webpack asset/entrypoint size warnings remain. Production source is unchanged after this build; subsequent edits add tests/documentation only. |
| `corepack yarn verify:moorhen-assets` | **PASS: 275 files / 114,450,225 bytes** after the build. |
| Targeted `corepack yarn exec eslint` and `corepack yarn exec prettier --check` on the six changed JavaScript files | **PASS: 0 lint errors/warnings**, all matched files formatted. |
| Plan links/LF/whitespace and `git -c core.safecrlf=false diff --check` | **PASS**. Earlier stage records remain intact. |
| Full repository suite / Cypress | **NOT RUN**; the relevant layout, settings, snapshot and retained-viewer suites were used. |

```powershell
corepack yarn test:ci --testTimeout=15000 --runTestsByPath js/components/preview/review/ReviewGrid.test.js js/components/preview/review/ReviewWorkspace.test.js js/constants/reviewSettings.test.js js/components/snapshot/redux/utilitySnapshotShapes.test.js js/components/snapshot/redux/dispatchActions.test.js js/components/moorhenView/MoorhenView.test.js js/components/preview/useUpdateGridLayout.test.js
```

Agent Chrome checks on local **A71EV2A** through the normal target URL and the final production bundle:

- **PASS:** first Review open measured **670 px** for the pane and **540 px clientHeight/scrollHeight** for the card
  viewport: exactly one complete row, without vertical scrolling on this fixture. All five cards measured **540 px**,
  their details regions **282 px clientHeight/scrollHeight**, with **10 px** below Comments. Visually checked the fully
  painted layout and complete comment underline. A preliminary 536 px draft exposed three pixels of inner overflow;
  increasing to 540 px resolved it while keeping the small footer gap.
- **PASS:** dragged the divider to **383 px**; close-icon/reopen and Review-toggle close/reopen both retained **383 px**.
  Reloaded the normal target page, reopened Designs > Review and measured **670 px / 540 px** again. The existing scene
  remained usable while opening/closing/resizing; no new console errors were observed. Existing service-health toast
  remains unrelated to the sizing change.
- **NOT RUN:** live server snapshot creation and snapshot-URL reload; the browser session was logged out. Automated
  tests cover snapshot serialization, full/in-place restoration and the actual workspace's restored-height behavior.
  No login, server writes, new snapshot records, pose transfers or extended memory runs were performed for this fix.
  Short-window clamping is covered by workspace tests; native narrow-window acceptance remains a user manual check.
- Local verification logs are ignored `bundles/review-height-verified-tests.log`, `review-height-final-build.log`,
  `review-height-final-assets.log` and `review-height-final-lint.log`; generated artifacts are not source changes.

Recommended manual checks (user acceptance **PENDING**):

1. Reload a normal target page and open Review: one full row fits, with only a small gap below Comments.
2. Drag the divider, close/reopen using both controls: your chosen height remains.
3. Save a snapshot at that height and reload its URL: the saved height returns. Reload the normal target URL: the
   default returns. On a short window, check that scrolling still reaches every card and control.

#### Stage 2 follow-up. Adjustable Design Review card size (2026-11-26)

The **Card size** slider follows **Ascending** in the Design Review toolbar. The implementation uses 50%–100% in 5% steps, with 100% as the default. A percentage readout and native range-input keyboard controls make the setting available without dragging.

`RhsReviewPanel` passes the setting to `ReviewScoreToolbar` and `ReviewGrid`. CSS zoom scales the list, including card spacing, molecules, interaction diagrams, labels and form controls. The grid converts viewport dimensions and scroll offsets to the list's coordinates before calculating columns and visible rows. When the scale changes partway through a list, the first visible observation stays in view as the columns reflow. Pane height still follows the existing default-fit, manual-resize and snapshot rules.

`selectionReducers.review.cardSizePercent` stores the percentage alongside the other Review settings. Closing and reopening the pane retains it. Snapshot normalization restores a saved percentage, defaults an absent or invalid value to 100%, and rounds finite values to a supported step within the slider range. A fresh target starts at 100%.

- **Automated PASS.** On Node 24.18.0 and Corepack Yarn 4.17.1, `corepack yarn test:ci --runTestsByPath` passed 8 suites / 56 tests across ReviewGrid, RhsReviewPanel, ReviewWorkspace, ReviewScoreRow, RhsSharedFilters, reviewSettings and the snapshot utilitySnapshotShapes and dispatchActions suites. A 10,000-card fixture checks column reflow, scroll position and access to the final card at 50%. Settings tests cover saved and legacy snapshots, invalid values and target changes.
- **Build and assets PASS.** `corepack yarn build` produced `main-d7c1ffc7aad048317074.js` and validated the Django bundle stats, with the two existing Webpack size warnings. `corepack yarn verify:moorhen-assets` verified 275 files (114,450,225 bytes). Targeted ESLint found only the two known unused imports in `selectionReducers.js`. Prettier passed on the seven other edited JS files and the tooltip JSON. The reducer retains its previously documented formatting outside the edited condition.
- **Agent browser PASS for card sizing.** On local Django target A71EV2A in Edge, the production cards measured 360 × 540, 270 × 405 and 180 × 270 px at 100%, 75% and 50%. At a window width of 1800 px, four observations fit in the first row at 100% and all five fit at 75%. The pane stayed 672 px tall and its header score selector stayed 250 × 30 px. The card score selector shrank from 190 px to 95 px wide. P810's contact labels fit at 50%, and the next-inspiration and 2D buttons remained usable. Pointer and keyboard adjustments, score selection, close/reopen, reflow from the last row and a normal reload were exercised.
- **Agent browser PASS on HMR.** Restored the local development bundle on port 3030 and repeated the sizing checks through Django on port 8080. Dragging the thumb from 100% to 50% worked. The session reported zero page errors.
- **Native snapshot round-trip NOT RUN.** The signed-out browser session opened the Designs view of legacy snapshot `/viewer/react/projects/1/2/`, but that layout exposed no Review button to inspect its card size. Saving a new snapshot and switching between saved sizes in the signed-in UI remain manual checks.

**Recommended manual checks — user acceptance pending**

1. Drag from 100% to a comfortable size on your usual screen and compare how many designs fit per row. Focus the slider and use the arrow keys to fine-tune it.
2. At the smallest size, change a card's score, open Interactions and advance to an inspiration. Return to 100% to compare label readability.
3. Save a snapshot at a reduced size and reopen it. Compare with opening the normal target URL at 100%.

### Stage 3. Add score selectors and shared sorting

**Deliverable:** header Select score default; a per-card selector/value and Use header score reset; Sort by plus
ascending control in the Review header. Share one explicit ordering with the RHS navigator table, including imported
numeric scores, pose name, molecular weight and retained current sort properties. A card's display override does not
silently change table sorting. No score values are editable or written to the backend.

Extend the current controlled ordering and normalizer additively. Use stable source/property IDs, consistent missing
value ordering and deterministic ties. Preserve all filters, displayed-only leading block, active-only mode, selections,
scene and LHS order. No usable score definitions is a clear disabled/empty state, not an error.

**Automated checks:** global default/override/reset across remounts, numeric/string validation, zero and negative values,
missing last both directions, stable ties, source-name collisions, large lists, filter retention and navigator/card
order parity across pagination. Extend shared-filter/projection and Review settings tests as relevant.

**Quick manual checks after completion:**

1. Override two cards, then change the header metric. Every card should follow it. Override one card again and use its reset.
2. Sort a numeric score ascending/descending: compare card order with the full navigator result, including later pages.
3. Sort by molecular weight and pose name; unavailable values stay at the end and tied values do not jump on rerender.
4. Activate grade/tag/search filters and a visible out-of-filter design: existing retention and Show all/Hide all inactive still work.

**Actual implementation/testing record (2026-11-25): IMPLEMENTED.** Automated and local browser checks pass; user
acceptance remains **PENDING**. At the close of stage 3, stages 4–9 had yet to begin.

Implementation and final choices:

- Added `ReviewScoreRow.js`, `ReviewScoreToolbar.js` and `reviewScoreSettings.js`. The header chooses a shared display
  default; each observation has an independent override and **Use header score** reset. The initial implementation kept
  overrides across header changes, virtualization and closing/reopening Review. D15 supersedes the header-change behavior.
  Displaying a metric never changes the sorting metric.
  Score values are read-only outputs; no score mutation request or editable score-value field was added.
- Proposed initial default: the first numeric metric in the sorted, source-qualified option list, or the first
  available text/link metric if there is no numeric one. An explicitly saved but unavailable metric stays unavailable;
  it is never silently replaced. The local target therefore initially displays **Energy**. Empty definitions produce
  **No scores available** and a disabled selector; loading and failed reads have distinct feedback, with **Retry
  scores** for a failed read. Text values, numeric zero and qualified measurements retain their original meaning.
  Long values are shortened visually with full value/description/qualifier tooltips. New tooltip entries are in
  `tooltips/tooltips.json` under the existing Review path.
- Added `ReviewScoreContext.js` and `ReviewScoreProvider.js`, mounted in `Preview.js` above the closable workspace.
  Refactored `useRhsReviewData.js` to share stage-1 metadata/results between Review and the navigator. Reads start when
  RHS target data is ready, including when Review is closed, so navigator score sorting does not depend on opening
  Review first. Target/observation-membership changes and Retry trigger reads; filtering, changing score choices,
  sorting and close/reopen do not. This intentionally replaces stage 1's panel-local, close/reopen refetch lifecycle
  with a shared page-session model. Existing stale-target response rejection remains. Standalone panel/test consumers
  retain a local fallback without duplicating the production provider's requests.
- Added `reviewOrdering.js` and extended `useRhsObservationOrdering.js`. Both toolbars now offer the existing five
  properties, **Molecular weight**, and every numeric imported metric. Numeric values sort numerically, including
  negatives and zero; unavailable, invalid and qualified/non-sortable values stay last in both directions. Equal
  values use natural observation label then observation ID, independent of ascending/descending. Pose name uses the
  visible observation label rather than a shared upload name. Other existing property sorts retain their comparator.
  Ordering is applied before navigator pagination and Review virtualization. Review's existing leading displayed-only
  block is preserved and sorted internally; it can intentionally differ from the navigator's normal filtered block.
- Existing advanced table-column sorting still takes precedence while enabled. Both toolbars show **Table columns**
  and disable the single ascending control in that state. Selecting a toolbar property/score clears only RHS column
  sort settings before applying the explicit shared order; filters, grade/active-only settings, checked selections,
  LHS configuration and viewer queues are retained. `js/components/preview/molecule/poseList.js` accepts the shared
  option list and accessible RHS labels; its independent LHS option list and the disabled mixed LHS activity dispatch
  remain unchanged.
- Added `useReviewMolecularWeights.js`. Molecular weights are prepared only when that sort is selected: known
  molecular-weight fields first, otherwise the existing stage-1 RDKit `amw` helper. Work yields every **16 observations**,
  deduplicates equal inputs and publishes one completed plain-value map. Runtime caching avoids recalculation when
  switching away and back. Target/input changes and unmount cancel pending batches; native molecule deletion stays in
  the existing descriptor helper. Comparators never create RDKit molecules or calculate descriptors. These molecular
  weights do not implement stage 4's physical 3D center calculation.
- Extended `js/constants/reviewSettings.js` and `selectionReducers.js` additively. Saved
  `review.scoreDisplay = { headerMetric, overrides }` contains only validated metric IDs; RHS
  `orderingBySide.sortOption` also accepts `MOLECULAR_WEIGHT` and `SCORE:<metric ID>`. Metric IDs are JSON tuples of
  **source kind, source ID, property key, data type, unit** from stage 1. Equal display labels are disambiguated by
  source/property/type; units remain in their labels/identity. Fetched scores, maps, native handles and descriptor
  caches are not serialized. Missing old-snapshot settings default cleanly, malformed choices are discarded, target
  changes reset choices, and unchanged updates preserve state identity. Necessary score persistence is implemented
  now; stage 8 still covers the later mode/settings integration. The prior snapshot-backed pane-height behavior is
  unchanged, including ordinary reload defaults and saved snapshot heights.

Automated verification (Node **24.18.0**, Corepack Yarn **4.17.1**):

| Check | Result and evidence |
| --- | --- |
| Final Jest command below | **PASS: 14 suites / 115 tests**, **201.185 s**. Includes score controls, comparator rules, batching/cancellation, shared navigator pagination, existing filters/retention, group queues, workspace, snapshot dispatch/shaping and viewer boundaries. |
| Score/large-list fixtures | **PASS:** negative/zero/missing/invalid/qualified values, source/type label collisions, stable ties, independent header/override/reset/remount, 10,000-row global sorting and a later-page slice. The real navigator integration uses 80 observations and verifies the first 30 then 60 rows, both score directions, MW ordering, a returning card's override and unchanged score-read count/LHS/scene. |
| Descriptor/settings fixtures | **PASS:** no RDKit work before needed; 40 observations in bounded batches allocate/release only two distinct native molecules; cached toggle reuse and stale-target/unmount cancellation. Snapshot save/restore preserves source-qualified score settings/order, strips transient data, resets legacy/target defaults and keeps LHS sort restrictions. |
| `corepack yarn build` | **PASS**, **60.255 s**; **`main-4900d3b04c66c3068028.js`**, backend stats contract validated. The same two Webpack asset/entrypoint size warnings remain. |
| `corepack yarn verify:moorhen-assets` | **PASS: 275 files / 114,450,225 bytes** after the build. |
| Targeted `corepack yarn exec eslint` on the 22 stage-3 JavaScript production/test paths | **PASS: 0 errors / 11 existing warnings**. Eight unused imports/variables in `Preview.js`, two unused imports in `selectionReducers.js`, and the guarded pose-list dependency warning were independently reproduced against `git show HEAD:<path>` through ESLint stdin. No new warning. |
| Targeted Prettier, plan local-link/LF/whitespace checks and `git -c core.safecrlf=false diff --check` | **PASS**; newly changed/new Review/settings files checked, existing large integration files kept to narrow edits. |
| Full repository Jest suite / Cypress | **NOT RUN**; relevant suites used. No remote-stack/authentication/Cypress mutation workflow was invoked. |

```powershell
corepack yarn test:ci --testTimeout=30000 --runTestsByPath js/components/preview/review/reviewOrdering.test.js js/components/preview/review/ReviewScoreRow.test.js js/components/preview/review/useReviewMolecularWeights.test.js js/components/preview/review/useRhsReviewData.test.js js/constants/reviewSettings.test.js js/components/preview/review/RhsReviewPanel.test.js js/components/preview/review/RhsSharedFilters.test.js js/components/preview/review/reviewLigandController.test.js js/components/preview/review/rhsObservationResult.test.js js/components/preview/review/ReviewWorkspace.test.js js/components/preview/review/ReviewGrid.test.js js/components/snapshot/redux/utilitySnapshotShapes.test.js js/components/snapshot/redux/dispatchActions.test.js js/viewer/viewerBoundary.test.js
```

Intermediate checks found two obsolete test expectations: no checkbox anywhere in the panel and the old score
placeholder. They now assert the required Ascending checkbox and real empty-score state; existing preservation
assertions remain. The 80-observation, multi-action integration scenario uses a 60-second budget. The final run emits
the existing MUI GridLegacy deprecation warning; it has no test failures. Logs are in ignored
`bundles/review-revision-step3-*` (`tests.log`, `build.log`, `assets.log`, `lint-all.log`, plus focused test logs).

Agent browser checks on the production bundle through Django at
`http://127.0.0.1:8080/viewer/react/preview/target/A71EV2A/tas/lb18145-1`:

- **PASS:** Chrome was closed, so a temporary **Edge** tab was used. Loaded **A71EV2A / 1**, opened Designs > Review,
  and verified the loaded script **`main-4900d3b04c66c3068028.js`**. Energy values for v1a-v5a were respectively
  **-36.665237, 15.240541, -16.254994, -20.320961, 57.462452**.
- **PASS:** explicitly selected Energy for v1a, then selected `fragmenstein_runtime` in the header. v1a retained
  **-36.665237** while inherited v2a showed **5.082989**. Resetting v1a to Use header score showed **46.598847**.
  Sorting remained independent of these display choices. A text override (`fragmenstein_mode`) showed **expansion**
  and survived close/reopen along with the header metric and sort settings.
- **PASS:** Energy ascending produced **v1a, v4a, v3a, v2a, v5a** in both Review and navigator; descending produced
  **v5a, v2a, v3a, v4a, v1a**. Selected Molecular weight from the navigator while Review was closed, then reopened it:
  ascending was **v2a, v3a, v4a, v5a, v1a** in both surfaces. Descending was **v1a, v5a, v3a, v4a, v2a**, keeping the
  tied v3a/v4a in stable label order. Green filtering showed only v1a; Show all restored the same complete MW order.
- **PASS:** visual inspection showed one complete row of **540 px** cards in the measured **672 px** Review region,
  with the compact Comments spacing preserved. The initially loaded ligand/protein scene remained visible; score
  controls did not create a rendering dialog. Logged-out grade controls and the Comments placeholder remain as before.
  **No JavaScript console errors** were captured. The existing backend service-health notice was present. No backend
  score/grade/comment writes were performed.
- **NOT RUN live:** zero/missing/invalid/multi-source-collision fixtures, later pages beyond this five-design target,
  artificial score-fetch failures, native saved-snapshot score restoration, second-target navigation, pose transfer,
  extended memory/performance runs or full layout/viewer acceptance. Automated fixtures cover the data, pagination,
  retry/stale-response and snapshot cases above; authenticated snapshot and broader native acceptance remain stage-9
  checks. No new interaction detector, comments endpoint, mass-weighted camera behavior or export endpoint is included.

Recommended manual checks now (user acceptance **PENDING**):

1. Change the header score, override one card, then close/reopen Review and verify the override survives. Change the
   header again and verify that card now uses the header score.
2. Sort Energy and Molecular weight in both directions from each toolbar. On a larger target, load later navigator
   pages and compare the normal filtered result with Review; missing values should stay last and ties remain stable.
3. Combine a score sort with grade/tag/search filters and a visible out-of-filter observation. Check the retained
   leading block, Show all and Hide all inactive; sorting must not toggle the scene or checked selections.
4. Save a snapshot containing an override, score sort and resized pane; reload it and compare those settings. An
   ordinary target-page reload should still use the fresh default height. Also check an older snapshot with no score
   settings for clean defaults.

#### Stage-3 follow-up: dropdown arrow clearance (2026-11-25)

**IMPLEMENTED; user acceptance PENDING.** The user reported that the native dropdown arrow overlapped long score
names in the header and cards, then explicitly required that the dropdowns must not become larger.

- Changed only the select styles in `ReviewScoreRow.js` and `ReviewScoreToolbar.js`: reserve **24 px** of internal
  right padding and use an ellipsis for overflowing selected text. Existing width limits, vertical padding and native
  controls remain. The shared toolbar style also protects long Sort by labels. Score IDs, option labels/values,
  selectors, Redux/snapshot behavior and card/pane dimensions are unchanged.
- **PASS:** `corepack yarn test:ci --runTestsByPath js/components/preview/review/ReviewScoreRow.test.js js/components/preview/review/RhsReviewPanel.test.js`
  — **2 suites / 2 tests**, **40.318 s**. Used existing behavior checks; no CSS-only unit test was added.
- **PASS:** targeted `corepack yarn exec eslint` on those two production files — **0 errors / 0 warnings**;
  targeted `corepack yarn exec prettier --check` and `git -c core.safecrlf=false diff --check`.
- **PASS:** `corepack yarn build` — **36.484 s**, **`main-c9ba3f27461ecbb6214b.js`**; backend stats validated, with
  the existing two asset/entrypoint size warnings. `corepack yarn verify:moorhen-assets` verified **275 files /
  114,450,225 bytes**. Logs: ignored `bundles/review-score-arrow-{tests,build,assets}.log`.
- **PASS, native Chrome:** inspected the already-open local **A71EV2A** page after HMR applied the change (development
  bundle on port 3030 through Django). The header's long `fragmenstein_outcome` label and all five inherited card
  labels end with an ellipsis before their separate arrows. Measured header score/Sort by controls remain **250 x
  30 px**, card selectors **190 x 28 px**; the full card row and existing selected values remain intact. No JavaScript
  console errors were captured. The user's tab was not reloaded or its selections changed for this inspection.
- **NOT RUN:** full repository suite, Cypress, other browsers, snapshot/transfer acceptance or a separate native
  production-bundle session; this was a two-file styling fix. The prior stage-3 functional/native results remain above.

Recommended manual checks (user acceptance **PENDING**):

1. Select a long score name in the header and a card. Confirm the text stops before the arrow and the dropdowns keep
   their existing size.
2. Open each dropdown and choose an option with the keyboard; confirm full option names and score values still work.

#### Stage-3 follow-up: compact dropdown spacing (2026-11-25)

**IMPLEMENTED; user acceptance PENDING.** The user found the 24 px arrow-clearance padding above too wasteful.
That padding choice is superseded: `ReviewScoreRow.js` and `ReviewScoreToolbar.js` now use **6 px** horizontal padding,
recovering **18 px** for the score name. Retained `textOverflow: 'ellipsis'` handles truncation before the native arrow.
The dropdowns keep their existing width limits and heights; there is no state, option, card-size or pane-size change.

- **PASS, native Chrome:** used a temporary local **A71EV2A** tab with the current development bundle, selected the
  long `fragmenstein_outcome` header score, and inspected cropped screenshots of the header and a card selector.
  More of the name is visible, with a compact gap and no overlap at the arrow. Measured header controls remain
  **250 x 30 px**, all five card selectors **190 x 28 px**, with computed **6 px** right padding and ellipsis enabled.
  Keyboard ArrowDown on v2a selected Energy and displayed **15.240541**; resetting to Use header score restored
  **acceptable**. The user's original tab was not changed. No JavaScript console errors were captured. One initial
  large screenshot timed out; smaller header/card captures succeeded after confirming that the page was responsive.
- **PASS:** `corepack yarn test:ci --runTestsByPath js/components/preview/review/ReviewScoreRow.test.js js/components/preview/review/RhsReviewPanel.test.js`
  — **2 suites / 2 tests**, **20.677 s**. Existing behavior checks were reused; no CSS-only test was added.
- **PASS:** targeted ESLint on both changed files — **0 errors / 0 warnings**; targeted Prettier, plan local-link/LF/
  whitespace checks and `git -c core.safecrlf=false diff --check`.
- **PASS:** `corepack yarn build` — **59.585 s**, **`main-5cbce7b5e16a712d404e.js`**; backend stats validated with the
  existing two Webpack size warnings. `corepack yarn verify:moorhen-assets` verified **275 files / 114,450,225 bytes**.
  Logs: ignored `bundles/review-score-compact-{tests,build,assets}.log`. Live checks above used the development bundle;
  a separate native production-bundle session was not run.
- **NOT RUN:** full repository suite, Cypress, other browsers or broader native snapshot/viewer acceptance; this
  follow-up changes only two CSS padding values. Earlier functional coverage remains recorded above.

Recommended manual checks (user acceptance **PENDING**):

1. Choose a long score name in the header and a card: the gap before the arrow should be small, without overlap.
2. Open the menu and check its full option names; confirm the dropdowns still occupy their previous space.

#### Stage-3 follow-up: apply global score selection to every card (2026-11-25)

**IMPLEMENTED; user acceptance PENDING.** D15 supersedes the earlier override-retention behavior. Changing **Select
score** clears every manual card selection, including filtered and unmounted observations. An individual card can
immediately be given a new override or reset with **Use header score**.

- `reviewScoreSettings.js` now dispatches the chosen header metric and an empty override map in one settings update.
  This works independently of the currently visible card IDs. Snapshot hydration still restores the saved header and
  override map together. The header hint in `tooltips/tooltips.json` describes the new behavior.
- **PASS:** `corepack yarn test:ci --testTimeout=30000 --runTestsByPath js/components/preview/review/ReviewScoreRow.test.js js/components/preview/review/RhsSharedFilters.test.js js/constants/reviewSettings.test.js js/components/preview/review/RhsReviewPanel.test.js` — **4 suites / 23 tests**, **154.747 s**.
  The 80-observation integration case changes the header with one overridden card in view and another outside the
  mounted grid. It checks the returning card's value, later individual selection/reset, navigator ordering and score
  fetch count. The settings test restores an override made after the global change and checks the cleared IDs stay absent.
- **PASS, agent browser check:** in a temporary Chrome tab on local Django target **A71EV2A**, selected
  `fragmenstein_outcome` globally, then runtime on **v2a** (**5.082989**) and mode on **v3a** (**expansion**).
  Applied the green filter (only **v1a** visible), changed the header to **Energy**, then selected **Show all**.
  All five selectors showed **Use header score: Energy**. The previously hidden v2a and v3a displayed **15.240541**
  and **-16.254994**. A fresh runtime override on v2a restored **5.082989** while the other four stayed on Energy.
- **PASS:** `corepack yarn build` produced `main-d8c8cb220e5e587f4a2c.js` in **64.830 s** of Webpack compilation.
  The backend stats validator passed with the existing two bundle-size warnings. `corepack yarn verify:moorhen-assets`
  verified **275 files / 114,450,225 bytes**.
- **PASS:** targeted `corepack yarn exec eslint` on the action and three updated test files (zero warnings/errors) and
  `corepack yarn exec prettier --check` on those four files and the tooltip JSON. Plan link/LF/whitespace checks and
  `git -c core.safecrlf=false diff --check` passed.
- **NOT RUN:** full Jest suite, Cypress, live snapshot restore or a larger native target. Browser verification covered
  the five-design target shown in the report. Broader native acceptance is still pending.

Recommended manual checks:

1. Pick different scores on two cards, change **Select score** to Energy, and verify both cards show their own Energy value.
2. Change one card again, hide it with a grade filter, change the header score, then select **Show all**. The returning
   card should follow the new header score.

#### Stage 3 follow-up. Float fields in Select score (2026-12-04)

The header and card selectors now build their options from fields with `dataType === 'float'`. This filters out integer, text and link fields before duplicate labels are disambiguated. A float value of zero is eligible. A numeric-looking string in a text column is excluded. Without float fields or a saved choice, the selectors are disabled and the card reads **No scores available**. A previously saved non-float field uses the existing **Unavailable score** state until the user chooses another score. [Option builder](../js/components/preview/review/reviewOrdering.js) · [Header selector](../js/components/preview/review/ReviewScoreToolbar.js) · [Card selector](../js/components/preview/review/ReviewScoreRow.js)

| Verification | Result |
| --- | --- |
| Local Django target A71EV2A | **PASS.** Both selectors offered exactly Energy and fragmenstein_runtime, each imported as a float. Selecting fragmenstein_runtime in the header updated all five cards. On v1a the displayed value changed from −36.665237 to 46.598847. |
| Focused Jest | **PASS.** `yarn test:ci --runTestsByPath` covered 45 tests across ReviewScoreRow, reviewOrdering, reviewDataModel, RhsSharedFilters, reviewSettings and useRhsReviewData. The new selector test initially read a detached dropdown after enabling it. Looking up the current control fixed the assertion and the rerun passed. The ordering integration test now compares the sorted prefix with the mounted rows and switches between two float scores. |
| Static checks | **PASS.** Targeted ESLint and Prettier on the five changed JavaScript files, and `git diff --check`. |
| Broader verification | **NOT RUN.** The full Jest suite, production build and live snapshot round-trip were outside this focused selector check. |

**Recommended manual check.** Open a design set containing floats and text, inspect **Select score** in the header and on a card, then choose a float and check its value. User acceptance is pending.

### Stage 4. Focus an activated group using physical masses

**Deliverable:** after all requested design/inspiration ligands are acknowledged ready, automatically fit/center the
clicked group using `sum(mass * position) / sum(mass)` across its unique ligand atoms. Preserve supplied 3D coordinates
and viewer transforms, use elemental/isotopic masses, and exclude protein, solvent and unrelated displayed groups.
Keep the current horizontal-alignment behavior for the focused group's layout. A complete-group removal is camera-neutral.

Add an explicit Review-only focus mode/capability at the viewer adapter boundary. Preserve existing default
`centerOnObjects` behavior and navigator/transfer tests. Support the configured NGL adapter and preserve Moorhen's
corresponding adapter contract; do not read native atoms directly from Review components or serialize handles.
Existing queue readiness/disposal, shared/independent inspiration ownership and rollback stay authoritative.

Use request ownership so a slow older click, interrupted focus, snapshot restore or target change cannot move the
new scene's camera later. A post-load focus failure reports an actionable error without removing successfully loaded
structures. Invalid masses/coordinates must not silently fall back to the old equal-per-ligand center.

**Automated checks:** analytically known unequal-mass groups (demonstrate difference from the previous mean), isotope
and explicit-H handling, duplicate/shared copies, transforms, empty/invalid input, slow/failed additions, rapid group
clicks, user camera interruption, snapshot/target cancellation, and removal without focus. Include both adapter/boundary,
display-queue, group-controller, transfer and snapshot tests relevant to the change. Preserve original default-centering tests.

**Quick manual checks after completion:**

1. Activate a design with several differently sized inspirations: all ligands load, fit together, and center automatically.
2. Complete a partially visible group; then remove it: completion focuses, removal preserves the camera and shared ligands.
3. Click another group during a slow load and rotate manually: an obsolete completion does not jump the camera later.
4. Repeat navigator focus, RHS forward/back transfer and a same-project snapshot switch: their established behavior remains intact.

#### Stage 4 implementation and verification, 2026-11-25

**Implemented under D3.** Clicking a design picture activates or completes its group. After its ligand loads finish,
`reviewLigandController.js` resolves one visible, acknowledged copy per observation, including shared inspirations
and dataset-only designs. It passes the names and source conformers of just those members to `centerReviewLigands`.
The adapter fits the group about its physical center of mass and retains the widest-pair horizontal alignment.
The existing navigator and pose-transfer methods continue to use their original camera calculations. Individual
target icons still center on one visible ligand.

- `reviewLigandGeometry.js` calculates the mass moment of every atom with supplied coordinates. Unlabelled atoms
  use the elemental atomic weight. Explicit isotopes, including D and T, use their tabulated masses. Explicit
  hydrogens contribute at their supplied positions. Implicit hydrogens have no positions to contribute. The reader
  supports V2000 relative masses and absolute `M  ISO` records, and V3000 `MASS`. A V2000 isotope record supersedes
  the atom-block mass differences for the molecule. The 118-element lookup and its BSD license ship with the frontend.
  [RDKit atomic data](https://github.com/rdkit/rdkit/blob/Release_2025_09_1/Code/GraphMol/atomic_data.cpp)
  · [MDL CTfile specification](https://mdli.com/downloads/literature/ctfile.pdf)
- NGL reads coordinates in native SDF atom order and applies the displayed component matrix. Moorhen uses the
  supplied conformer and the native molecule's rotation pivot and translation, preserving explicitly positioned
  hydrogens even if the renderer omits them. Both fits account for the most distant atom from the chosen center.
- Camera ownership starts at the click. A later group click, canvas interaction, another camera action, snapshot
  switch or target change cancels the pending focus. Queue work and shared ligand ownership retain their existing
  lifecycles. Removing a complete group leaves the camera in place. If coordinates, masses or fit data are unusable
  after loading succeeds, the card reports the focus error and points to the individual target controls.
- Review records the resulting camera through the existing orientation action. Focus requests and native handles
  stay outside saved state. The picture tooltip now describes automatic group centering.

**Automated verification** used Node 24.18.0 and Corepack Yarn 4.17.1.

- **PASS, 15 suites and 228 tests** in 89 seconds. `corepack yarn test:ci --runTestsByPath` covered Review geometry and the group controller, both adapters,
  the NGL operations and viewer boundary, structure queue and completion, LHS pool and batched hooks, pose transfer
  and navigation, and snapshot shapes and dispatch. Fixtures exercise transformed isotope coordinates, invalid
  inputs, global/dataset duplicates, partial activation, rollback, competing clicks and camera interruption.
  The duplicate-copy test initially exposed dataset selections leaking between test stores. Each fixture now owns its
  dataset ligand list. The final run passed with all suites together.
- **PASS** Production build and Django stats validation with `corepack yarn build`. Webpack emitted
  `main-935f7278aeeda9a42aba.js` with the two existing bundle-size warnings. `corepack yarn verify:moorhen-assets`
  verified 275 files and 114,450,225 bytes.
- **PASS for the changes** Targeted ESLint passed on ten changed JavaScript files. The eleventh,
  `MoorhenViewerAdapter.test.js`, has the same 57 lint findings by rule and message as its HEAD version.
  Targeted Prettier checks on the new geometry module and test, Review image, controller and controller test passed.
  `git diff --check` passed.
- **Mass cross-check** Compared the shipped weights with single-atom RDKit WASM descriptors. All 118 elemental
  weights and 3,111 of 3,116 isotope masses agreed within 0.000001 u. For Db-268, Sg-271, Bh-270, Hs-269 and Mt-278,
  the descriptor returned an integer mass number. The frontend uses the representative isotope mass recorded in
  the pinned RDKit source for each of those five.

**Agent browser checks** used Chrome with the configured NGL viewer, the Django page for local target A71EV2A and
development bundle `main-1ce4cb1fc7711ebf45c4.js`.

- **PASS** Completed the partially visible v2a group. An independent sum over its 55 native atoms (v2a, x0278b,
  x0305a and x0229b, total 775.632 u) gave **(7.773280, 13.389504, 8.269481) Å**. The camera center matched on
  every axis to the precision returned by the viewer. The equally weighted ligand-center mean was
  (7.878917, 13.284538, 8.364763) Å. An unrelated protein remained visible throughout. Removing the group kept
  all 16 camera matrix values identical and left just that protein in the native scene.
- **PASS** Activated v1a and v2a with shared x0229b. Releasing v1a kept v2a, the shared inspiration and the
  independently displayed x0188a. Used the individual v2a target and navigated v2a → v3a → v2a with the RHS
  forward/back controls. The destination ligand's target control followed each transfer.
- **PASS** Rotated the native canvas during a pending v4a load. Once all three ligands finished, the matrix still
  matched the user's rotation. Switching Default → Draggable → Default retained the camera and all four native objects.
- **PASS** Switched between existing snapshots, including the same-project switch from 1/1 to 1/3. The canvas
  survived the switch. Revisiting 1/3 reproduced its saved camera within 3.6 × 10⁻¹⁵. All four display intents were
  acknowledged, native tasks settled to zero and no dialog was left open.
- **UNVERIFIED** Invoked the native create-snapshot control. The local API still listed only the five existing
  snapshot IDs, so creation and restoration of a fresh snapshot from this run remain open.
- **NOT RUN** Live Moorhen, extended larger-target memory profiling, the full repository suite, Cypress and
  frame-by-frame inspection for transient dialog flashes. The configured live viewer was NGL. User acceptance
  is **PENDING**.

**Recommended manual checks**

1. On A71EV2A, show one v2a inspiration, then click the v2a picture. Check that the full group fits. Click it again
   and confirm that the camera stays still and the independently shown inspiration remains visible.
2. Activate an uncached group and rotate before it finishes. After loading completes, check that your view is retained.
3. Save a new snapshot of a focused group, switch away, and return. Compare the framing and visible ligands, then use
   RHS forward/back and an individual target icon to check their familiar behavior.

### Stage 5. Grades and comments on Review cards

The following specification and first implementation record describe the original shared-comment workflow.
The [personal-grade revision](#stage-5-follow-up-personal-grade-and-comment) records the current behavior.

**Deliverable:** multiline Comments draft and explicit Save comment with pending/success/failure feedback. Load and
identify the current shared comment/history clearly. Grades continue to save immediately through the current main-status
controller, with no required comment. Save comment appends to shared main-status history with the current confirmed
grade and server-owned author/timestamp; it does not edit old records or use personal-peer-review saves.

Reuse and validate the existing quality endpoint before adding any new API. Serialize this UI's grade/comment writes
per observation, rebase comment saves to the latest confirmed grade, deduplicate clicks and preserve text on failure.
Test grade changes while a comment is being typed or saved. The current backend has no demonstrated conditional-version
comment append: a fresh GET plus POST cannot guarantee conflict safety against another user. Verify that behavior and
document any remaining last-writer race; if safe comment-only append requires a backend change, record that dependency
and keep the unsaved text instead of claiming a solved conflict or silently overwriting a newer grade.

Drafts and write feedback survive card virtualization/filtering/Review close without entering snapshots/native state.
Keep target-scoped drafts across target/snapshot switches for this page session while resetting stale write feedback;
an old response cannot update a different observation. Preserve history and the existing Django login rules. No comment
save performs an export or DesignDB write.

**Automated checks:** confirmed comment-history payload/response, unchanged immediate shortcut behavior, latest-grade
rebasing, duplicate/overlapping writes, failure retry with preserved draft, remount/filter/close retention, target/snapshot
draft isolation and retention, logged-out UI and stale completion invalidation. Keep navigator summary/history synchronization.

**Quick manual checks after completion:**

1. Type a comment, scroll the card out of view, filter it away, and close/reopen Review: unsaved text remains.
2. Click a grade, then Save comment: the grade saves immediately; comment appears once in shared history with the correct author.
3. Fail a comment request and retry: draft remains, feedback is clear, and duplicate clicks do not create duplicates.
4. Switch target/snapshot with unsaved text and return: the correct draft remains. After saving, reload and inspect shared history.

#### Stage 5 implementation and verification, 2026-11-25

**Frontend implemented under D16. Successful shared comment persistence is blocked on the current backend.**
Review now has a multiline draft, an explicit **Save comment** button and **History** on each card. Typing, blurring,
filtering, closing Review and clicking a grade leave the draft unsent. A grade shortcut still submits immediately.

- `ReviewComments.js` opens the observation's history on demand, including for signed-out readers.
  `reviewCommentApi.js` follows the filtered quality endpoint's pages, showing the current shared entry, its author,
  timestamp and text, then the remaining entries newest first. The API demotes previous main entries to
  `main_status: false`, the same flag used for personal reviews. The history labels the mixed older records together.
- `reviewMainStatus.js` owns page-session drafts by target and observation. They survive card unmounting, filtering,
  panel close/reopen and target/snapshot switches. Reloading the page clears unsaved text. Drafts and request
  feedback stay outside Redux and saved snapshots. A context switch clears stale feedback. Late responses cannot
  clear a different draft or update the new scene's quality summary.
- Both write actions share a per-observation queue. Other observations can save independently. Duplicate clicks
  share the pending request. Grade writes keep the existing payload and navigator update. A comment request posts
  only `site_observation`, `main_status: true` and the trimmed multiline `comment` to
  `/api/site_observation_quality/`. Omitting the grade leaves its selection to an atomic server-side append.
  The frontend acknowledges only a matching server entry with a valid grade, author and timestamp. An edit made
  while a save is pending stays in the editor. An ambiguous response directs the user to check History before retrying.
- **Backend dependency, confirmed locally.** OPTIONS declares `status` required and `user` and `timestamp` read-only.
  A real comment-only POST for observation 926 returned HTTP 400 with `{"status":["This field is required."]}`.
  Before and after that probe, its quality record IDs were 926 and 936 and the current grade was GOOD. The local
  serializer and model confirmed that submitting a grade creates a new main record and demotes its predecessor.
  A GET followed by a grade-bearing POST could overwrite a concurrent grade change. D16 keeps the draft in this
  case. End-to-end persistence requires the server to append using the current grade within the write transaction.

**Agent browser verification** used isolated Edge sessions against the full Django app on port 8080, target A71EV2A.

- **PASS, signed in.** Typed a multiline draft on v1a (observation 926), closed and reopened Review, then clicked
  yellow. The server immediately created main-status row 941 with MEDIOCRE and the usual grade-change text.
  Save comment sent the draft once, omitted the grade, received HTTP 400 and retained the draft. Reading the full
  observation history before and after showed identical records. History displayed MEDIOCRE. A green shortcut
  restored GOOD in row 942. These two disposable grade rows remain in local history. The test used local fixture
  user 15 and expired its session afterwards.
- **PASS, signed out.** The editor and Save comment were disabled. History showed the current shared GOOD entry,
  author, timestamp and previously recorded comment. Both browser sessions measured the card at 360 × 540 px
  with a 282 px details area and no inner overflow before feedback. A fresh signed-out visit using Django's
  final production bundle showed row 942 as current, followed by rows 941 and 936 in the history.
- **BLOCKED, real successful append.** The current server rejects the grade-free request. A mocked API response
  exercises the client's success handling. Reloading a newly appended shared comment cannot be verified against
  this server. User acceptance is pending.

**Automated verification** used Node 24.18.0 and Corepack Yarn 4.17.1.

- **PASS, 8 suites and 95 tests in 186.326 seconds.** `corepack yarn test:ci --runTestsByPath` included
  `reviewMainStatus`, `RhsReviewPanel`, `RhsSharedFilters`,
  `ReviewGrid`, `ReviewWorkspace`, `reviewLigandController`, `QualityStatusWrapper` and `utilitySnapshotShapes`.
  Cases include a signed-out reader, immediate grade payloads, both orderings of overlapping writes, duplicate
  clicks, grade-required and mismatched responses, retries, edits during saving, filtered and unmounted cards,
  target/snapshot changes, paginated history and navigator grade updates.
- **PASS** `corepack yarn build` produced `main-b3831d55a75d70b9a3cc.js` in 53.885 seconds. The Django
  bundle-stats validator passed with the two existing Webpack size warnings. `corepack yarn verify:moorhen-assets`
  verified all 275 files (114,450,225 bytes). Targeted ESLint and Prettier passed on all eight affected JavaScript
  files. `git diff --check` passed.
- **NOT RUN** The full repository suite, Cypress, live target/snapshot switching with a draft, and large-target
  performance. The focused suites exercised those draft lifecycle transitions in the store.

**Recommended manual checks**

1. Type two lines on one design, filter it away, and close/reopen Review. Return to that design and check both lines.
2. With the draft still present, change the grade. Open History to check the new grade and confirm the draft is
   still in the editor.
3. On the current server, click Save comment. Check the failure message, inspect History, and confirm that your
   text remains available to copy before reloading.

#### Stage 5 follow-up. Personal grade and comment

**D17, implemented 2026-11-25.** The user changed the three card shortcuts to a personal assessment and requested
one explicit save for both fields. Their follow-up kept the shared indicator in the status row, immediately to
the right of the three lights. The card heading, design link and main-status filters keep their previous roles.

- The updated **Your grade** row stages green/GOOD, yellow/MEDIOCRE or red/BAD. **Save comment** requires a personal
  selection and nonblank text. It sends one POST to `/api/site_observation_quality/` containing the observation ID,
  `main_status: false`, the selected `status` and the trimmed multiline `comment`. Django supplies author and time.
  The shared-grade summary retains its existing position, main-status light and detail controls.
- `reviewMainStatus.js` keeps the grade and text together per account, target and observation. They survive
  filtering, card unmount, panel close/reopen and target/snapshot changes during the page session. Only a matching
  confirmation clears the submitted draft. Later edits survive an in-flight save, duplicate clicks share one
  request, and errors keep both inputs for retry. The confirmed peer record feeds the existing navigator.
- The three lights can show the signed-in user's last confirmed personal grade. The server also gives former shared
  grades the same `main_status: false` flag. If their latest candidate predates or ties the current shared grade,
  its original role is ambiguous, so the card leaves the choice open. History still shows the original entry.
  The quality feed now follows its pages so a newly saved grade can be recovered beyond the first 5,000 records.

**Verification on 2026-11-25**

- **PASS, 8 suites / 92 tests in 163.31 s.** `corepack yarn test:ci --runTestsByPath` covered reviewMainStatus,
  RhsReviewPanel, RhsSharedFilters, ReviewGrid, ReviewWorkspace, reviewLigandController, QualityStatusWrapper and
  utilitySnapshotShapes. The tests check the exact paired write, shared-grade isolation, account identity,
  ambiguous historical entries, paginated reads, signed-out controls, remounts, failures and retries, double clicks,
  edits during saving and stale responses after target/snapshot changes.
- **PASS, agent browser check.** Used an isolated signed-in Edge session on local Django target A71EV2A, observation
  v1a (926), against the final production bundle. The shared grade was GOOD. With the green shared-grade filter
  active, selected red and typed a two-line comment. There were zero quality writes before pressing Save comment,
  including after closing and reopening the panel. The save returned HTTP 201 and exactly one new BAD peer review
  (ID 947, disposable user 16). The shared record (ID 942) was identical before and after, and v1a remained in the
  green-filtered list. A fresh page load restored the red personal light and History showed the saved comment.
  The card measured 360 × 540 px. The shared indicator was 12 px to the right of the red choice on the same row.
  The local fixture session was expired after the check.
- **PASS, production and static checks.** Node 24.18.0 and Corepack Yarn 4.17.1. `corepack yarn build` produced
  `main-cd2265358a334f3cbec0.js` in 49.870 seconds and passed Django stats validation with the two existing
  Webpack size warnings. `corepack yarn verify:moorhen-assets` verified 275 files / 114,450,225 bytes. Targeted
  ESLint and Prettier passed on nine JavaScript files. `git diff --check` passed.
- **NOT RUN** Full repository suite, Cypress and live large-target/snapshot-switch checks. The local fixture has
  five Review cards. **User acceptance pending.**

**Recommended manual checks**

1. Choose a personal colour different from the shared light, type two lines, and close/reopen Review. Confirm that
   the draft returns and that the shared light stays beside the three choices.
2. Click **Save comment**, reload and open **History**. Check the personal grade, both lines and the author. The
   shared grade and membership under its colour filter should stay the same.

#### Stage 5 follow-up. Immediate personal grades, 2026-12-07

The user requested two independent submissions using the existing quality-status endpoint. A signed-in reviewer clicking a traffic light creates a personal review with the selected grade and the four-character comment `None`. **Save comment** creates another review with the same grade and the written text. Both calls POST to `/api/site_observation_quality/` with the observation ID and `main_status: false`. History displays both records. Export can subsequently promote the latest review to main.

`reviewMainStatus.js` validates the server acknowledgement before enabling the next write on that card. Text remains editable during a save. A grade acknowledgement preserves the current draft. A comment acknowledgement clears only the submitted draft. The card reports a failed save and supports explicit retry. The grade controls, feedback beside **Save comment**, and grade tooltip describe the two actions.

After an export, the card can recover the user's grade-only entry from History, including on a fresh page. The shared quality feed orders equal timestamps by descending review ID, matching the backend's choice of the latest review. Legacy shared entries with other comments retain the existing rule for inferring a personal grade.

- **Automated PASS.** `corepack yarn test:ci --runTestsByPath` passed 61 tests in six suites covering reviewMainStatus, RhsReviewPanel, RhsSharedFilters, ReviewExportAction, ReviewWorkspace and QualityStatusWrapper. The card tests check both POSTs, delayed and failed acknowledgements, retry, preservation of typed text, remounting and recovery after export. An initial regression test exposed the equal-timestamp ordering issue and passed after the ID tie-break was added. Targeted ESLint and formatting checks passed.
- **Backend integration PASS.** An authenticated Django REST client sent both POSTs for a temporary design. Both returned HTTP 201 and distinct review IDs. A history GET confirmed both comments on the selected grade. The fixture transaction was rolled back.
- **Production build and static assets PASS.** `corepack yarn build` compiled the frontend and validated the Django bundle stats, with the two existing Webpack size warnings. `corepack yarn verify:moorhen-assets` verified 262 files (76,158,196 bytes).
- **Agent browser NOT RUN.** Card interaction was exercised in React DOM tests and the backend was checked separately using the temporary design.
- **User acceptance PENDING.** In a test target, click red with an empty comment box. Open History and check for a BAD review with `None`. Enter text, click **Save comment**, and check for a second BAD review containing that text.

### Stage 5 follow-up. Restore explicit submission, 2026-12-08

The user requested the original grade-and-comment workflow. Selecting or changing a light updates the card draft and its **Unsaved** indicator. **Save comment** requires a personal grade and text after trimming whitespace. It sends a single personal review and retains the draft if the save fails. Cards can still read older personal reviews saved with `None`, including ones later promoted by export. [Grade controller](../js/components/preview/review/reviewMainStatus.js) · [Comment controls](../js/components/preview/review/ReviewComments.js)

- **React and API tests PASS.** The reviewMainStatus, RhsReviewPanel and ReviewExportAction suites passed all 36 tests. They cover changing lights, whitespace, closing and reopening a card before saving, the exact grade-and-comment POST, duplicate clicks, retry and historical reviews.
- **Build and static checks PASS.** The isolated production build and Django bundle stats validator passed with the two usual bundle-size warnings. Targeted ESLint and `git diff --check` passed. The Moorhen asset verifier checked 262 files.
- **Live backend NOT RUN.** Network assertions used a mocked API. User acceptance is pending. To check a deployed test target, select one light, switch to another, and check History. Add a comment and press **Save comment**. History should gain one entry containing the final grade and the written text.

### Stage 6. Implement frontend interaction diagrams with the NGL detector

**Deliverable:** a working card interaction view, calculated entirely in the browser with the existing NGL-derived
worker and RDKit depiction, showing the design first and allowing navigation to its inspirations. No new backend
endpoint or contact detector is needed. D13 removes the proposed Moorhen detector/selector from this implementation.

Stages 6a-6d below are independently reviewable increments. Keep Coming soon until a path is implemented; once real
calculation is available, use accurate pending/empty/unsupported/error states. Record partial completion explicitly;
a placeholder-only release is not completion of the planned interaction implementation.

#### 6a. Prove the contact model, atom mapping and diagram renderer

**Deliverable:** a documented plain contact graph and a browser-rendered reference fixture using the same source SDF
for NGL atom identity and RDKit 2D layout. Establish exact atom/ring mapping across hydrogens, aromaticity, V2000/V3000,
charges and stereochemistry. Keep the original 3D conformer unchanged.

Try InteractionDrawer via its direct `addByJSON` input, using local data and packaged dependencies. Its PDB convenience
methods call ProteinsPlus and are out of scope. Evaluate packaging with the current build/React lifecycle, the supplied
2D scene coordinates, residue circles, label/line overlap and cleanup when cards unmount. Record a final choice:
InteractionDrawer, or a small SVG layer combining the RDKit ligand with locally positioned residues/connections.
The renderer consumes known contacts; it must not invent contacts or replace the NGL classifier.

**Automated/proof checks:** fixture atom/ring mappings, hydrogen removal/reindexing, round-trip identity, stereochemistry
and invalid/missing SDF failures. Demonstrate a readable rendered fixture at actual card dimensions. If a new frontend
dependency is necessary, pin/lock it using the repository's Yarn workflow and retain its license; do not install Python.

**Quick manual checks after completion:**

1. Compare the fixture's ligand drawing with its existing 2D thumbnail: bonds, stereochemistry and labels agree.
2. Inspect known interacting atoms/rings: connections attach to the correct ligand features and named residues.
3. Resize/unmount/remount the proof: labels remain legible and no orphan SVG elements or handlers remain.

**6a implementation and proof, 2026-11-25.** The version-1 graph carries NGL's numeric category, zero-based
ligand CTAB record positions (including all members of a ring), receptor atom names/serials and residue, chain, model,
insertion and alternate-location identity. Distances are in Å between NGL feature centres; the graph labels single-atom
endpoints separately. The depiction reads the same single SDF into a disposable RDKit molecule. It checks the supplied
atom order and coordinates, maps retained atoms across H removal using identities from the original conformer, and fails
on ambiguity. Referenced H stays explicit. One RDKit SVG draw supplies the ligand and the exact screen-space anchors.
The source coordinates and viewer handles never enter a drawing operation.

- **Renderer trial (Edge, local JSON): PASS.** The standalone InteractionDrawer source, D3, SmilesDrawer and Fraction
  drew the upstream test scene via `addByJSON` (188 SVG text nodes). The drawer installs an anonymous window resize
  listener per instance and exposes no destroy method. Chose React-owned SVG over RDKit for virtualized read-only
  cards; it requires no new shipped dependency, listener or external structure upload.
- **Browser proof: PASS.** Run `node scripts/contact-detector/prove-review-diagram.cjs <RDKit JS> <matching WASM> bundles/review-contact-proof.html`.
  Edge and the existing RDKit 2026.09.2 rendered both fixture formats in a 360 × 540 px card with 342 px available width.
  The ionic edge reaches source atom 7, halogen reaches 9, and the stacking edge reaches the centroid of records 1–6.
  The labels read ASP 2 A, ASN 8 A and PHE 5 A. The proof also executes explicit-H removal on a chiral molecule, compares
  the original conformer and drawn isomeric SMILES, retains a referenced explicit H, and checks that unmount removes the SVG. The generated offline HTML is inspectable.
- **Fixture SHA-256** for `complex-protein.pdb` is `bc370c7cff0c36805fddf91eab44601c81600af914d123298c656c6ef6164154`,
  for `complex-ligand.sdf` is `896e408701227ac523be46fbcedb456170594a6d6feda99ee19973bf0c68b246`, and for
  `complex-ligand-v3000.sdf` is `629daf44878a8811cd71408aa74bb54a32dfbeb757b3200c12534f8fd7683a77`.
- **User acceptance pending.** Open the generated HTML, inspect the ring-centre and halogen endpoints and compare
  the ligand labels against the source SDF. The synthetic fixture establishes mapping and drawing, not chemical validation.

#### 6b. Expose NGL contact identities through the computation worker

**Deliverable:** extend `scripts/contact-detector/entry.js` and the worker-facing contract to return contact metadata
before `getContactData` discards feature identity. Include ligand atom/feature sets, residue/model/chain/alternate
conformer identity, category and supported distance metadata, together with detector/profile/input provenance.
Retain the existing geometry arrays so current 3D consumers remain compatible.

Filter to the requested ligand versus its correctly paired environment; avoid protein-protein or unrelated-ligand
contacts. Verify biological assembly/model choices against the corresponding 3D path. Reuse existing file fetching
and input caches, including dataset-only observations and explicit computed-set inspiration resolution. A missing
receptor/input is unavailable, not an empty successful result. Do not require the corresponding structures to be
visibly loaded or change any L/P/C display controls.

Keep computation off the main thread, share identical requests and bound concurrency/cache growth. Regenerate the
vendored module through its existing pinned-source/provenance workflow, not hand edits to generated source. Preserve
the original NGL chemical rules and the current 3D option defaults; explicitly document any diagram-specific profile.

**Automated checks:** existing `contacts/detector.test.js`, worker/client/provenance tests and independent NGL reference
fixtures; verify unchanged geometry alongside new graph identity. Cover aromatic feature sets, duplicate residues,
insertion codes/models, water/metal/hydrophobic option behavior, V2000/V3000, malformed input, worker failure/recovery
and disposal after cancellation. Run affected 3D contact/boundary tests to catch consumer regressions.

**Quick manual checks after completion:**

1. Calculate a real design and an inspiration without changing their 3D visibility: each uses its own input pairing.
2. Compare contacts with the NGL 3D view for the same structures/settings: types and participating atoms/residues agree.
3. Repeat a request and interrupt a pending one: cached work is reused and stale results cannot replace another observation.

**6b implementation and verification, 2026-11-25.** `scripts/contact-detector/entry.js` accepts an opt-in diagram
request. The worker uses the surviving NGL picking indices to export only cross-boundary ligand/receptor contacts.
Ordinary requests still transfer the original five typed geometry arrays. The graph includes type, all ligand and
partner feature atoms, source coordinates and formal charge, distance basis, detector version, effective profile,
alternate-conformer warning, and both coordinate-content SHA-256 hashes. `reviewContactAnalysis.js` owns downloads,
worker disposal, a single calculation slot and a 32-entry runtime result cache. Sharing lasts until the last consumer
releases its request. Switching snapshot/target or closing Review aborts owned work; no live viewer resources are used.

- Input selection follows each member's own ligand and protein files, including inline-only dataset ligands. The
  navigator's fetched SiteObservation ligand may be reused. Receptor fetches use full URLs because basenames in the
  existing 3D PDB cache can collide. A computed set uploaded with a custom PDB retains its declared receptor.
- **Frame check:** the uploader stores the raw experiment PDB when an upload names an observation as its reference.
  For all five local designs, this path and the aligned observation file were distinct. The initial distance check
  did not establish the design frame. A subsequent source-file comparison found that `minimal-fixed-prefix.sdf` has
  the same atom/bond blocks as the five corresponding original records, but all five `ref_pdb` values were reassigned.
  The local fixture therefore verifies software pairing with the declared reference, not the original poses' chemistry.
  The Review resolver uses the explicit reference observation or the unique aligned observation matching upload, crystal,
  crystalform site and canonical-site conformation. Missing/ambiguous references stay unavailable. Each inspiration
  resolves independently. This correction applies only to Review analysis. No coordinates are transformed.
- Profile uses the NGL complex defaults: model 0 plus the supplied ligand, master model 0, weak hydrogen bonds on,
  donor-plane angle 35°, hydrophobic off. NGL concatenation loses alternate-location tags, so diagram analysis first
  takes common atoms plus the observation's stated alternate, or the first sorted available alternate for an unspecified
  conformer. The chosen alternate appears on the card. Multiple coordinate models and unavailable named alternates
  produce an unsupported state. For diagrams, multi-atom ions are excluded so the PDB cannot contribute a second
  choline-like ligand; polymers, waters and monatomic ions/metals are eligible. Ordinary 3D geometry retains the
  existing filter. The input is the supplied asymmetric unit as in the complex's `concatStructures`,
  without generating symmetry mates or changing 3D settings.
- **Regeneration PASS:** `node scripts/vendor-contact-detector.cjs <ngl-root> <three-root> <signals-root>` used the
  README's pinned upstreams and esbuild 0.25.12. 92 computational inputs; module SHA-256
  `7782b8d99dfaeb7df170982626247d57e03062e2411b4f163229967cde167240`. Existing reference geometry tests and
  new V2000/V3000 graph, alternate/insertion and cancellation tests are included in the 6d gate.
- **Manual checks pending:** compare a design and inspiration with their selected receptor on identical input files,
  inspect the displayed conformer, then interrupt a request and reopen the card.

#### 6c. Add card interaction mode and design/inspiration navigation

**Deliverable:** per-card 2D/Interactions switch with a real diagram for supported inputs. Start on the design;
previous/next arrows traverse the design and deduplicated inspirations with a clear current ID and disabled end arrows.
Switching the diagram member does not toggle ligands, change checkbox selection, move the camera or open a details
dialog. Existing ID links and explicit center controls retain their own actions.

Show a compact NGL contact legend and make active calculation settings clear. Handle loading, no contacts, missing
receptor/ligand files, unsupported chemistry and retryable failures distinctly. Keep Coming soon for any still
unimplemented diagram path rather than presenting a blank result. Missing inspiration inputs do not prevent returning
to the design/2D view. Preserve score choices, personal grade/comment drafts, explicit saves and active ligand groups.

Schedule work only for requested visible interaction views; scrolling many 2D cards must not download every protein.
Use owned requests and lazy rendering, with abort/generation checks on member/options/target/snapshot changes. Release
renderer listeners/resources when a card unmounts and retain only bounded plain runtime results. Do not add a detector
selector, native Coot calls, hidden Moorhen host, or another 3D canvas.

**Automated checks:** real graph-to-renderer integration, toggle/member navigation, missing/duplicate inspiration IDs,
correct end arrows/labels, state retention through virtualization and panel close, error retry, stale completion
rejection, keyboard accessibility, lazy input work and isolated click actions. Old snapshots default card mode to 2D.

**Quick manual checks after completion:**

1. Open Interactions on a design: its diagram and correct ID appear; navigate to every inspiration and back.
2. Return to 2D, scroll/filter/close/reopen Review: mode/member identity and unrelated card edits remain consistent.
3. Try a missing-input/error case and switch back: explanation/retry is usable and the main scene stays unchanged.

**6c implementation and verification, 2026-11-25.** Each RHS card offers Interactions in its existing image area.
It opens on the design. The arrows traverse resolved deduplicated inspirations and identify unresolved IDs explicitly.
Each edge is labelled with its contact class and residue. Hovering an edge or its label gives atom identity and
distance. The profile footer states the detector, settings and any selected conformer. A 2D button works while
loading, after empty results, on missing inputs, and in unsupported/error states. A failed request can be retried.

- Only a requested member intersecting the viewport schedules coordinate work. Member, input, scope or attempt changes
  release outstanding work. Local graph/SVG data never enters Redux. Only the card→member ID mapping enters the existing
  Review settings. A missing mapping opens in 2D. Scores, drafts, personal saves and main grades retain their owners.
- **Agent browser:** Django-backed Edge loaded a 360 × 540 card, navigated a design and two distinct inspirations,
  returned to a cached member and restored 2D. There was one viewer canvas and no page error. The final verification
  and frame correction are recorded below. Tests cover lazy requests, cancellation, retry, missing members, disabled
  arrows, member persistence, primitive-only snapshots and keyboard-operable native controls.
- **Manual checks pending:** use the keyboard to navigate the design and its inspirations; compare a saved card mode
  after reopening a snapshot; verify grade/comment drafts and the 3D group remain as you left them.

#### 6d. Validate contact parity, scientific cases and resource behavior

**Deliverable:** verified diagrams on representative real design/inspiration pairs and an accurate acceptance record.
Compare against NGL's actual 3D contacts using identical inputs/options, and independently review expected chemistry.
Cover hydrogen/weak hydrogen, ionic/aromatic, halogen/metal and hydrophobic cases; validate water contacts separately
and do not label direct water hydrogen bonds as water bridges. Unsupported/unavailable cases remain explicit.

**Automated gates:** relevant detector/worker, atom-mapping/renderer, Review, viewer boundary/native contact lifecycle,
queue/transfer and snapshot tests; production build/stats, Moorhen asset integrity and targeted lint per repository
rules. Changes to contact output must preserve existing 3D behavior even though no native Moorhen detector is added.
Stage 9 still provides final whole-feature integration acceptance.

**Quick manual checks after completion:**

1. Compare several real NGL diagrams/3D contact selections, including a design and its different inspirations.
2. Rapidly alternate members/2D mode, change target/snapshot during loading and repeat shared-inspiration transfers:
   no stale diagram, camera jump, lost ligand or blocking-dialog flash appears.
3. Repeatedly scroll a realistic many-card/multi-dataset result while monitoring memory and pending work: concurrency,
   cache size and resource cleanup remain bounded. Record the duration/fixture size and unavailable cases.

**6d verification record, 2026-11-25.** No user-supplied independent annotations were available. Six public
co-crystals supplied separate experimental/literature checks. The tests do not require Python, PLIP,
Moorhen initialization, external analysis requests or uploads. The checker loads the original installed NGL
`RepresentationRegistry.get('contact')` on the same files, conformer and settings and compares the full set of
ligand atom positions in the source record, receptor atom serials, categories and feature distances (0.0001 Å).

| Structure and ligand (author chain A) | Native parity | Independent checks and differences |
| --- | --- | --- |
| 3PTB / BEN 1 | PASS, 3/3 | Reproduced the Asp189 ionic interaction, Gly219 H bond and a direct water H bond. NGL categorizes a ligand–water H bond as type 4; its default-disabled type 9 is for water–water contacts. No bridge is inferred. [Trypsin/benzamidine study](https://dasher.wustl.edu/bio5476/reading/proteins-58-407-05.pdf) |
| 2REG / CHT 1 | PASS, 8/8 | Cation–π contacts to Trp43, Trp90 and Trp205. NGL differs from the published comparison on Tyr119 and Asp45. The downloaded SDF also triggers the explicit NGL/RDKit formal-charge disagreement state during depiction. [Independent assignments](https://github.com/pharmai/plip/blob/master/plip/test/test_literature_validated.py) |
| 1ACJ / THA 999 | PASS, 6/6 | Aromatic stacking with Trp84 and Phe330. [Literature-validated cases and cited primary papers](https://github.com/pharmai/plip/blob/master/plip/test/test_literature_validated.py) |
| 3HS4 / AZM 701 | PASS, 9/9 | Direct coordination of Zn301. The NGL graph also contains weak H bonds, whose individual assignments have only detector-parity evidence here. [Experimental structure and primary citation](https://www.rcsb.org/structure/3HS4) |
| 1P5E / TBS 301 | PASS, 3/3 | The classifier and the independent list agree on the Leu83 halogen bond. NGL also returns Glu81 and omits the listed Ile10. The diagram reports the actual NGL calls. [Independent assignments](https://github.com/pharmai/plip/blob/master/plip/test/test_literature_validated.py) |
| 3PXF / 2AN 305 | PASS, 15/15 | H bonds to Asp145 and Phe146, ionic Lys33, hydrophobic Leu55/Lys56. This reference run enabled hydrophobic contacts, while cards retain the complex default. [Independent assignments](https://github.com/pharmai/plip/blob/master/plip/test/test_literature_validated.py) |

- **Reference replay PASS:** `node scripts/contact-detector/verify-review-references.cjs <fixture-directory>`,
  44/44 NGL records and 15 selected residue/category assertions. RDKit 2026.09.2 mapped all 36 edges
  across the other five original SDFs. The sixth input produced the expected unsupported state. Save each RCSB PDB as `<id>.pdb` and its deposited
  ligand instance as `<id>.sdf`, using lowercase IDs from the table. Inputs came from
  `https://files.rcsb.org/download/<id>.pdb` and
  `https://models.rcsb.org/v1/<id>/ligand?auth_asym_id=A&auth_seq_id=<number>&encoding=sdf`.
  Both NGL paths emitted the existing unhandled-element valence messages for P/Zn. No detector cutoffs were retuned.
- **Automated PASS:** Node 24.18.0, Corepack Yarn 4.17.1. `corepack yarn test:ci --runTestsByPath` with the contact
  analysis, detector, worker factory/client, RHS Review panel, interaction image, receptor resolver, data model,
  grid, workspace, main status, ligand controller, Review settings, viewer boundary, native interactions,
  snapshot shapes/actions, structure-operation queue and pose-transfer suites: **19 suites / 155 tests**, 80.743 s on the final detector.
  Includes a virtualized 10,000-item grid, stale completion and a 35-distinct-input cache-pressure check.
- **Build and assets PASS:** `corepack yarn build`, 60.473 s, `main-dcaea68b8689594d6a82.js`, backend stats validated,
  two existing size warnings. `corepack yarn verify:moorhen-assets` checked 275 files / 114,450,225 bytes.
  Targeted ESLint returned 0 errors, two existing unused imports in `selectionReducers.js`. Prettier passed on
  new files; existing out-of-scope formatting in `generatingObjects.js` and `selectionReducers.js` was retained.
- **Agent browser PASS:** Final production bundle through Django on port 8080, Edge, A71EV2A (five design cards).
  The design and both inspirations rendered. Returning to an inspiration reused its graph. Closing/reopening Review
  restored the selected member. Twelve rapid 2D/member cycles, including interrupted loads, took 3.89 s. After forced
  GC the sampled JS heap was 67,287,580 → 66,921,200 bytes; DOM nodes 7,546 → 7,314; live workers 0 → 0. One main
  canvas throughout, no page errors. These are short-run observations on a small target.
- **Limitations:** The reassigned local `ref_pdb` fixture is suitable for UI/pairing checks only. Runtime cannot certify
  coordinate provenance in arbitrary uploaded files. No large native multi-dataset soak, full Jest or Cypress run,
  or user acceptance. No independent per-weak-H assignments were available in this panel. Water-mediated bridges
  are unsupported. For a choline reference, the worker initially reported two spurious weak contacts to the
  copy of the ligand classed as an NGL ion. Excluding molecular ions from the diagram environment removed both.
- **Snapshot checks:** A Django navigation to an older snapshot URL with a held coordinate request finished with zero
  old diagrams. The local anonymous snapshot layout did not expose the Review opener and in-place snapshot controls
  together. Native in-place switching during interaction calculation remains unverified; the snapshot/ownership tests
  passed. Broader mixed transfer and viewer acceptance remains pending.
- **Recommended user checks:** Open Interactions on an independently known design/observation pair, compare its
  labelled atoms/residues and settings with the corresponding NGL selections, then switch member during loading
  and reopen the panel or a saved snapshot. Check the largest available multi-dataset target for scrolling,
  layout, orientation and preserved grade/comment drafts.

#### Stage 6 follow-up. Always fit the interaction diagram (2026-11-25)

The original SVG imposed a minimum pixel height based on its drawing coordinates. On both reported cards the
142 px minimum exceeded the 141 px available below the navigation and above the footer. Edge allocated a 15 px
scrollbar gutter for that single excess pixel.

`ReviewContactDiagram.js` now sizes the SVG to the viewport in both dimensions. Its contact-count-dependent
viewBox still positions the drawing, and SVG scales the entire viewBox uniformly under D18. Dense diagrams use
smaller labels so the ligand, every contact line and its labels fit together.

- **Automated PASS.** `corepack yarn test:ci --runTestsByPath js/components/preview/review/ReviewInteractionImage.test.js js/components/preview/review/ReviewGrid.test.js` passed 2 suites / 4 tests. Targeted ESLint and Prettier passed.
- **Browser proof PASS.** `node scripts/contact-detector/prove-review-diagram.cjs bundles/review-revision-step1-rdkit.cjs bundles/review-revision-step1-rdkit.wasm bundles/review-contact-proof.html` rendered the three-contact fixture at 342 × 141 px for V2000 and V3000. An 18-contact layout fixture fit at both 342 × 141 and 160 × 141 px. The proof checks the ligand, residue and type labels, lines and endpoints against the viewport bounds and checks for overflow on both axes.
- **Build and assets PASS.** `corepack yarn build` produced `main-e819c0e3123e9ae7dd84.js` in 55.418 s with the two existing size warnings and validated backend stats. `corepack yarn verify:moorhen-assets` verified 275 files (114,450,225 bytes).
- **Agent browser PASS.** In Django-backed Edge on the development and production bundles, P810 (three contacts), P2537 (one contact) and P810's first inspiration all had 141 px client and scroll heights after the change. Each used the full 342 px of available width, with all labels visible. Cards measured 360 × 540 px. Member navigation and return to 2D worked.
- **User acceptance pending.** Open Interactions on P810 and P2537, then inspect a dense inspiration at your usual browser zoom and check the smallest labels.

### Stage 7. Replace the push-only dialog with a combined Export preview

**Deliverable:** bottom-right Export opens a WARNING! dialog with Download SDF file and Push to DesignDB options,
the higher-permissions note, disabled Export confirmation and working Cancel/Escape. Mark each unavailable destination
Coming soon. Preserve the current preview authentication gating and focus restoration.

The dialog must explain that export covers all designs in the target, including hidden/filtered ones. Revise the
mockup's status-promotion wording to reflect D2: Fragalysis status already saves immediately; the future push saves the
latest status/comments to DesignDB. Proposed text: "Export includes all designs in this target, including hidden designs.
Push to DesignDB will save their latest status and comments to DesignDB." Add visible Coming soon context.

Both destination controls are unavailable while their endpoints are missing; show their intended labels and capability
explanations. Do not synthesize a new SDF from RDKit, call existing bulk structure downloads as a substitute, submit
main-status changes, or simulate a successful DesignDB write. The disabled confirmation cannot perform any operation.

**Automated checks:** dialog labels/scope, both Coming soon states, disabled confirmation, zero API/download/grade
mutations on open/option interaction/Cancel/Escape, keyboard focus restoration, logged-out behavior, empty/filtered
Review result, and closing stale dialog on target/snapshot changes.

**Quick manual checks after completion:**

1. Filter to one design and open Export: warning still explicitly covers all designs in the target.
2. Verify both destination labels and Coming soon messages; Export confirmation is unavailable.
3. Cancel and Escape return focus to Export; scene, comments, grades and selections stay intact.
4. Inspect network/download activity while opening/closing: no file, backend mutation or DesignDB request occurs.

#### Stage 7 implementation and verification, 2026-11-26

The user reconfirmed that both backend destinations are still unavailable. The lower-right **Export** button opens a **WARNING!** dialog with two disabled choices, **Download SDF file** and **Push to DesignDB**. Each has a visible **Coming soon** label and an accessible description. The descriptions cover original structures with saved statuses and comments for SDF, and the latest saved statuses and comments plus the higher-permissions requirement for DesignDB. The Export confirmation is disabled. Cancel receives initial focus, and Cancel or Escape returns focus to the opener.

`RhsReviewPanel` supplies the loaded design count from `result.data.observations`, the target-wide observation collection deduplicated across datasets, RHS tags and poses before filtering or pagination. The dialog says “Export will include all designs in this target, even those hidden by filters.” Its count is labelled as loaded and appears once RHS loading finishes. Neither opening nor closing the dialog fetches records, creates a file or dispatches a grade or comment action. The dialog uses the existing Django login gate. Its local open state is scoped to the target, snapshot ID and Review revision.

**Automated PASS.** `corepack yarn test:ci --testTimeout=30000 --runTestsByPath` passed all 57 tests in 6 suites in 147.712 s: ReviewExportAction, RhsSharedFilters, RhsReviewPanel, ReviewWorkspace, rhsObservations and reviewMainStatus. The export cases cover disabled choices and confirmation, permission text, login variants, Cancel/Escape focus, no API or download action, and stale-dialog dismissal on target change and snapshot restore. A fixture with 80 observations reported 80 loaded with both one and zero visible. The first runs exceeded the default five-second limit in the expanded hide-inactive test and reported a structure-filter assertion failure. The empty-preview check was moved into its own target-change case. Both that case and the structure-filter case passed in isolation before the final six-suite run.

**Build and assets PASS.** On Node 24.18.0 and Corepack Yarn 4.17.1, `corepack yarn build` produced `main-b7f5983947ae34cb758e.js` and validated the Django bundle stats, with the two known Webpack size warnings. `corepack yarn verify:moorhen-assets` verified 275 files (114,450,225 bytes). Targeted ESLint and Prettier passed. After browser verification the original development/HMR workflow was restored and its bundle returned HTTP 200.

**Agent browser PASS.** Edge loaded local target A71EV2A through Django on port 8080 using the production bundle. Export was disabled when signed out. In an isolated disposable signed-in session, Show all yielded five designs. Filtering to v3a and then hiding all inactive designs yielded one and zero cards respectively. Both previews still reported five loaded designs. Both destinations displayed Coming soon and stayed unchecked when clicked, and confirmation remained disabled. Cancel and Escape returned focus to Export. The grade filter, unsaved comment draft and viewer canvas survived the first dismissal. The two preview sessions generated zero network requests, downloads or page errors.

**Manual acceptance PENDING.** Filter to one or zero cards and compare the loaded count. Check both Coming soon labels and the DesignDB permission note. Dismiss with Cancel or Escape and check the opener has focus and the original filter and draft are still present.

#### Stage 7 follow-up. Authenticated SDF download, 2026-12-04

The user supplied the SDF endpoint and requested that signed-in users be able to download its file. This supersedes the SDF portion of D8. In `ReviewExportAction`, selecting **Download SDF file** enables **Export**. `RhsReviewPanel` supplies the current target's database ID from `apiReducers.target_on`. Confirmation sends `GET /api/design-review-export/?target_id=<id>` through the shared API client and downloads the returned bytes using the attachment filename. Filters and pagination do not enter the request. **Push to DesignDB** is still deferred.

The existing Django login check gates the controls and the request. The backend checks target permissions. A failed request leaves the dialog open for retry. Canceling or leaving the current review aborts a pending request and discards a late response. The shared API client now accepts an optional response type and cancellation token for this download.

- **Automated PASS.** `corepack yarn test:ci --runTestsByPath` passed all 32 tests in ReviewExportAction, ReviewWorkspace, api and apiCompatibility. Two focused RhsSharedFilters tests also passed with one or zero matching cards. Checks cover signed-out controls, selection, the target ID, attachment bytes and filename, permission errors, retry and cancellation.
- **Build and assets PASS.** `corepack yarn build` compiled the production bundle and validated the Django stats in an isolated build directory. Webpack reported its two size warnings. `corepack yarn verify:moorhen-assets` verified 262 files (76,158,196 bytes).
- **Agent browser PASS.** In the signed-in Django Preview, selecting SDF and confirming Export downloaded `Flavi_NS5_RdRp_design_review_2026-12-04.sdf` for target 1. The file in Downloads was 3,378,935 bytes and contained 1,000 complete SDF records, matching the loaded design count. Signed-out gating was verified in the automated tests.
- **User acceptance PENDING.** Filter the panel to one design, export and confirm the file still contains all target designs. Sign out and check that Export is disabled.

#### Stage 7 follow-up. Export promotes the latest review, 2026-12-05

The new backend accepts `POST /api/design-review-export/` with the current target's numeric database ID in the JSON body, for example `{"target_id": 1}`. This replaces the GET contract recorded on December 4. The user confirmed that export also updates the main status. For each exported design with a review, the backend makes its latest quality status the main status.

The SDF option explains the promotion before confirmation. `ReviewExportAction` submits the signed-in request and downloads the returned SDF. On a successful response, `RhsReviewPanel` refreshes the shared quality statuses from the server so Review and the navigator both reflect the promotion. The refresh shares the existing periodic reader, ignores older responses, and rereads if a review was saved during pagination. A failed refresh preserves the displayed grades. Closing the dialog can discard a download in progress, but cannot undo a promotion already committed by the backend.

- **Backend integration PASS.** The running endpoint advertised POST and OPTIONS. An authenticated Django REST test client submitted a JSON POST for a temporary one-design target with two quality statuses. The response was HTTP 200 with a named SDF attachment and one parseable molecule. Its status matched the newly promoted main status. The previous status was demoted. The fixture transaction was rolled back.
- **Automated PASS.** `corepack yarn test:ci --runTestsByPath` passed 55 tests across ReviewExportAction, reviewMainStatus, ReviewWorkspace, api and apiCompatibility. The refresh regression covers an older poll completing after promotion. Its first fixture reused a record ID and was corrected to model two distinct reviews. Targeted ESLint passed.
- **Build and assets PASS.** `corepack yarn build` compiled the production bundle in an isolated directory and validated the Django stats. Webpack reported its two size warnings. `corepack yarn verify:moorhen-assets` verified 262 files (76,158,196 bytes).
- **Agent browser PASS for signed-out gating.** Chrome showed Export disabled in the Django Preview. The signed-in export was exercised with the temporary fixture.
- **User acceptance PENDING.** On a test target with two different saved reviews for the same design, export once. Check that the SDF and the main status in Review and the navigator agree with the latest saved review.

### Stage 8. Extend settings persistence and transition cleanup

**Deliverable:** snapshot-safe defaults/restoration for shared sort property/direction, header score metric, per-card
metric overrides, 2D/Interactions mode and any selected diagram-member ID needed by the implemented UI. Use stable
target/observation/source IDs. Do not persist fetched score values, descriptors, comment history, drafts, images,
diagrams, promises, pending requests or native handles. Modal open state stays transient.

Normalize both full-state hydration and same-project incremental restore; snapshots from before this revision and
before Review must get the intended defaults without inheriting current settings. Preserve saved ligand-group ownership,
caches, queue tombstones, native resources and camera transition ownership. A snapshot never rolls back current server
grades/comments. Retain target-scoped runtime comment drafts across switches as established in stage 5.

**Automated checks:** minimal save whitelist with circular native references, old/partial/malformed fields, missing
score/source/observation IDs, full/in-place restore, ordinary reload defaults, real target reset, late async results,
missing datasets and shared ownership across restore. Inspect shaping/dispatch/reducers and nearest tests together.

**Quick manual checks after completion:**

1. Save two snapshots with different score overrides, sort order and card mode; switch between them without a viewer remount.
2. Restore an old snapshot: new controls use defaults and no settings leak from the previous snapshot.
3. Save a comment after creating a snapshot, then restore it: current server history remains current.
4. Reload a saved snapshot URL and a normal target URL; test another target with pending image/descriptor work if a second fixture exists.

#### Stage 8 implementation and verification, 2026-11-26

The existing `selectionReducers.review` record holds the pane owner and visibility, height, card size percentage, sort property and direction per side, source-qualified header score, per-observation score overrides, diagram member IDs and ligand-group ownership. A diagram member identifies the design or inspiration to show in Interactions. Removing the entry selects 2D. Shared RHS filter settings remain in `selectionReducers.unifiedFilter.rhs`, with the design text search in `previewReducers.molecule.searchStringRHS`. Fetched scores, descriptor values, diagrams, images, drafts, status history, dialogs, pending work and viewer handles stay outside saved Review settings.

Each restore uses the destination's settings. A pre-Review snapshot opens with the pane closed. Opening Review starts at 100% card size, the one-row height estimate of 670 px, Pose name ascending, 2D pictures and empty card overrides and ligand-group ownership. The header uses the first numeric score available, then the first available score if none is numeric. Older snapshots with some Review settings keep their valid saved choices. A missing RHS search now clears the previous search on an in-place switch. A valid score sort now uses the same normalized source-qualified ID as the header and cards. An absent saved inspiration displays an unavailable message with its ID and lets the user choose another member or return to 2D.

Snapshot switching reads the separate state resource first and can recover the embedded legacy state when the response has no state or returns HTTP 404. Other request errors propagate. Opening a project root also tolerates missing legacy metadata. Full-state hydration now keeps the current server quality feed, including reviews saved since the snapshot. The existing in-place switch still applies incremental changes to the live viewer, and unsaved comment drafts retain their target and observation scope.

**Automated PASS.** On Node 24.18.0 and Corepack Yarn 4.17.1, the first four focused Jest suites passed all 33 tests. The broader `corepack yarn test:ci --runTestsByPath … --testTimeout=30000` run passed all 187 tests in 19 suites (162.331 s). Coverage includes switching A → B → legacy → A in one Redux store, direct hydration, equivalent score IDs from differently formatted JSON, missing sources and inspirations, shared ligand ownership, draft and modal lifetimes, target resets and late completions. Snapshot, queue, NGL adapter, viewer boundary and pose-transfer suites exercised cache retention, incremental removals, superseded requests and interrupted camera motion.

**Build and assets PASS.** `corepack yarn build` produced `main-4d7940506404e03b5d17.js` and validated the Django bundle stats, with the two existing Webpack size warnings. `corepack yarn verify:moorhen-assets` verified 275 files (114,450,225 bytes). Targeted Prettier passed on all nine changed JavaScript files. Targeted ESLint reported zero errors and 17 existing warnings in the project and snapshot dispatch modules.

**Agent browser PASS.** Edge opened A71EV2A through Django on port 8080. The normal snapshot button saved two configurations, each to its own session project. To exercise the same-project switch, a disposable child snapshot used the second save's exact state in the first project. A second child used embedded legacy state with Review fields omitted. The production bundle restored A (65% cards, descending Energy sort, a card override and the selected A71EV2A-x0188a interaction diagram), B (90%, ascending molecular weight, a different header, inherited card score and 2D), then A again. The original viewer canvas stayed attached and an unsaved comment draft survived the switches. The legacy fixture closed the pane and reopened with defaults. Reloading A's snapshot URL restored its settings and cleared the runtime draft. Opening the normal target URL used the defaults.

A personal grade and comment saved after creating the snapshots returned HTTP 201. Switching to B and back to A retained the newer grade and comment in History. Opening the project root independently restored its INIT settings and showed the same current review. The final browser run reported zero page errors. The original HMR bundle URL on port 3030 returned HTTP 200 after verification.

**Native cross-target check NOT RUN.** The local target API lists only A71EV2A. Target resets and late image, descriptor and interaction results have automated coverage. The legacy browser fixture was constructed from a local save. User acceptance with an actual historical snapshot remains pending.

**Recommended manual checks**

1. Switch between two snapshots with different header and card scores, card sizes and interaction members. Check the selected member and the displayed score value on the same card.
2. Open a pre-Review snapshot, then open Review and check 100% card size, Pose name ascending and 2D pictures.
3. Save a personal grade and comment, open an earlier snapshot, and check the grade and the new entry in History.

### Stage 9. Run native integration and performance acceptance

**Deliverable:** verified end-to-end revised Review behavior and a final accurate acceptance record. Use the Django
page shell (normally port 8080); the standalone Moorhen proof route does not test this feature. Reload before retesting
viewer changes that could leave old resources behind. Test the configured viewer, and document any alternate-engine
coverage separately rather than inferring it from mocks.

**Automated gates:** all relevant focused tests, the full `yarn test:ci` suite, `yarn build` with backend stats validation,
`yarn verify:moorhen-assets`, targeted ESLint and diff/format checks. Use Node 24.18.x/Corepack Yarn 4.17.1. Record actual
counts and existing warnings; do not reuse the original plan's old totals as a current pass. No default remote Cypress run.

**Native checklist:** target load; LHS/RHS toggles; new pictures/links/focus; repeated forward/back transfers with shared
inspirations and protein/maps; viewer rotation and manual interruption; Default/Draggable layout switching/resizing;
save/restore and same-project transitions; incremental removal and orientation restoration; no blocking-dialog flashes;
comment write/failure behavior; real NGL interaction diagrams, design/inspiration navigation, contact parity and
accurate unavailable states; export placeholders. Use a realistic many-card/multi-dataset fixture and
repeat scroll/toggle/transfer cycles while monitoring tab memory and native/Redux cleanup acknowledgements. Record the
duration/sample method and avoid treating one heap sample as proof against GPU/native leaks.

**Quick user checks after completion:**

1. Review a design from picture activation through metric selection, personal grading and explicit grade/comment save.
2. Compare sorting/filtering with the navigator, including two datasets and shared inspirations.
3. Switch layouts and snapshots after changing settings; confirm camera, scene, saved comments and active groups.
4. Inspect a real design/inspiration interaction diagram and a missing-input case; SDF and DesignDB still show Coming soon.

#### Stage 9 verification, 2026-11-26

**Full suite and build PASS.** Node 24.18.0 and Corepack Yarn 4.17.1. `corepack yarn test:ci --testTimeout=30000` ran all 130 suites and all 911 tests passed in 251.976 s. `corepack yarn build` produced `main-4d7940506404e03b5d17.js` in 32.049 s and validated the Django bundle stats. Webpack reported its two known size warnings. `corepack yarn verify:moorhen-assets` verified 275 files (114,450,225 bytes). The full suite includes both adapter implementations, snapshot/transfer queues, the 10,000-item grid test, contact analysis and cancellation, and the Review workflow tests.

**Static checks.** Targeted ESLint and Prettier passed for all 53 changed Review and Review-settings JavaScript files. `git diff --check` passed. An additional lint run across 81 changed JavaScript and CommonJS files reported 57 errors, all in `MoorhenViewerAdapter.test.js`, plus 29 warnings across the tree. Linting that test at HEAD produced the same 57 rule/message pairs. The broad Prettier CLI check flagged eight existing files and could not infer a parser for two CommonJS scripts. Rechecking with the Babel parser and normalized checkout line endings found seven files with formatting differences, each already failing at HEAD. This verification stage leaves the existing source formatting in place.

**Native environment.** A fresh isolated, signed-in Microsoft Edge 158.0.4370.33 session used the production bundle through Django at `http://127.0.0.1:8080`, with the configured NGL viewer, RDKit and software WebGL. The unmodified A71EV2A target had five designs and one computed dataset. Browser input exercised the normal UI. The resource checks observed the live Redux display lists and the registered NGL stage. A separate browser-only fixture exercised a larger list. This stage's source change is this verification record.

After the production checks, Django again referenced the original development/HMR bundle on port 3030 and its URL returned HTTP 200. The saved grade/comment and test snapshots used the authorized disposable local database.

**Contact reference replay PASS.** `node scripts/contact-detector/verify-review-references.cjs <local-reference-directory>` matched all 44 atom/residue/type/distance records from the original NGL representation on the six stage 6 reference structures and passed all 15 selected residue/category checks. The original NGL path emitted the known P/Zn element messages. The scientific differences and scope of the independent reference assignments are documented under stage 6d.

**A71EV2A contact parity PASS.** Applied the same comparator to the five local design MOL files and ten distinct inspiration ligands, using the Review receptor resolver, its conformer and the actual aligned PDB files served by Django. All 44 contacts matched native NGL on category, ligand atom records, receptor atom serials and distance rounded to 0.0001 Å. For v1a through v5a the counts were 3, 1, 0, 0 and 1. This comparison establishes detector agreement on the local inputs. Independent scientific assignments for these designs remain pending.

**Native integration**

| Check | Result |
| --- | --- |
| Card controls, details and diagrams | PASS. The design and inspiration ID buttons opened the matching property dialogs. A header score change cleared the individual override. P810 rendered Tyr89 and Gln95 weak H bonds and a Gly127 H bond. Its x0188a inspiration also rendered. At 50% card size the diagram had no overflow on either axis. P1410 showed the empty-contact result. Supplying an empty ligand response in a separate browser test displayed the missing-coordinate message. |
| Layout and viewer input | PASS. Dragging the Review divider changed the pane from 672 to 588 px. Close/reopen kept 588 px. Default → Draggable → Default kept the same mounted canvas and camera matrix. Rotating while a real v4a ligand request was held preserved the user's rotation after the group finished loading. Removing the group restored the three baseline scene objects. |
| Personal review and Export | PASS. An injected HTTP 503 kept the selected grade and comment draft, and History showed no new entry. Retrying through the real local endpoint returned HTTP 201 and the saved comment appeared in History. With zero visible cards, Export showed five loaded designs, both destinations marked Coming soon, and disabled submission. |
| Snapshot save, switch and restore | PASS for the stored state. The normal save control created local snapshot 10 with the active v1a group, its ownership, score settings and camera. A cold load of its URL restored those settings, five native objects and the stored orientation. Switching in place to a different same-project snapshot removed the two extra objects, preserved the canvas, and matched the destination camera to within 1.1 × 10⁻¹⁴ per matrix element. No dialog appeared in 69 sampled animation frames. Interrupting a moving snapshot camera with the mouse preserved the user's final rotation. The legacy fixture reopened with 100% cards and Pose name ascending. |
| Older snapshots already in the local database | PASS. A cold load of snapshot 1 retained its saved 452 px pane height while using the defaults for newer controls. Snapshot 5 from 19 November had no Review record. The pane started closed. Opening it via Designs showed 100% cards, Pose name ascending, Energy as the default header, inherited card scores and 2D images. |
| Switching with an interaction request in flight | PASS. The browser held the v5a ligand request, then switched to a snapshot with that card in 2D. The old request was aborted and its diagram never appeared. Reopening Interactions in the new snapshot rendered a fresh diagram. |
| Saving immediately after a viewer rotation | **FAIL.** On the normal A71EV2A target page, opened the snapshot panel, dragged the canvas and immediately used its save control. Local snapshot 11 stored the exact pre-drag matrix. Its largest element difference from the live rotated matrix was 23.4583. Repeating the test with a 550 ms pause before saving produced snapshot 12, whose stored matrix matched the live view exactly. NGL sends camera updates to Redux through a 250 ms debounce in `js/components/nglView/nglView.js`. The save path in `js/components/snapshot/redux/dispatchActions.js` reads the Redux orientation. The immediate-save case remains open. |

**Native transfer and performance checks**

| Run | Procedure and observed result |
| --- | --- |
| Five real designs, group ownership and camera | Initial NGL and Redux registries agreed on the reference protein, x0188a ligand and x0188a hit protein. Activating v1a and v2a, then removing v1a, retained the shared x0229b ligand and independently displayed x0188a. The v2a center control and canvas rotation changed the camera. Removing v2a returned both registries to the initial three objects. |
| Five real designs, repeated pose transfer | Enabled density on x0188a and opened the source pose's F dialog so its inspiration settings participated in transfer. After one warm-up round trip, ran ten v1a → v2a → v1a cycles with thumbnail scrolling and interaction/2D toggles in 40.9 s. On each leg the previous design disappeared, shared x0229b remained, and Redux object names matched the native scene. On v2a all three inspirations had ligand, protein and density. At every sampled v1a return there were eight objects, 14 renderer geometries, two textures, two live page workers, zero unacknowledged display intents and zero NGL tasks. No page errors. |
| Larger browser-only fixture | Used the application's dataset actions in one disposable tab to place 180 distinct, coordinate-bearing A71EV2A experimental observations into two local dataset lists of 100, with 20 in both. The five genuine designs remained in the panel, giving 185 unique cards. Sorting by each dataset's same-named numeric score gave matching first-five results in Review and the navigator. Searching x1146a retained it and the displayed x0188a in both surfaces, with x0188a in Review's leading displayed-only block. Clearing the search restored 185 cards. Molecular-weight sorting and the 185-design Export count also worked. This fixture required no backend writes. |
| Scrolling the 185-card fixture | After warm-up, completed 12 passes and 72 scroll positions in 15.321 s. Each pass reached card 185. At most 16 cards were mounted at the measured positions. Median and 95th-percentile times from setting scroll position through two browser animation frames were 189 and 306 ms, including automation overhead. Native and Redux counts remained three, renderer geometries six, workers zero and pending display/native work zero. No page errors. |
| Group cleanup and navigation with 185 cards | After warm-up, repeated activation of v1a and v2a and removal of each group 24 times (96 group operations in 115.0 s). Each cycle retained the shared inspiration until its last owner released it and returned both registries to their three original objects with zero pending work. At six-cycle intervals, post-GC heap measured 89.42, 91.00, 91.44, 91.97 and 92.18 MiB. Renderer counts stayed at six geometries and two textures. Four subsequent forward/back transfer cycles passed on all eight legs, with the shared ligand present and native/Redux object names agreeing. No page errors. |

Memory samples used Edge DevTools Protocol `HeapProfiler.collectGarbage`, `Runtime.getHeapUsage` and `Memory.getDOMCounters` in an 1860 × 1180 viewport. For pose transfers, JS heap was 71.36, 73.34, 74.23, 74.90 and 75.09 MiB at warm-up and cycles 2, 5, 8 and 10. DOM nodes went from 7,764 to 7,912 and then stayed there. For the larger fixture, heap was 83.56, 83.83, 85.62 and 85.71 MiB at warm-up and cycles 4, 8 and 12. DOM nodes ranged from 18,210 to 19,772. Both runs ended above their starting JS heap. Longer sessions and hardware GPU memory remain manual checks.

**User acceptance PENDING.** The immediate-rotation save is a confirmed failure. Native checks on a second target, a genuine large multi-upload design target and a prolonged hardware-GPU session were **NOT RUN**. A71EV2A is the only target in this local stack. The larger list used a browser-only fixture. Snapshot coverage includes pre-existing local saves and a purpose-built legacy fixture. The live viewer was NGL. Moorhen had automated adapter and static-asset coverage only. Remote Cypress was not run.

**Recommended manual checks**

1. On a workstation with a hardware GPU, repeat scrolling and transfers on a representative multi-upload design target. Include the source F dialog, proteins and density maps. Check interaction latency, the scene after removal and memory over a longer session.
2. Load an actual pre-Review snapshot, then a current snapshot. Check card size, score overrides, active groups, camera and the latest personal review. Retest the immediate-after-rotation save after its follow-up fix.
3. Compare a design and an inspiration with independently known contact assignments. Confirm that the residue/atom labels and the distinction between missing coordinates and an empty contact list are clear.

## Deferred integration contracts

The [Stage 7 follow-up](#stage-7-follow-up-export-promotes-the-latest-review-2026-12-05) records the current SDF download contract.
The backend produces the records and their properties. The remaining integration is the DesignDB push.
- **DesignDB:** define target/design identity mapping, server-enforced permission, payload/history selection, scope
  preview, idempotency/retry, partial failure/reporting and external-write confirmation. A Fragalysis grade save is
  independent of this operation. Do not invent permission flags or simulate a successful external push.

NGL interaction diagrams are now in scope for stage 6 under D13, using existing input APIs; they are not deferred on
a new endpoint. ProLIF/backend interaction integration and native Moorhen detection remain outside this revision.

No endpoint availability is inferred from old similarly named download routes. Update this section when actual backend
contracts arrive and add separate runnable stages/tests before enabling those integrations.

## Documentation and verification protocol

After each stage or material follow-up, append an implementation record under that stage containing:

1. Date/status and the concrete user-visible result, with actual changed paths.
2. Final decisions, deviations from this plan and why; distinguish confirmed requirements from proposals.
3. Automated commands and real results/counts, build/assets/lint outcomes and existing warnings.
4. Agent browser procedures/results and evidence, marked PASS/FAIL/NOT RUN; include fixture and resource limitations.
5. Remaining work/Coming soon integrations and a short recommended manual checklist for the user.

Keep the progress table synchronized. Do not mark user acceptance complete on the basis of automated/agent checks.
Do not leave implemented code undocumented when ending a stage. The root `AGENTS.md` now makes this workflow persistent.

### Planning-task implementation and testing record (2026-11-25)

- COMPLETE: transcribed the four mockups, compared current Review/data/viewer/quality/snapshot code and nearest tests,
  asked clarifying questions, and recorded D1-D10 plus proposed implementation defaults and deferred backend contracts.
- COMPLETE: created this revision plan, linked it from the original plan without removing its completed history, and
  added reusable staged-work documentation instructions to root `AGENTS.md`.
- PASS: local computation-only probe with Node **v24.18.0**, importing the shipped `detectContacts` and existing
  `complex-protein.pdb`/`complex-ligand.sdf` fixtures with paired `/0` and `/1` selections. Returned **3 contacts**, types
  **1, 3, 5**, and keys `position1`, `position2`, `color`, `radius`, `types`; **no atom/residue metadata**. The existing
  zinc charge/protonation warning appeared. This proves the current output boundary, not a working 2D diagram.
- PASS: `corepack yarn test:ci --runTestsByPath js/viewer/contacts/detector.test.js js/viewer/contacts/ContactWorkerClient.test.js js/viewer/contacts/createContactWorker.test.js`:
  **3 suites / 22 tests**, **7.932 s**. These are current detector/worker regression checks, not revised-card acceptance.
- COMPLETE: consulted the primary library documentation linked above. No ProLIF/PLIP installation or end-to-end diagram
  rendering was performed. This initially proposed a backend/service feasibility gate for stage 6; that proposal was
  subsequently withdrawn under D11, as recorded below.
- NOT RUN: live browser/server checks; server availability was pending and no product implementation was requested in
  this planning task. All stage manual checklists are future checks, not observed passes.
- NOT RUN: full application tests/build/assets validation; no application/dependency/backend source changed.
- PASS: documentation checks verified sequential stages 1-9, the existing local baseline link and the original plan's
  revision link, LF line endings in the new plan, and no trailing whitespace in the three changed documents.
  `git -c core.safecrlf=false diff --check` also passed; existing documents retain their original line endings.
- User acceptance of the planned implementation remains pending. No stage 1-9 implementation, backend data mutation,
  export, external submission, dependency installation or runtime preservation-contract change was performed.

### ProLIF proposal withdrawn: plan follow-up (2026-11-25)

Historical intermediate scope: the placeholder-only decision in this record was later superseded by D13 and the
NGL-only stage-6 implementation plan below. The ProLIF/backend exclusion remains current.

- The user requested a ProLIF integration plan, then explicitly withdrew it because backend integration would be needed.
  Recorded D11; removed the ProLIF prototype/backend feasibility work from stage 6 and its dependency/progress text.
- ProLIF/PLIP findings remain historical research. Real interactions are not an active integration track. Stage 6 now
  delivers only the 2D/Interactions toggle and Coming soon content, with state retention and no analysis requests.
- Read-only investigation before withdrawal inspected the existing backend dependency/observation definitions and
  official ProLIF fingerprint/plotting/preparation documentation. No backend files or dependencies were changed and
  no ProLIF code was installed or executed.
- NOT RUN: product tests, builds, browser checks or backend experiments; this follow-up updates the plan only. Earlier
  detector test results above remain the original planning-task results, not fresh integration verification.
- PASS: documentation checks confirmed intact local links, stages 1-9, D11 and the placeholder-only stage 6, LF line
  endings and no trailing whitespace. `git -c core.safecrlf=false diff --check` passed.

### Frontend interactions scoped to NGL: plan follow-up (2026-11-25)

- The user requested two selectable detectors in the plan (D12), then removed native Moorhen detection after its browser
  WASM requirement was explained (D13). The final scope is NGL only, with no detector selector or new Coot runtime.
- Replaced the active placeholder-only stage with 6a-6d: shared contact graph/atom mapping and renderer proof; NGL
  metadata provider; card diagrams and design/inspiration navigation; contact/scientific/resource verification.
  Added deliverables, dependencies, actual-implementation record slots and quick manual checks for each sub-stage.
- Documented existing NGL worker reuse, stable original-SDF-to-RDKit identity, generated-source/provenance preservation,
  lazy bounded computation, error/cancellation behavior, cache/snapshot exclusions and unchanged main-view controls.
  InteractionDrawer's local JSON path is the renderer candidate, with a small SVG renderer as the documented alternative.
- Updated the current decision/progress/deferred/final-acceptance sections while retaining earlier planning/test history.
  SDF/DesignDB remain Coming soon; ProLIF and backend changes remain excluded. Existing Moorhen 3D preferences are intact.
- NOT RUN: application tests/builds, live browser diagrams, dependency installation or runtime experiments. This task
  changed the existing Markdown plan only. Earlier detector test counts are historical results, not new diagram validation.
- PASS: documentation checks confirmed stages 1-9, interaction sub-stages 6a-6d, decision D13, valid local links, LF line
  endings, no trailing whitespace and no active native-Moorhen provider stage. `git -c core.safecrlf=false diff --check`
  passed. No application source or dependency changes were made.

### Shared backend score properties across uploads (2026-12-09)

The user requested one Review score and sort choice for each backend `result_property` ID. For these
properties this replaces the upload-specific choices described in the earlier stages.
`reviewDataModel.js` groups result rows by property ID and retains each row's upload and result ID.
Dataset membership still governs which compound-level results apply to an observation. Equal names
on different property IDs remain distinct. Legacy scores without a backend property ID keep their
source-specific keys. Conflicting values for one observation remain unavailable for sorting.

Header selections, card overrides and RHS sort settings accept the shared property key. A saved
upload-specific choice resolves to the shared key when its corresponding result source is present.

- **PASS, live Django Preview.** On Flavi_NS5_RdRp, `moc_combo` appeared once in the header score
  and sort selectors, and once in each of three sampled card selectors. Selected both sort directions
  in the Review panel. Compared all 1,136 entries supplied to the displayed grid against the two
  source SDFs in each direction. Every design appeared once with its supplied score, including
  1,000 Mocassin and 136 Knitwork designs. Ascending scores ran from 0.236 to 0.937 and descending
  scores from 0.937 to 0.236.
- **PASS, focused tests.** The Review model, ordering, score row, shared filters and saved settings
  suites passed all 44 tests, including restoration of upload-specific header, card and sort choices.
- **PASS, full suite.** `corepack yarn test:ci --silent` passed all 1,029 tests in 140 suites.
- **PASS, build and lint.** The isolated production build and Django bundle-stats validation passed.
  All 262 Moorhen assets verified. Webpack reported its two size warnings. Targeted ESLint passed.

**Manual check for user acceptance.** Open Design Review for Flavi_NS5_RdRp, choose `moc_combo`
under both Select score and Sort by, then toggle Ascending. Confirm cards from both uploads appear
in the shared score order. User acceptance is pending.

### Score download feedback (2026-12-09)

Design Review shows “Downloading more scores…” beside Select score while choices are available and
the download is still running. The toolbar reads the score loader's existing status. Users can
select a downloaded score immediately and keep that selection when the download finishes.

- **PASS, live Preview.** Delayed one score request in an isolated browser. Selected `moc_combo`
  while the message was visible. After releasing the request and allowing the download to finish,
  the message disappeared, the selection persisted, and score sorting became available.
- **PASS, automated.** All 11 tests in `ReviewScoreRow`, `useRhsReviewData` and `reviewDataApi`
  passed, including partial downloads, successful completion and removal of the loading message
  on error. Targeted ESLint passed.
- **PASS, build.** The isolated production build and Django bundle-stats validation passed. All 262
  Moorhen assets verified. Webpack reported its two size warnings.

**Manual check for user acceptance.** Open Design Review during a score download and choose an
available score. Confirm the message clears when loading finishes. User acceptance is pending.

### Sort designs by original filename (2026-12-09)

The user confirmed that **Original filename** means the uploaded SDF filename. Design Review and
the Design navigator share this choice under **Sort by**. The filename comes from the computed
set’s existing `submitted_sdf` field. `reviewOrdering.js` uses each design’s dataset memberships
and compares the decoded filenames in natural order, so `Run 2.sdf` precedes `Run 10.sdf`.

Within each file, cards follow pose name and then observation ID. Designs with no known filename
come last in either direction. A design in multiple uploads appears once under its first filename
in ascending order. `reviewSettings.js` preserves the filename sort and direction in saved RHS settings.

- **PASS, live Preview.** On Flavi_NS5_RdRp, selected Original filename and toggled Ascending in
  Chrome. Compared all 1,136 grid entries against membership from the local compound-sets API
  in both directions. Ascending placed the 136 Knitwork designs first, starting at v547a.
  Descending placed the other 1,000 designs first, starting at v1a.
- **PASS, automated.** The `reviewOrdering`, `RhsSharedFilters` and `reviewSettings` Jest suites
  passed all 36 tests. Cases include shared uploads, missing filenames, both directions and snapshot
  restoration. Targeted ESLint passed. The isolated production build and Django bundle-stats check
  passed with the two existing size warnings. All 262 Moorhen assets verified.
- **NOT RUN, user acceptance.** Open Design Review, choose **Show all**, select **Original filename**
  and toggle **Ascending** to reverse the file groups.
