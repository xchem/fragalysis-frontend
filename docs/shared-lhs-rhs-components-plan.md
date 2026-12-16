# Shared LHS and RHS components

**Status** — All five stages implemented on 2026-11-27. User acceptance is pending.

## Requirements and scope

- The user requested one implementation for corresponding hit and design interfaces. The LHS and RHS wrappers supply
  everything specific to their side, including how a control looks, which data it reads, and what a click does.
  Shared components may act on a supplied capability or compare a dialog owner with the current instance.
- This plan covers the five findings from the navigator and tag review. Both sides must retain their current
  behaviour, including existing defaults, permissions, Redux action effects and API payloads. The original request
  covered planning. The user subsequently authorized each of the five stages in a separate request. See the [repository architecture rule](../AGENTS.md#shared-lhs-and-rhs-components).

**Proposed implementation approach.** Extend the existing wrapper props, view configurations and component slots.
Keep static configuration and component types stable. Bind callbacks to changing state only where needed. Pass these
values through React, keeping functions and components out of serialized Redux state. Each stage should be independently
reviewable and leave both navigators runnable.

**Stage 5 question, resolved December 3, 2026.** Both wrappers originally supplied the LHS pose commands. The user
subsequently requested that only Hits expose these commands. See [Backend poses for designs](#backend-poses-for-designs).

**Deferred.** New controls, changes to pose-editing semantics, migration of snapshot fields, and cleanup of legacy
names or unused screens are outside these five stages. Those five stages preserved the existing contracts.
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

### Stage 2 implementation and verification — 2026-11-27

Each wrapper's view configuration now supplies the trailing control components and their packing widths, the base
width of the control strip, the tag lookup, the popover placement and margins, and the tag-editor ownership actions.
The toolbar and all three row editor buttons use the same ownership actions. Opening a row editor claims ownership,
sets the observation IDs, opens the editor and anchors it to the row. Closing clears the IDs and ownership.
[View configurations](../js/components/preview/molecule/observationUnifiedView/viewConfigs.js) · [Detail row](../js/components/preview/molecule/observationUnifiedView/table/views/detailView.js)

D and V own their density and vector interactions. F owns its inspiration lookup, selection and dialog subscriptions,
and its open/close actions. The RHS wrapper passes its tag-filtered inspiration lookup separately from the static
view configuration so changing the selected tags preserves user-resized columns. The row renders the supplied controls
in order and uses their widths when wrapping. The table and row use one calculation for the full strip width, including
the existing 38 px transfer allowance. [Controls](../js/components/preview/molecule/observationUnifiedView/table/views/detailRowControls.js) · [Table sizing](../js/components/preview/molecule/observationUnifiedView/observationUnifiedViewWrapper.js)

| Check | Result and evidence |
| --- | --- |
| Automated baseline | PASS — `corepack yarn test:ci --runTestsByPath` passed the four named stage 2 suites and the two-navigator inspiration dialog test (15 tests). Seven new characterization cases also passed against the original row, covering wide and compact widths, F selection and disablement, tag visibility, popover placement and editor ownership. |
| Automated regression | PASS — `corepack yarn test:ci --runTestsByPath` passed 96 tests across ten suites covering the detail row, table wrapper, row subscriptions, resizer, computed inspirations, inspiration dialog, transfer navigation, transfer configuration, transfer execution and shared RHS filters. Coverage includes a custom control with no side identifier, automatic column fitting, overflow tags, and 930 unrelated ligand completions. [Detail tests](../js/components/preview/molecule/observationUnifiedView/table/views/detailView.test.js) · [Table tests](../js/components/preview/molecule/observationUnifiedView/poseRowWrapper.test.js) |
| Agent browser check | PASS — in Django Preview on A71EV2A, the original hit and design rows measured 116 and 138 px respectively. After the change, both matched those widths, packed to 35 px in a 60 px detail column, and returned to their original strip widths when widened. On the hit x0188a, right-clicking D opened map and rendering settings, and V toggled selected and back. On design v1a, F opened a single dialog with two inspirations and revealed the transfer arrows. Clicking F again closed the dialog. |
| Tag placement in Django Preview | PASS — the x0188a upload tag opened at `right-start` with an 8 px left margin. The v1a design tag opened at `left-start` with an 8 px right margin. |
| Density, vector and compatibility regressions | PASS — a further `corepack yarn test:ci --runTestsByPath` run passed 80 tests across six suites (detail row, table wrapper, density popover, RHS observation result, RHS Review retention and React compatibility). The new action test checks the main observation and map flags on addition and the observation subsets on removal. Its initial run exposed an incorrect test expectation for the fixture's absent viewer stage, corrected to `null`. |
| Source checks | PASS — `git diff --check` and targeted `corepack yarn exec eslint` on all ten changed JavaScript files. ESLint reported two hook dependency warnings, both reproduced on the original files. |
| Signed-in row editor ownership | PASS — checked in Chrome on A71EV2A with both navigators open. The pencil on hit x0188a opened one **Assign tags** panel aligned to the row’s right edge with the upload tag. Design v1a opened one panel aligned to its left edge with the OpenBind scaffold tag. The panel’s × button and Enter on the same pencil each dismissed the editor on both sides. No tag assignments were changed. |
| Same-pencil mouse dismissal before the follow-up | FAIL on both sides — a second mouse click left the editor visible. The document’s `mousedown` handler closed the editor and the pencil’s subsequent `click` reopened it. Both handlers predated stage 2. The original row test dispatched only `click` and did not mount the editor. |
| Shift tooltip check | NOT RUN — the three tooltip paths were retained in the extracted controls. The browser input tool did not support holding Shift during the earlier hover check. |
| Full Jest suite, production build and asset verification | NOT RUN for stage 2. The live check used the development bundle. End-of-plan gates remain scheduled after stage 5. |
| User acceptance | Pending. Resize each detail column, then open a tag popover and toggle its pencil while signed in. Check a hit's D and V controls and open F on two successive designs. |

### Stage 2 follow-up — Close the tag editor from its row pencil, 2026-11-27

The user requested that clicking the same pencil a second time close the editor in both navigators. All three
detail-row pencil variants now identify themselves as row editor toggles. When the primary mouse button is pressed
on the pencil in the editor’s anchor row, the outside-click handler leaves the editor open until the pencil’s
`click` closes it and clears the observation IDs and ownership. A press elsewhere in the row still dismisses the
editor on `mousedown`. [Shared row](../js/components/preview/molecule/observationUnifiedView/table/views/detailView.js) · [Tag editor](../js/components/preview/tags/modal/tagEditor.js)

| Check | Result and evidence |
| --- | --- |
| Regression before the fix | FAIL as expected — all four pencil cases left **Assign tags** open on the second click. The updated test mounts the real editor and uses `userEvent.click` on the pencil icon to send the mouse press, release and click. |
| Focused Jest | PASS — `corepack yarn test:ci --runTestsByPath js/components/preview/molecule/observationUnifiedView/table/views/detailView.test.js --silent` passed all ten tests. The four pencil cases cover a single tag on each side, an untagged hit and overflowing design tags. They check panel removal, cleared IDs and ownership, and a single anchor request. A separate test verifies that pressing elsewhere in the same row dismisses the editor before mouse release. [Regression tests](../js/components/preview/molecule/observationUnifiedView/table/views/detailView.test.js) |
| Related Jest suites | PASS — `corepack yarn test:ci --runTestsByPath` passed all 19 tests across the detail row, pose row subscriptions, pose table wrapper, navigator inspiration dialog and Observations view suites. |
| Signed-in Chrome | PASS — on target A71EV2A, the first click on each of hits x0188a and x0229b and designs v1a and v2a opened one editor. The second click on each pencil left zero editors. Moving directly from x0188a to v1a and back showed one editor each time, with the expected tag and placement. Clicking the hit name dismissed the editor. No tags were modified. |
| Source checks | PASS — targeted ESLint on the row, editor and regression test, and `git diff --check`. |
| User acceptance | Pending. With both navigators open, click a hit’s pencil twice and repeat on a design. Open one editor, then click the other row’s pencil to check that ownership moves. |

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

### Stage 3 implementation and verification — 2026-11-27

The hit list and grid wrappers now supply the hit selection selector and add/remove actions. The design wrappers
supply the design equivalents. A shared hook reads the supplied selector, checks membership by tag ID and dispatches
the supplied action on a click. Rows rendered directly use the generic selected-tag list and its existing thunks.
The bindings are stable across renders. The separate **Select hits** button still reads observation membership on
click. [Selection bindings and hook](../js/components/preview/tags/details/tagRowSelection.js) · [List row](../js/components/preview/tags/details/tagDetailRow.js) · [Grid row](../js/components/preview/tags/details/tagGridRows.js)

| Check | Result and evidence |
| --- | --- |
| Automated baseline | PASS — before the implementation, the two existing tag-detail tests and all six new cases passed. The cases exercised the real selection reducer for hit, design and default rows in both views. |
| Related Jest suites | PASS — `corepack yarn test:ci --runTestsByPath` passed 51 tests across eight suites covering tag row selection, tag detail row startup, tag details, tag actions and utilities, molecule actions, RHS Show All and shared RHS filters. The six new cases check exact add/remove actions, retained selections in all three lists, removal after a tag object is refreshed, and exit from RHS active-only mode on either design tag action. The startup test checks zero membership reads on mount and all 930 observations on **Select hits**. [Selection tests](../js/components/preview/tags/details/tagRowSelection.test.js) · [Startup test](../js/components/preview/tags/details/tagDetailRow.test.js) |
| Signed-in Chrome | PASS — on A71EV2A, selecting the x0194 tag in the hit list took the hit navigator from 13 poses and 19 observations to 14 and 20. The design navigator stayed at 5 and 5, matching the baseline. Both panels retained their selected tags on switching to grid. Clearing and reselecting the OpenBind design tag and the x0194 hit tag affected only the respective panel’s tags. Returning to list preserved both choices. Searching for x0194 and clicking **Select hits** selected one observation. **Unselect hits** returned the count to zero. |
| Default rows in Chrome | NOT RUN — both live navigators supply their own row wrappers. The two default-row Jest cases exercised direct rendering, the generic selection field and the actions dispatched by its thunks. |
| Final checks | PASS — a focused Jest rerun passed all eight tests in the three tag-detail suites, and the six selection cases passed individually after lint edits. The served development bundle contained the shared hook and both wrapper bindings. Targeted ESLint on the ten stage 3 JavaScript files and `git diff --check` passed. The two unused-variable warnings (`truncate` and `handleEditTag`) also occur on the original files. |
| Full Jest suite, production build and asset verification | NOT RUN for stage 3. The end-of-plan gates remain scheduled after stage 5. |
| User acceptance | Pending. Select a tag in each list, switch both to grid and clear one tag. Check that the other panel retains its selection. Switch back to list and try **Select hits** on a filtered tag. |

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

### Stage 4 implementation and verification — 2026-11-27

The hit and design wrapper configurations now supply the observation filter's storage key, displayed-molecule and
coordinate-applied selectors, and actions for opening the filter, changing the displayed preference and clearing
coordinates. The widget uses those bindings for both toggles and reset. The builder installs the navigator selectors
before applying base properties and caller overrides. The design navigator and Design Review still share one built
configuration and controlled result. [Filter configuration](../js/components/preview/molecule/observationUnifiedView/observationFilterConfig.js) · [View configurations](../js/components/preview/molecule/observationUnifiedView/viewConfigs.js) · [Filter widget](../js/components/preview/molecule/observationUnifiedView/table/filters/observationFilter.js)

Tables that receive the raw configurations retain their legacy shared reads and `detail` key. In particular, the
older RHS compound table reads those values and dispatches RHS actions. Reset still sends the current displayed
preference to the filter callback before setting the Redux displayed flag to true. Clearing coordinates still updates
the results, applied flag, sphere and radius in their original order, including the viewer's legacy fields.

| Check | Result and evidence |
| --- | --- |
| Automated baseline | PASS — the five suites named in this stage passed all 39 tests before the change. Eight added characterization cases also passed against the original widget and configuration builder. |
| Automated regression | PASS — `corepack yarn test:ci --runTestsByPath` passed 89 tests across the observation filter, filter performance, shared RHS filters, RHS observation result, RHS Review retention and both snapshot Redux suites. The focused filter suite passed all ten tests on its final rerun. Coverage includes action order and payloads, raw and default callers, explicit false values, missing snapshot fields, controlled callbacks, external resets, pagination and custom bindings without a side identifier. [Filter tests](../js/components/preview/molecule/observationUnifiedView/table/filters/observationFilter.test.js) · [Navigator and Review tests](../js/components/preview/review/RhsSharedFilters.test.js) |
| Signed-in Chrome | PASS — on A71EV2A, searching for x0229 returned x0229b and the displayed hit x0188a. Turning off **Always show displayed hits** left x0229b. Simultaneously searching designs for v3a produced one design row and its matching Review card. Resetting RHS restored all five designs and cards while LHS kept x0229 and its coordinate checkbox. Resetting LHS restored all 13 hit rows. |
| Older snapshots in Chrome | PASS — the October **Step 12 legacy fixture** restored in place and after a full reload. Both filters reopened with empty searches and displayed hits enabled. The saved fixture already had the four side-specific flags. A temporary read-only copy omitted all four flags and the saved hit detail entry, and set the legacy displayed flag to false and applied flag to true. Fresh Preview hydration retained its initialized side values (displayed enabled and no active dot on both sides). The focused Jest cases separately verify the selector fallbacks when the live state itself lacks the side fields. |
| NGL radius routing in Chrome | PASS — in an isolated preview using NGL, picking a hit atom and applying 4 Å marked only the hit filter active and reduced the hit observations from 19 to 14. With both coordinate checkboxes enabled and the design filter opened last, applying 5 Å marked only the design filter active. Both radius requests returned HTTP 200. The temporary preview selected NGL in its served bundle. |
| NGL picking with only the design checkbox enabled | FAIL — clicking the ligand atom did not open the radius dialog. NGL's existing pick handler reads `unifiedFilter.detail` and `detailRHS`, while the controlled design widget writes its checkbox to `unifiedFilter.rhs.filters.detail`. The pre-change characterization test confirms that a controlled toggle leaves the legacy detail entry alone. This existing limitation is outside stage 4's behaviour-preserving refactor. [NGL pick permission](../js/components/nglView/nglView.js) · [Controlled RHS settings](../js/components/preview/review/rhsObservationResult.js) |
| Source checks | PASS — targeted `corepack yarn exec eslint` on all four stage 4 JavaScript files and `git diff --check`. |
| Full Jest suite, production build and asset verification | NOT RUN for stage 4. The end-of-plan gates remain scheduled after stage 5. |
| User acceptance | Pending. With both navigators and Review open, search for different observations on each side. Reset RHS and check that its cards return while the hit search remains. Restore an older snapshot and reopen each filter. |

### Follow-up — Design name wrapping and navigator toolbar search, 2026-11-27

At first open on A71EV2A, the 172 px Observation column allocated only 10 px to the text of `v1a` after
reserving space for controls and the properties icon. The shared row now accounts for the icon and a short name
before packing the controls. Long names can still wrap, and manual column sizing uses the same calculation.
[Detail row](../js/components/preview/molecule/observationUnifiedView/table/views/detailView.js)

The design toolbar matched `v2a` inside the upload name shared by all five designs. For split design poses, a
matching design name now takes precedence over that inherited label. Searches for the upload name still work, and
the navigator and Review use the same results. The shared search field now keeps the input mounted when a debounced
query takes effect, so typing can continue after a pause. External resets still clear the draft and cancel pending input.
[Design search](../js/components/preview/molecule/utils/rhsObservations.js) · [Search field](../js/components/common/Components/SearchField/index.js)

| Check | Result and evidence |
| --- | --- |
| Regression baseline | FAIL as expected — three focused Jest cases reproduced insufficient space for the name, a shared upload-name collision, and replacement of the focused input after the search took effect. |
| Automated regression | PASS — `corepack yarn test:ci --runTestsByPath` passed 63 tests across the detail row, pose table, table resizer, RHS observations, RHS result, shared RHS filters and tag details. A second run passed 24 tests across RHS observations, RHS Show All and the observation filter. Targeted ESLint passed on all six changed JavaScript files, and `git diff --check` passed. |
| Signed-in Chrome | PASS — all five names occupied one line on first open. The first row gave its 21 px label 29 px of text space. Typing `v2` and then `a` after the debounce retained focus, and only v2a appeared in the navigator and Review. Uppercase `V2A` also found it. A non-match kept the field editable, `scaffolds` found all five, and clearing restored the list. A simultaneous hit search retained the matching x0229b and the displayed x0188a. |
| User acceptance | Pending. Open Designs, type `v2`, pause for the results, then finish typing `a`. Check the name in the row and clear the search. |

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

### Stage 5 implementation and verification — 2026-11-27

Both navigator wrappers pass the same stable set of pose operations through `PoseList` to the ordinary Observations
dialog. The dialog retains its selection gates and feedback. The navigator retains ownership and reanchoring.
The supplied operations own the collection selector, record lookups and writes. The nested tag editor continues to
receive its own update handlers. [Pose operations](../js/components/preview/molecule/observationDialogPoseOperations.js) · [Dialog](../js/components/preview/molecule/observationsDialog.js) · [LHS wrapper](../js/components/preview/molecule/poseListLHS.js) · [RHS wrapper](../js/components/preview/molecule/poseListRHS.js)

| Action | Record and write order preserved for both dialog owners |
| --- | --- |
| List destinations or set main | Resolve the observation's persisted pose ID in the LHS collection. Compatible destinations share the compound and canonical site and exclude the source. Set main sends the existing pose DTO to that ID. |
| Move or create | Remove the selection from the source locally. An existing destination receives the only pose PATCH. Creating sends the original POST payload, then uses the returned pose ID. Moving the last observation to an existing destination closes the dialog and clears its selection list and tracked row ID. |
| Change XCA group | Use the first dialog observation's persisted pose to read the main tag. Update each selected observation's containing pose by membership, the molecule list and the shared dialog list. Send the old tag PUT before the new tag PUT. |
| Edit a tag with the nested pencil | The hit editor updates the LHS compound. The design editor updates the matching observation on its RHS parent and retains the parent's other observations. |

| Check | Result and evidence |
| --- | --- |
| Automated baseline | PASS — 24 tests across four suites before the production edit, including 15 new integration cases with the real wrappers, dialog, nested editor, thunks and reducers. For writes, only the HTTP boundary was mocked. |
| Automated regression | PASS — `corepack yarn test:ci --runTestsByPath` passed 26 tests across the dialog pose operations, observations view, pose row subscriptions, RHS observations and navigator inspiration dialog suites. Cases distinguish overlapping pose IDs, split row IDs and synthetic parents, verify pose DTOs and tag request order, and cover rejected moves, last-member cleanup and a stale pose link during XCA retagging. [Dialog integration tests](../js/components/preview/molecule/observationsDialogPoseOperations.test.js) |
| Chrome on A71EV2A | PASS — the open dialog followed v1a to v2a and x0229b to x0188a, displayed the new owner's observation and closed. Selecting a design enabled Set main observation and Manage poses. With the signed-out fixture, both dialogs omitted all three editing controls. |
| Chrome writes and reload | PASS — on a disposable, in-memory copy of the Django API data, the LHS dialog set observation 10 as main on pose 1, moved observation 3 to pose 3, and retagged only observation 10. The split RHS row's nested editor assigned a tag to observation 3, and its ordinary dialog created a pose for observation 3. After reload the source contained only 10, the destination only its original observation 14, and the new pose only 3. The two split rows showed their distinct tag memberships. The fixture handled every mutation locally. |
| Baseline findings | A synthetic/orphan observation can open the dialog without an editable persisted pose. Set main then raises a TypeError before any HTTP request. A rejected move leaves the local source removal in place. With separate RHS projection objects, an XCA retag can leave both tag IDs on the projected dialog row until refresh, while the persisted pose and tag requests carry the new membership. The regression cases capture these existing outcomes. |
| User acceptance | Pending. On a disposable target, set a main observation, move a different observation, then edit a tag from a split design row. Reopen the source and destination after reload and compare the siblings. |

### Stage 5 follow-up — Set main observation and Django pose writes (2026-11-27)

The user requested one change to the original selection rule. **Set main observation** requires exactly one selected
observation in this dialog and a persisted pose resolved by the wrapper. The button and its click handler use the
same resolved record. A missing link or a link to an absent pose leaves the button disabled, including on a split
design row. Valid selections use the existing PATCH payload, pose ID and success feedback.
[Dialog](../js/components/preview/molecule/observationsDialog.js) · [Pose operations](../js/components/preview/molecule/observationDialogPoseOperations.js)

| Check | Result and evidence |
| --- | --- |
| Regression | PASS — four cases failed on the original enabled button and passed after the fix. Each wrapper is exercised with a null pose link and an unknown pose ID. The hit fixture also has a valid first observation so the test detects checking the wrong row. Clicking the disabled button produces zero writes. Valid selections still PATCH pose 10 with the same DTO on both sides. [Integration tests](../js/components/preview/molecule/observationsDialogPoseOperations.test.js) |
| Focused Jest and source checks | PASS — `corepack yarn test:ci --runTestsByPath` passed all 29 tests across the five stage 5 suites. Targeted ESLint on the three edited JavaScript files reported zero errors and the dialog's three existing warnings. |
| Production build and assets | PASS — `corepack yarn build` validated the backend stats contract with two bundle-size warnings. `corepack yarn verify:moorhen-assets` verified all 262 files. |
| Signed-in Chrome | PASS — on a disposable API copy of A71EV2A, selecting x0229b with a missing link disabled Set main in both navigators. On Hits, zero and multiple selections also disabled it. Selecting x0278b alone on Hits and x0188a alone on Designs enabled it. The two successful fixture requests targeted pose 1 with main IDs 14 and 3, respectively. |

**Real Django API investigation.** The user authorized edits on A71EV2A and asked whether the backend was responsible
for failed pose writes. The running backend's `PoseView.filter_permissions` is `compound__project`.
`Compound.project` is a foreign key to one `Project`. In `viewer/serializers.py`, `ValidateProjectMixin.validate`
calls `project_obj.values_list('title', flat=True)` on that single instance. It raises
`AttributeError: 'Project' object has no attribute 'values_list'` before the serializer can save the pose.

| Real write | Result and evidence |
| --- | --- |
| Set main | FAIL — signed-in Chrome submitted observation 120 as the new main for pose 12. Django returned HTTP 500 to `PATCH /api/poses/12/`. A fresh API read returned the original main, 119. |
| Create from selection | FAIL — signed-in Chrome submitted the non-main observation 120 from pose 12. Django returned HTTP 500 to `POST /api/poses/`. The navigator briefly showed one member. Reloading restored both x2448a and x2448b from Django. |
| Move between poses | FAIL — none of the target's 736 poses had another destination with the same compound and canonical site. In a rolled-back database transaction, a compatible destination was created for observation 195 from pose 148. The running Django view raised the same exception on its destination PATCH. After rollback, pose 148 retained all four original members. |
| Backend correction check | PASS in an isolated serializer process — supplied `[project_obj.title]` for a single Project and kept the existing queryset branch and proposal-membership check. Using the same serializer and database, pose 12 changed its main to 120, observation 119 became a new pose, and moving 119 back removed the emptied pose. Rollback restored main 119 and members 119 and 120. The running backend and its source were left as found. |

**Remaining work.** The backend needs the single-project handling in its shared permission validator. A failed write
can leave an optimistic change visible locally until reload. User acceptance is pending. On the corrected backend,
select x2448b as main, split x2448a into a new pose, move it back, then reload and compare both members.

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

### Final verification — 2026-11-27

| Check | Result and evidence |
| --- | --- |
| Five shared component paths | PASS — the inspiration slot, detail controls and editor actions, tag selection, filter bindings and dialog pose operations come from their wrappers. The shared list compares the supplied navigator identity with the dialog owner and retains its legacy default owner. The default tag rows and raw filter configurations retain their existing bindings. |
| Full Jest suite | PASS — `corepack yarn test:ci --silent` passed 973 tests in 135 suites, including the default tag rows, owner and anchor handling, snapshot state, and transfers. |
| Build and assets | PASS — `corepack yarn build` validated the backend stats contract. Webpack reported its asset and entrypoint size warnings. `corepack yarn verify:moorhen-assets` verified all 262 files (76,158,196 bytes). The active development server's tracker was restored after the build. |
| Source checks | PASS — targeted ESLint on the six stage 5 JavaScript files reported zero errors. Existing warnings concern an unused import and two uses of eval in the dialog, and the list's `useMemo` dependencies. `git diff --check` passed. |
| Chrome viewer and navigation | PASS — A71EV2A loaded with Moorhen. Both navigators opened, the protein rotated, and the splitter moved 37 px with both lists and the viewer still visible. Forward and backward transfers between v1a and v2a retained their shared x0229b inspiration. One v2a-to-v3a transfer with the design ligand enabled timed out waiting for removal and reopened the source dialog. A fresh target load followed by a completed ligand render passed the forward and reverse transfers with the ligand enabled. |
| Chrome snapshots | PASS on a disposable API fixture — switched from the legacy project snapshot to another snapshot and back. Save and Share captured snapshot state and both screenshot types locally. The shared snapshot restored 13 hit poses, five designs and a ready Moorhen viewer in a fresh tab. The first restore exposed a fixture returning an integer target in the project detail response. Repeating with the nested target returned by Django succeeded. |
| User acceptance | Pending. On a disposable target, compare the source, destination and sibling memberships after reloading a pose move and a nested RHS tag edit. |

## Backend poses for designs

On December 3, 2026, the user requested that the frontend stop creating stand-in poses for virtual observations
and hide **Set main observation**, **Manage poses** and **Change XCA tags** in the RHS Observations dialog.
This supersedes the tag-based fallback in the repository guide and the RHS editing behavior recorded in stage 5.
The backend supplies each design's pose through `/api/poses/`. A design missing that record has no pose row in
Designs or card in Design Review.

### Implementation

1. **Load design poses from the backend.** Target preparation assigns a returned pose to the RHS when its first
   associated observation has a null experiment. Removed pose creation from RHS-visible tags, from observations
   discovered by the shared navigator/Review selector and from the navigator effect that assigned UUIDs while the
   pose list was empty. Tags and datasets still supply filtering and membership. A returned pose can resolve a
   member from downloaded target observations or a dataset record. An existing grouped pose keeps its individual
   observation rows and Review cards. A single-design pose keeps its backend ID. [Target loading](../js/components/preview/tags/redux/dispatchActions.js) · [RHS observations](../js/components/preview/molecule/utils/rhsObservations.js)
2. **Limit the editing footer to the hit navigator.** The LHS wrapper supplies pose operations. The RHS wrapper
   omits them. The shared dialog renders the footer and looks up compatible destinations only when it receives
   the operations. The signed-in check still controls access on the LHS. RHS rows retain their selection, display
   controls and nested tag editor. [RHS wrapper](../js/components/preview/molecule/poseListRHS.js) · [Shared dialog](../js/components/preview/molecule/observationsDialog.js)

### Verification

| Check | Result |
| --- | --- |
| Local backend | PASS. Read `/api/poses/?target=1` and `/api/site_observations/?target=1` on port 8080. A71EV2A returned 741 poses and 930 observations. Each design v1a–v5a had one matching pose (737–741), with the corresponding observation (926–930) as its main and sole member. |
| Focused Jest | PASS. Ran `corepack yarn test:ci --runTestsByPath` for the ten affected suites. All 109 tests passed. Coverage includes delayed pose arrival, an unposed tagged or dataset member, backend IDs, grouped and orphan poses, RHS cards and inspirations, hidden signed-in RHS controls, LHS mutations and the nested tag editor. [Target preparation](../js/components/preview/tags/redux/dispatchActions.test.js) · [Navigator loading and transfer](../js/components/preview/molecule/poseListInspirationDialog.test.js) · [Dialog tests](../js/components/preview/molecule/observationsDialogPoseOperations.test.js) |
| Full Jest suite, final tree | PASS. `corepack yarn test --maxWorkers=4 --silent` passed all 989 tests in 138 suites. |
| Production build and assets | PASS. `corepack yarn build` validated the Django stats contract for one main chunk. Webpack reported its asset and entrypoint size warnings. `corepack yarn verify:moorhen-assets` verified 262 files (76,158,196 bytes). Restored the running development server's bundle reference after validation. |
| Source checks | PASS. Targeted `corepack yarn exec eslint` on the changed JavaScript reported zero errors and seven existing warnings about unused variables/imports and eval. The whitespace check passed with `git -c core.whitespace=cr-at-eol diff --check` to account for the tracked CRLF source. |
| Django Preview in Chrome | PASS, signed out. Opened Designs on A71EV2A. The navigator showed five poses and five observations. Opened v5a, selected its observation and checked that the three footer controls were absent while selection and display buttons were present. The LHS x2448 dialog showed both observations. Review displayed cards v1a through v5a. |
| Live pose navigation | PASS. Opened Computed Inspirations on v1a, transferred forward to v2a and then back. The destination list started with x0278b and x0305a. The return restored x0188a and x0229b. |
| Signed-in browser and user acceptance | NOT RUN. The live browser session was signed out. User acceptance is pending. |

The first focused run exposed two obsolete fixture expectations. A selected singleton shows **Unselect all**,
and the dataset-only Review case needs a pose from the backend. Both passed on the focused rerun. The first
full run passed 987 of 989 tests. The two failures came from the "Show all" fixture, which supplied observations
without any poses. After supplying the five design poses, all nine tests in that suite passed with
`corepack yarn test:ci --runTestsByPath js/components/preview/review/rhsShowAll.test.js`.

### Manual acceptance

1. While signed in, open A71EV2A, expand Designs and compare its five rows with the five cards in Review.
2. Open the v5a observation count, select and deselect the design, and check that all three editing controls stay
   hidden while the ligand toggle and observation selector remain usable.
3. Open a hit with two observations. Select one and check that the three editing controls are available on the LHS.

### RHS pose editing follow-up, 2026-12-16

The user requested **Set main observation** and **Manage poses** in the RHS Observations dialog and explicitly kept **Change XCA tags** hidden. This revises the December 3 footer restriction. The signed-in requirement, backend pose IDs, and individual navigator rows for grouped designs still apply.

The Designs wrapper supplies pose operations to the shared Observations dialog. The selected design resolves to its persisted parent in `rhs_compounds_list`. Destination choices come from that same collection and must share the source compound and canonical site. A split row's display ID is only used to track its dialog. Moves use the existing destination PATCH and splits use the existing POST. A design with a null observation code supplies its virtual name when creating a pose. After Django accepts the write, the frontend updates design membership and the moved observations' pose links. A failed write keeps the source available for retry. The nested tag editor retains its existing bindings. [Design wrapper](../js/components/preview/molecule/poseListRHS.js) · [Pose operations](../js/components/preview/molecule/observationDialogPoseOperations.js) · [Dialog tests](../js/components/preview/molecule/observationsDialogPoseOperations.test.js)

| Check | Result |
| --- | --- |
| Navigator integration and regression | **PASS.** `corepack yarn test --maxWorkers=4 --silent` passed 1,075 tests in 144 suites. A final `corepack yarn test:ci --runTestsByPath js/components/preview/molecule/observationsDialogPoseOperations.test.js --silent` passed all 21 cases after tightening the feedback assertions. The dialog tests mount each navigator with real reducers and mock HTTP. They cover grouped and singleton writes, overlapping hit/design IDs, the virtual name, selection and sign-in gates, XCA visibility, and rejected writes. The initial focused run exposed one fixture assertion that assumed the edited parent sorted first. It now resolves the parent by ID. |
| Local Django API on Flavi_NS5_RdRp | **PASS.** Exercised the running Django version and local database with an authenticated REST framework test client inside a rolled-back transaction. Moved v1a (403) into v1b's pose (325) with PATCH 200, changed the group's main to 403 with PATCH 200, and split v1b (404) into its own pose with POST 201. Fresh GETs confirmed source deletion, destination membership, the changed main, and both singleton memberships. Verified the original links to poses 324 and 325 after rollback. |
| Production bundle and assets | **PASS.** `corepack yarn build` validated the single main chunk with the two usual Webpack size warnings. `corepack yarn verify:moorhen-assets` verified 262 files. Restored the running development server's bundle reference. |
| Static checks | **PASS.** Targeted ESLint on all five touched JavaScript files reported zero errors and four existing warnings. `git diff --check` passed. |
| Signed-in Chrome and user acceptance | **NOT RUN** through the signed-in browser. Chrome opened the local landing page. Desktop control stopped on a physical Escape during sign-in. User acceptance is pending. |

For manual acceptance on the disposable Flavi target, open **Designs → Observations** for v1a, select it, and use **Manage poses** to move it to v1b. Open v1a again in the grouped design, set it as main, and split v1b with **new pose from selection**. Reload and verify each design has its own pose and that Change XCA tags stays hidden.

#### Signed-in Chrome persistence check, 2026-12-16

**PASS.** Used the RHS Observations dialog in the signed-in Chrome Preview of `Flavi_NS5_RdRp` on `127.0.0.1:8080`. Initially v1a (403) and v1b (404) belonged to separate poses, 324 and 325. Selected v1a and clicked **Manage poses → move selection to v1b**. Chrome confirmed the move, and a fresh Django GET returned pose 325 with members 404 and 403. Reopened v1a and clicked **Set main observation**. Chrome named v1a in the success message and the API returned main 403 on pose 325. Selected v1b in its own dialog and clicked **Manage poses → new pose from selection**.

Reloaded the Chrome page, waited for the target to download, reopened Designs and opened both observation counts. Each dialog showed its corresponding design. Fresh reads of both observations and their linked poses confirmed the persisted result.

| Design | Observation | Pose after reload | Main | Members |
| --- | ---: | ---: | ---: | --- |
| v1a | 403 | 325 | 403 | 403 |
| v1b | 404 | 1461 | 404 | 404 |

The original destination retained its display name `v1b` when its main changed. The new pose also has display name `v1b`. The navigator showed separate v1a and v1b rows after reload. The local database retains the tested result.

### Grouped Designs navigator, 2026-12-16

The user authorized replacing individual RHS navigator rows with one row per backend pose. The observation count must open all members of that pose, as it does on Hits. Design Review must continue to show one card per observation. This supersedes the navigator-row requirement in the December 3 implementation. The scope is the frontend and includes testing v1a and v1b on localhost.

Implement grouping before navigator pagination and transfer navigation. Keep existing observation-level filter matches for both views. When any member matches, show its complete parent in the navigator and sort the grouped rows using the current settings. Review continues to order and filter individual members. Verify grouped membership, sibling edits, filters and card identities in Jest. On Flavi_NS5_RdRp, group v1a with v1b, open the count, compare the two Review cards and repeat after reload.

`buildRhsObservationData` now indexes grouped backend poses and fills missing members from the loaded observations. `projectRhsObservationResult` maps matching members back to those poses before the navigator paginates or navigates. Design Review, search and tag editing continue to use individual observations. The shared Observations dialog receives the complete pose with its backend ID. This is a frontend change.

| Verification | Result |
| --- | --- |
| Focused Jest | **PASS.** 69 tests across the RHS result, observation data, dialog operations and Review retention suites. Group tests cover a partially populated pose, row sorting, a non-main search match, active-only filtering, distinct Review entries and grouped dialog edits. |
| Full Jest and timeout retries | The four-worker full run alongside the build passed 1,071 of 1,076 tests across 144 suites. Five UI tests exceeded Jest's default five-second deadline. The serial full run passed 1,073 and timed out on three of those same tests. **PASS** for all five on targeted reruns with `--testTimeout=30000`, covering the grouped dialog, hit tagging, Review ligand display, inspiration navigation and a late structure-filter response. Across these runs all 1,076 tests passed. |
| Build and static checks | **PASS.** The production build validated the Django stats contract with the two existing size warnings. The asset verifier checked 262 Moorhen files. ESLint reported no findings in the five JavaScript files touched by this grouping change. |
| Signed-in Chrome on Flavi_NS5_RdRp | **PASS.** Pose 1461 initially contained v1a (403) and v1b (404), with v1b main. Designs showed one v1b row with count 2. Its dialog listed both observations and Review had separate cards and details buttons for each. Splitting v1a produced two rows of 1 and increased the pose total from 1135 to 1136. Moving v1a back into v1b restored the single row and 1135 poses for 1136 observations. Reloading preserved the grouped dialog and both Review cards. |
| Search and main selection in Chrome | **PASS.** Searching for the non-main v1a showed one v1b row with count 2 and a single matching v1a Review card. Cleared the search and set v1a as main in the grouped dialog. Chrome confirmed observation 403. A second page reload showed one v1a row with count 2. |
| Live navigation | **PASS** for two forward/back trips between the grouped pose and v2a using the toolbar, first with ligand display, then with the protein control enabled too. The active row changed to the destination on each transfer. **NOT RUN** for explicit shared-inspiration or density-map selection, native resource inspection or tab-memory profiling. The tested designs' density controls were disabled. |

User acceptance is pending. On the local Flavi target, open **Designs** and click **2** on the v1a row to see v1a and v1b. Open **Review** to see a card for each. The local pair was left grouped in pose 1461 with v1a as main.

**Follow-up split and reload — PASS.** On the same target, selected only v1b and used **Manage poses → new pose from selection**. Chrome confirmed the move. After a full reload, Designs showed separate v1a and v1b rows, each with a count of 1. Opening each count showed only its named observation. Design Review showed a v1a card and a v1b card, each with its own Details button. The local pair was left in separate poses with Review open.
