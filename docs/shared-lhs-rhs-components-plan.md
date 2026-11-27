# Shared LHS and RHS components

**Status** — Stage 1 implemented and verified on 2026-11-27. User acceptance is pending. Stages 2–5 are planned.

## Requirements and scope

- The user requested one implementation for corresponding hit and design interfaces. The LHS and RHS wrappers supply
  everything specific to their side, including how a control looks, which data it reads, and what a click does.
  Shared components may act on a supplied capability or compare a dialog owner with the current instance.
- This plan covers the five findings from the navigator and tag review. Both sides must retain their current
  behaviour, including existing defaults, permissions, Redux action effects and API payloads. The original request
  covered planning. The follow-up authorized stage 1 only. See the [repository architecture rule](../AGENTS.md#shared-lhs-and-rhs-components).

**Proposed implementation approach.** Extend the existing wrapper props, view configurations and component slots.
Keep static configuration and component types stable. Bind callbacks to changing state only where needed. Pass these
values through React, keeping functions and components out of serialized Redux state. Each stage should be independently
reviewable and leave both navigators runnable.

**Open question for future product work.** Should an RHS-owned Observations dialog eventually edit design poses?
Today its built-in pose commands use the LHS collection. Stage 5 preserves that routing, so this question does not
block the refactor. A change to which pose gets written would need a separate decision.

**Deferred.** New controls, changes to pose-editing semantics, migration of snapshot fields, and cleanup of legacy
names or unused screens are outside these five stages. No change to a preservation contract has been authorized.
The existing [Design Review plan](design-review-client-revision-implementation-plan.md) records the RHS-specific
filtering and review work on which the navigator depends.

## Baseline and verification method

Before each implementation stage, exercise or capture the affected path on the unmodified baseline and add a focused
regression test where the named suites do not cover it. Reuse the same fixture and assertions after the change.
Use distinguishable records and selection state on the two sides so a test can detect reads or writes to the wrong
collection. Use a disposable, writable target for pose or tag edit checks. Record missing fixtures explicitly.

Run the named existing suites with `yarn test:ci --runTestsByPath <repo-relative test paths>`. Test names below
identify existing files. Additional scenarios are proposed coverage. Perform manual checks through Django Preview,
with both navigator panels mounted. Record automated results, browser observations and user acceptance separately.

## Stage 1 — Let the RHS wrapper supply the inspiration dialog

**Depends on** the existing RHS transfer-dialog callbacks and the row anchor maintained by the shared list.

**Deliverable.** Give `PoseList` an optional dialog slot. `PoseListRHS` supplies a stable component that reads the open
flag and mounts `ObservationInspirationDialog` with the current anchor, ligand representations, ref and existing
tooltip path. `PoseListLHS` omits the slot. Remove the literal RHS check and the inspiration-specific subscription
from the shared list. Keep the ordinary Observations dialog's owner comparison, and keep the existing transfer
callbacks responsible for closing, restoring and reanchoring the inspiration dialog. [List](../js/components/preview/molecule/poseList.js) · [RHS wrapper](../js/components/preview/molecule/poseListRHS.js) · [Anchor handling](../js/components/preview/molecule/usePoseTransferNavigation.js)

**Automated verification.** Run `observationsView.test.js`, `usePoseTransferNavigation.test.js`, `poseTransfer.test.js`
and `rhsPoseTransferConfig.test.js`. Add a test with both navigators mounted. Opening the RHS dialog should produce one
dialog at the selected row. Verify close, reanchor at the destination on success, and restore at the source on transfer
failure. Use the ordinary dialog's existing ownership test as a separate regression check.

**Manual checks.** Open and close F on one design, then open F on another. Leave it open and transfer forward and back,
including across a page boundary. Open an ordinary LHS Observations dialog and verify it still follows its own row.

### Stage 1 implementation and verification — 2026-11-27

`PoseList` now supplies its current row anchor to an optional `RowDialog` component. The RHS wrapper supplies
`RhsInspirationDialog`, which subscribes to the open flag and owns the dialog ref, tooltip path and ligand
representations. The LHS wrapper uses the list without supplying a slot. Ordinary Observations dialog ownership
and the transfer callbacks use their existing implementations.

| Check | Result and evidence |
| --- | --- |
| Automated baseline | PASS — the four stage 1 Jest suites passed all 55 tests before the source edit. The new two-navigator test also passed against the original implementation. Its first fixture run identified a missing toast provider, which was added to match Preview. |
| Automated regression | PASS — `corepack yarn test:ci --runTestsByPath` with the four stage 1 suites, `poseListInspirationDialog.test.js`, `useScrollToSelectedPose.test.js`, `poseRowSubscriptions.test.js`, `poseRowWrapper.test.js` and `RhsSharedFilters.test.js` passed all 85 tests across nine suites. The new test also passed individually after final test formatting. |
| Failure recovery | PASS in Jest — with both real navigator wrappers, row controls, transfer callbacks and Redux mounted, an injected failure after the transfer cleared the dialog restored its source row anchor and inspiration IDs. The test substitutes the dialog body so it can inspect the actual anchor element and RHS ligand radius passed to it. [Regression test](../js/components/preview/molecule/poseListInspirationDialog.test.js) |
| Source checks | PASS — targeted `corepack yarn exec eslint` on both edited components and the new test reported zero errors. The one `exhaustive-deps` warning in `poseList.js` also occurs on the pre-change file. The test fixture uses the application's existing MUI GridLegacy component, which emits its deprecation warning. |
| Agent browser check | PASS — in Django Preview on A71EV2A, F on v1a opened Computed Inspirations and a second click closed it. F on v2a showed three inspirations. A forward transfer to v3a showed its two inspirations in a single dialog. Transferring back restored v2a's three. On LHS, the ordinary Observations dialog followed x0188a to x0229b and closed. The served development bundle contained the new RHS component and slot. |
| Live cross-page transfer and failure injection | NOT RUN in the browser — the target had five designs on one page. Automated coverage exercised navigation beyond page one and the separate source-anchor recovery path. |
| Full suite, production build and asset verification | NOT RUN for stage 1. The end-of-plan gates remain scheduled after stage 5. |
| User acceptance | Pending. On a target with more than 30 designs, open F in the last row of page one, transfer forward and back, and check that one dialog follows the active row. On LHS, open the observation count on two successive hits and check that the dialog follows the second hit. |

### Follow-up — Fragalysis overlays above Moorhen, 2026-11-27

The reported overlap was reproducible in Django Preview on A71EV2A. The Observations panel used a bare MUI Popper,
and Moorhen's controls participated in the page's stacking order. At five of six sampled intersections, the browser
hit the native menu button inside the visible bounds of the Observations panel.

The embedded Moorhen host now establishes a CSS stacking context for its canvas, controls, labels and status badge.
The application theme gives body-portaled MUI Poppers a default layer below the app bar. More specific tooltip and
autocomplete styles retain their layers. The bundled Lhasa ligand builder attaches menus, popovers and hints directly
to the document body with inline z-indices, so narrowly scoped rules place those above the viewer and below application
overlays. The fix applies to both navigators. [Viewer host](../js/components/moorhenView/MoorhenView.js) · [Application theme](../js/theme/index.js)

| Check | Result and evidence |
| --- | --- |
| Focused Jest | PASS — `corepack yarn test:ci --runTestsByPath` for the theme, Moorhen host, resizable layout, rich tooltip, inspiration dialog, observations view and observation filter passed 15 tests across seven suites. Coverage includes host isolation and the relative layers of a real MUI Popper, a tooltip, and representative body-portaled Lhasa elements. |
| Full Jest suite | PASS — `corepack yarn test:ci --silent` passed all 928 tests across 132 suites. |
| Agent browser check | PASS — after the fix all six LHS menu intersections hit Observations. Clicking **Select all** directly over **Ligands** checked the observation. On RHS all five tested intersections hit Computed Inspirations. Navigation configuration retained its modal layer, the uncovered Moorhen File menu opened, and Observations was clickable above the open Lhasa dialog. |
| Native ligand-builder flyouts | NOT RUN live — the Lhasa window opened, but its inner editor controls were unavailable in this session. The detached flyout layering is covered by the theme test and checked against the installed Moorhen source. |
| Source checks | PASS — `git diff --check` and targeted ESLint on the production files and Moorhen host test. ESLint on `js/theme/index.test.js` reports FAIL with four findings in the two older tests. Linting the file from `HEAD` reproduced all four. |
| User acceptance | Pending. Expand Moorhen's menu, open an observation count on LHS or **F** on RHS, and click a control where the panel covers the menu. |

## Stage 2 — Supply detail-row controls, placement and editor actions

**Depends on** the RHS dialog slot from stage 1. The same injected controls must drive rendering and width measurement.

**Deliverable.** Extend the configuration supplied by each pose-list wrapper with its trailing controls, base control
width, tag-popover placement and spacing, tag visibility rule, and tag-editor ownership callbacks. Pass these through
the observation table to `DetailView`. Cover every tag-editor entry point, including the overflow display. Reuse the
existing wrapper handlers for setting and resetting ownership. Move F's dialog actions and selection subscriptions
with the supplied control. The table wrapper's automatic column sizing and the row's compact layout must use the same
supplied width, including the existing transfer-width contribution. Keep column names, aliases, representations,
tooltips and memoized row subscriptions intact. [Detail row](../js/components/preview/molecule/observationUnifiedView/table/views/detailView.js) · [Table sizing](../js/components/preview/molecule/observationUnifiedView/observationUnifiedViewWrapper.js) · [View configurations](../js/components/preview/molecule/observationUnifiedView/viewConfigs.js)

| Detail-row baseline | Hit navigator | Design navigator |
| --- | --- | --- |
| Trailing controls | Density (D) and vectors (V) | Computed inspirations (F), with transfer arrows under their existing eligibility rules |
| Base control width | 116 px | 100 px |
| Tag popover | `right-start`, 8 px left margin | `left-start`, 8 px right margin |
| Tag editor ownership | Opening sets `isLHSCmpTagEdit` to true | Opening sets it to false. Closing clears it on both sides |

**Automated verification.** Run `poseRowWrapper.test.js`, `poseRowSubscriptions.test.js`, `tableResizer.test.js` and
`computedInspirations.test.js`. Add assertions for both real wrapper configurations at wide and narrow widths, F's
selected and disabled states, tag visibility, and the editor actions. Retain the existing test for 930 unrelated
ligand completions. Exercise a supplied control without an LHS/RHS identifier to demonstrate that it drives the UI.

**Manual checks.** Resize both navigators through the compact layout and back. Open a tag popover and the editor from
each side and check placement and ownership. Exercise D/V on a hit with map/vector data and F on a design with
inspirations. Compare disabled controls, transfer arrows and Shift-revealed tooltip paths with the baseline.

## Stage 3 — Bind tag selection in the list and grid wrappers

**Depends on** the existing `TagDetails` row-component slots. Can be implemented independently of stages 1 and 2.

**Deliverable.** Supply a selected-tag selector and add/remove actions to both row implementations from
`TagDetailsLHS` and `TagDetailsRHS` or their existing row wrappers. Replace the wrappers' string-only `side` prop.
Bind `lhs_selectedTagList` to the LHS actions, `rhs_selectedTagList` to the RHS actions, and the default
`selectedTagList` to the existing generic tag thunks. Keep the existing action payloads and reducer
side effects, including leaving RHS active-only mode when its tag actions currently do so. Keep row subscriptions
stable and the list row's full observation-membership scan on the select-hits click. [List row](../js/components/preview/tags/details/tagDetailRow.js) · [Grid row](../js/components/preview/tags/details/tagGridRows.js) · [Parent and default rows](../js/components/preview/tags/details/tagDetails.js)

**Automated verification.** Run `tagDetailRow.test.js` and `tagDetails.test.js`. Cover list and grid against all three
bindings with a real selection reducer. Select and clear a tag, assert the intended action effects and the other
side's retained selection, and include the existing remove-by-ID case with a fresh object. Retain the deferred lookup
and stable row-props checks.

**Manual checks.** In list view, select tags independently on both sides. Switch to grid view, verify the selections
and clear one side. Search tags and use the list row's select-hits action to confirm it uses the current observations.

## Stage 4 — Supply observation-filter reads and writes through configuration

**Depends on** the existing local LHS filter and the controlled RHS result shared with Design Review. Independent of
stages 1–3. Coordinate-filter actions also update shared legacy fields used by the viewer.

**Deliverable.** Define the filter key, state selectors and bound actions in each wrapper's view configuration.
`buildObservationViewConfig` composes common defaults, the side's configuration and any caller overrides in their
existing order. `ObservationFilter` uses those supplied bindings for open, toggle and reset. Preserve raw/default
configuration callers as well as `RHS_REVIEW_VIEW_CONFIG`. Keep the existing action sequence for the active side,
coordinate results, applied flag, sphere coordinates, radius and displayed-molecule flag. [Filter widget](../js/components/preview/molecule/observationUnifiedView/table/filters/observationFilter.js) · [Configuration builder](../js/components/preview/molecule/observationUnifiedView/viewConfigs.js) · [RHS Review configuration](../js/components/preview/review/useRhsObservationResult.js)

| Filter read | LHS | RHS |
| --- | --- | --- |
| Legacy detail key | `detail` | `detailRHS` |
| Show displayed molecules | Side field, falling back to the legacy shared field | Side field, falling back to `true` |
| Coordinate filter applied | Side field, falling back to the shared applied flag | Same fallback using the RHS field |

**Automated verification.** Run `observationFilter.test.js`, `useFilters.performance.test.js`,
`RhsSharedFilters.test.js` and the snapshot suites under `js/components/snapshot/redux/`. Cover old state with
side-specific fields missing and explicit `false` values. Compare before/after action payloads for open, displayed
toggle, coordinate toggle and reset. Verify local initialization, controlled callbacks, opposite-side state, legacy
mirror updates, and agreement between RHS table and Review across pagination and external resets.

**Manual checks.** Apply different searches on each side. Toggle “Always show displayed hits”, open coordinate search,
and exercise the radius dialog on a supported target/viewer. Reset one filter and compare both navigators and Review.
Restore an older snapshot with missing side fields and check the fallbacks.

## Stage 5 — Inject the Observations dialog's pose operations

**Depends on** baseline fixtures that distinguish dialog owner, displayed row ID and persisted pose ID. Keep the
owner/anchor wiring exercised in stage 1. This stage carries the greatest risk because some controls write to Django.

**Deliverable.** Pass explicit pose lookup and edit operations from each navigator wrapper through `PoseList` into
`ObservationsDialog`. Cover compatible destinations, setting the main observation, moving to an existing pose,
creating a pose from a selection, and reading/updating pose membership and observation tags during XCA retagging.
The thunks for compatible-pose lookup, removal, creation and update already use the LHS collection.
Both wrappers can supply the same existing implementation for these built-in operations. Preserve the lookup by
observation's pose or by membership, the sequence and targets of writes, feedback and auth/selection gates.
[Dialog](../js/components/preview/molecule/observationsDialog.js) · [Pose thunks and DTOs](../js/components/preview/molecule/redux/dispatchActions.js)

The nested tag editor already gets its write operations from the wrappers. The LHS wrapper updates an LHS compound
and the RHS wrapper resolves a projected observation back to its RHS parent. Keep those bindings distinct from the built-in
dialog edits. The dialog selection list `observationsForLHSCmp` is used by both owners. Preserve its name, action
payloads, reference-equality behaviour and owner-only cleanup. Retain the row ID for dialog ownership and tracking.
Backend mutations must continue to receive the baseline pose DTO and ID. [LHS wrapper](../js/components/preview/molecule/poseListLHS.js) · [RHS parent resolution](../js/components/preview/molecule/poseListRHS.js) · [RHS row identities](../js/components/preview/molecule/utils/rhsObservations.js)

**Automated verification.** Run `observationsView.test.js`, `poseRowSubscriptions.test.js` and `rhsObservations.test.js`.
Add a dialog integration test with both owners, overlapping IDs with distinguishable records, a split RHS row, and
synthetic/orphan rows without a matching editable pose. Capture the existing outcomes first. Mock only the backend
boundary for writes and compare request IDs, DTOs, affected Redux collections, close/reset actions and failure
feedback with the baseline. Cover the nested tag editor separately. Record any existing missing-pose failure as a
separate finding. Routing the write to a different record would need a separate product decision.

**Manual checks.** Open the ordinary dialog from each navigator, change rows while open, then close it. Compare
signed-out visibility and signed-in selection gates. On a disposable fixture, set a main observation, move a subset
and change an eligible XCA tag. Verify the affected records and the untouched sibling observations after reload.
Repeat a nested tag edit from a split RHS row and verify its parent and siblings.

## Completion and verification record

After the five stages, review the touched shared components and hooks for side literals, side-indexed layout maps,
direct side-specific Redux bindings and disguised side flags. A supplied control, selector, or callback must explain
each difference. Check that the generic owner comparison, legacy state fields and third/default tag binding still
work. Run `yarn test:ci`, `yarn build`, and `yarn verify:moorhen-assets`. In Django Preview, repeat target load,
LHS/RHS toggles, rotation, layout resize, forward/back navigation with shared inspirations, and snapshot save/restore
and same-project switching. Record any unavailable target, viewer mode or browser check.

| Check | Original planning result (before stage 1) |
| --- | --- |
| Static inspection | PASS — traced all five cases from the wrappers into shared components, including filter reducer effects and the pose-writing thunks. |
| Plan validation | PASS — checked all five stages for dependencies, deliverables and automated/manual checks. All 19 local links and 14 named test files resolved. |
| Application tests, production build and asset verification | NOT RUN — documentation-only planning. Stage checks above describe future work. |
| Browser checks | NOT RUN — no live baseline or disposable edit fixture was exercised in this planning pass. |
| User acceptance | Pending for all five stages. |

Update this record after each implemented stage with actual changes, commands, results, limitations, remaining work
and manual checks for the user.
