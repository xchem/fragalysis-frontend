# Grouped Tag Details

Implementation plan, 2026-12-14. This changes the Hits and Designs panels that launch the [editable tag grid](editable-tag-grid-plan.md). The [shared row selection bindings](shared-lhs-rhs-components-plan.md#stage-3--bind-tag-selection-in-the-list-and-grid-wrappers) remain in use.

## Requirements

The supplied mockup groups tags under coloured, collapsible category headings. Start collapsed on both sides. Remove the Category, Creator and Date columns, retain name sorting and keep the selection action beside each list tag.

## First-pass choices

- Use the loaded category IDs and names, with presentation labels and heading colours inspired by the mockup. Show only groups with eligible tags. Keep the existing side, hidden, download and structural category rules.
- Use the same groups in List and Grid. Keep Union/Intersection, search, bulk controls and Edit tags. Expand matching groups during a search and restore normal expansion when cleared.
- Keep expansion local to the panel and target, independent of tag selection and saved snapshots. Show counts so that selections remain visible while collapsed.

## Decisions and dependencies

The user requested both sides and expects to refine the presentation after this pass. Exact category wording, colours and counts remain open for review. The examples on the slide do not create new categories. No API, snapshot or editor changes are planned. No deferred features are required.

## Stage 1 — Group both panels

Deliver the shared category controls and compact rows using existing side wrappers. Run the tag suites and related filter tests. Check expansion, search, sorting, List/Grid and selection in the signed-in Django Preview. Manually compare both panels, collapse a selected category and verify the tag filter is unchanged.

### Implemented on 2026-12-14

- `tags/details/tagDetails.js` groups eligible tags by category ID in the existing category order. Each heading is a keyboard-operable button. Closed groups skip rendering their tag rows. Changing target starts with all groups closed. Sorting uses the existing name and numeric prefix comparison within each group.
- Headings show each group's size and, when nonzero, its selected count. The Hits and Designs wrappers supply their own selection selectors. Select all uses the full eligible list for that side even during a search. Closing a group leaves selected tags active.
- Search shows matching tags and counts, temporarily opens their groups and shows “No matching tags” for an empty result. Clearing the search restores the previous expansion choices. Designs also respects the existing filter reset.
- `tagDetailRow.js`, `tagGridRows.js` and the Tag Details chips in `tagView.js` use the available width and wrap long labels. List keeps the Select/Unselect action. Grid keeps its compact multi-column layout. The panel header fits the longer Intersection label at the default 400 px Designs width.
- Display labels map `CanonSites` to Site, `Crystalforms` to Crystal form, `Quatassemblies` to Quaternary assembly and `DataTypes` to Data type. Site and Crystal form share a backend colour on the local target, so the headings use pink and gold. Data type uses green and Other uses a light blue-grey. Other headings use their category colour. Tag colours, the editor, API and snapshot payloads are unchanged.

### Verification

- **PASS** — `corepack yarn test:ci js/components/preview/tags/ js/components/preview/review/rhsShowAll.test.js js/components/preview/review/RhsSharedFilters.test.js js/components/preview/ResizableLayout.test.js --testTimeout=30000 --silent` passed 65 tests across 12 suites. The initial run at the default five-second limit passed 64 of 65 and timed out in the RHS structure filter reset test. That run also logged GridLegacy deprecation and React act warnings. The longer timeout applied only to the rerun.
- **PASS** — After the final header spacing change, `corepack yarn test:ci js/components/preview/tags/details/ --silent` passed 11 tests across four suites at the normal timeout. Added coverage in `groupedTagDetails.test.js` for both wrappers, exclusion rules, selection, name order, target changes, view switching, search and reset. The existing initialization test checks that collapsed rows have not mounted.
- **PASS** — Targeted ESLint and Prettier checks on the eight changed JavaScript files. ESLint reported only the two pre-existing hook dependency warnings in `tagView.js`.
- **PASS** — Signed-in Chrome on the local Django target `Flavi_NS5_RdRp`, `lb18145-1`. Saw four closed Hits groups (60 Site, one Quaternary assembly, five Crystal form, six Other) and one closed Designs group (two Other). Selected F3, collapsed Crystal form, saw 1 / 5, reopened it and reversed the order. F3 remained selected. Restored the original selection. Checked List/Grid on Designs, search and clear on both sides, and full header text in Union and Intersection at 400 px. An initial clipped title led to the header spacing adjustment.
- **NOT RUN** — The local target had no Data type group. The full repository suite, production build and viewer/snapshot workflows were outside this panel-only check. User acceptance remains pending.

### Suggested manual checks

1. Compare the collapsed colours, labels and counts on Hits and Designs using a target with several categories.
2. Select a tag, close its group and check the navigator still reflects the selection. Reopen the group and switch List/Grid.
3. Search for a tag in a closed group and clear the search. Check that the previous groups return and the other panel stays unchanged.

## Follow-up — Navigator rows after selecting a second tag, 2026-12-14

The user reported that adding a tag to the initial selection broke the Hit navigator layout. On the local Django target above, adding Crystal form **F1 - I222** in Union mode reproduced the screenshot with 113 poses and 516 observations. The first 60 loaded poses had observation heights from 54 to approximately 81 px. The shared navigator used the maximum for every molecule image, leaving gaps below the shorter cells.

### Implementation

- In `observationUnifiedViewWrapper.js`, keep the responsive column width shared. Use only the current pose's cached observation height for its image tooltip. Preserve the existing resize observer, equality checks and cleanup.
- In `observationUnifiedView.js`, let the observation size each row naturally with its existing 54 px minimum. Other cells fill that row so names can wrap and shrink independently. In `table/views/imageView.js`, fit the SVG to its cell using CSS. This avoids the subpixel gaps left by using rounded measurements for the image box.
- The change applies to the shared Hits and Designs table. Tag filtering, the initial selection, image generation, data loading, viewer behaviour and snapshot state are unchanged.

### Verification

- **PASS** — `corepack yarn test:ci js/components/preview/molecule/observationUnifiedView/ js/components/preview/tags/details/ js/components/preview/molecule/poseListPerformance.test.js --silent` passed 64 tests across 13 suites. New regression tests cover independent row measurements, repeated resize notifications, shrinking, and CSS sizing of the rendered observation, molecule and controls.
- **PASS** — In signed-in Chrome, a fresh Preview load showed three 54 px rows. With Site and F1 selected, all six cells agreed in all 60 loaded rows, including rows measuring 54, 62.30 and 80.84 px. All 60 SVGs fit inside their image cells. Switching to Intersection produced one aligned row and Union restored 60 aligned rows. Also checked 90 Hits after loading 30 more poses and 30 Designs in the shared table.
- **PASS** — Targeted ESLint found no errors. The existing `ref` hook warning also appeared on the original source. `git diff --check` passed.
- **FAIL** — Prettier flagged the same pre-existing lines in `observationUnifiedView.js` and `observationUnifiedViewWrapper.js` as on HEAD. The edited lines and remaining three files matched the configured style.
- **NOT RUN** — The full suite, production build and viewer and snapshot workflows were outside this navigator cell sizing fix. User acceptance remains pending.

### Suggested manual checks

1. Leave the initial Site selected and add Crystal form **F1 - I222**. Compare the borders of short and wrapped observations with their molecule drawings and coloured cells.
2. Switch between Union and Intersection, then deselect F1. Confirm the shorter rows stay compact throughout.

## Stage 2 — Expanded tag table

The new mockup adds an Expand tags / Collapse tags control and shows tags in coloured category columns, with All data and category-specific New tag actions. The user requested an attached dialog on the right of Hits and the left of Designs, following Observations and Inspirations.

### First-pass choices and dependencies

- Keep the existing panel interactive. Share its eligible tags, search, ordering and side-specific selection with the dialog. Preserve the compact view's own expansion choices. Use the existing Show all action for All.
- Use the loaded categories. For signed-in users, open the existing editor with the chosen editable category and side. Preserve Save, validation, membership and permission rules. No backend or snapshot changes.
- Keep category headings visible while scrolling long columns. Close from the launcher, the dialog or the owning panel. The exact column widths and palette remain open for refinement. No new category definitions or migrations are planned.

### Verification plan

Exercise both wrappers, search, tag selection, All, close and the editor shortcut in Jest. Check the dialog's position and scrolling in the local Django Preview. Compare both sides and confirm selections remain active after closing.

### Implemented on 2026-12-14

- `tagDetailsLHS.js` supplies right-start placement and `tagDetailsRHS.js` supplies left-start. The shared `tagDetails.js` anchors `expandedTagsDialog.js` to the owning panel using the same MUI Popper and Panel pattern as Observations and Inspirations. The compact panel remains interactive. On narrow panels, Show all and Show untagged omit the side from their visible text and retain their full accessible names.
- Expand tags opens a separate column for each visible category plus All data. Each column scrolls independently below its heading. The table scrolls horizontally when the available width runs out. The supplied category examples only appear if the target has matching data. Selections use the same actions as the compact rows through `tagRowSelection.js`. All toggles the panel's Show all setting. Search and sorting also follow the panel.
- Collapse tags, the close button, Escape inside the dialog and collapsing the owning panel all close the expansion. Neither side clears the other side's selections. The two dialogs can be open at once and may overlap on narrow windows.
- For signed-in users, + New tag is available in editable columns. `editTagsModal.js` and `tagGridDraft.js` initialise the blank row with the chosen category, colour and side and focus its display name. The shortcut leaves the editor clean until the user edits a value. Direct Edit tags retains its existing defaults. No API or saved-state changes.

### Verification

- **PASS** — `corepack yarn test:ci js/components/preview/tags/ js/components/preview/review/rhsShowAll.test.js js/components/preview/ResizableLayout.test.js` passed 52 tests across 11 suites. Tests cover both placements, eligible tags, selection, All, sorting, search, independent closing, target changes, creation permissions, correct editor defaults and cancellation without writes.
- **PASS** — `corepack yarn test:ci --runTestsByPath js/reactCompatibility.test.js js/ui/uiCompatibility.test.js --silent` passed 34 tests across two suites. Targeted ESLint, Prettier and whitespace checks passed.
- **PASS** — Signed-in Chrome on the same local Django target. At 2560 px the Hits panel ended and its dialog began at x=548. The Designs panel began and its dialog ended at x=2152. Selecting Site tags 2 and 60 updated the compact count to 3 / 60 while Site stayed collapsed. Only the Site column scrolled. Designs search narrowed two tags to one and clearing it restored both. New tag in Other opened the Designs editor with the name focused and Save disabled. Cancel returned to the dialog without a discard prompt. Escape closed only Designs and returned focus. Collapse tags and collapsing the parent also closed the relevant dialog.
- **PASS** — At 1280 × 840 the Hits dialog remained to the right and fit 744 px of columns in a 708 px horizontal scroll area. Restored the original viewport. A local service-status notification briefly covered part of the Hits header during inspection. Measurements and interaction checks used the live browser DOM when screenshots timed out.
- **NOT RUN** — The local target only offered Other for creation. Automated fixtures covered a non-default Series category. The live check cancelled before Save. The full suite, production build and unrelated viewer workflows were outside this change. User acceptance remains pending.

### Suggested manual checks

1. Open Expand tags on each side and compare the category labels and placement. Scroll a long column, select a tag and check the compact count and navigator.
2. Try a search and clear it. Open + New tag in an editable column, check the side and category, then cancel and collapse the dialog.

## Follow-up — Backend category colours, 2026-12-14

The user requested backend colours for all category headers in both views. This supersedes the first-pass heading palette. In `tagDetails.js` each group now takes its colour directly from the category via the existing `categoryColour` helper. The compact panel and expanded dialog share that value, including when two categories have the same colour. The existing default applies if a category has no colour. The synthetic All data control has no backend category and uses the app theme's black in `expandedTagsDialog.js`. Individual tag records and the API are unchanged.

- **PASS** — `corepack yarn test:ci js/components/preview/tags/details/ --silent` passed 14 tests across four suites. The new test checks both sides' compact backgrounds and expanded column colour variables before and after a category refresh, including colours with and without a leading hash.
- **PASS** — Targeted ESLint, Prettier and whitespace checks.
- **NOT RUN** — A fresh browser check and full build were outside this colour-only follow-up. User acceptance remains pending.

Suggested manual check — compare Site and Crystal form in Tag Details and Expand tags on the local target. Both should use the yellow supplied for those categories. Check Other in Designs against its category colour.

## Follow-up — Compact Hits sidebar, 2026-12-14

The user set the preferred width in Chrome and requested a compact default with one line of Tag Details actions and one line of observation buttons. The reference sidebar measured 468 CSS px, excluding the 20 px divider. `ResizableLayout.js` now starts Hits at 468 px instead of 540 px. Designs stays at 400 px. Manual resizing, narrow-panel wrapping and saved state are unchanged.

- **PASS** — `corepack yarn test:ci` for `ResizableLayout.test.js`, Tag Details, `poseRowWrapper.test.js` and `detailView.test.js` passed 34 tests in seven suites. All four layout tests passed again after grouping the new test. It checks the starting widths and a divider drag that leaves the right panel and viewer canvas intact.
- **PASS** — Targeted ESLint, Prettier on the test file, whitespace checks and the webpack development build. **FAIL** — Prettier on `ResizableLayout.js` also flagged the original file at HEAD. The formatting difference is unchanged.
- **PASS** — In the signed-in Chrome reference all five Tag Details buttons fit on one line. A fresh signed-out local Django Preview of `Flavi_NS5_RdRp` opened at 468 px. Expand tags and Collapse tags both fit, and the dialog started at the panel's right edge (x=476). A/L/P/C/S/D/V stayed together on the three initial rows and all 60 loaded rows after adding F1 - I222. Hiding and reopening Hits restored 468 px. Toggling Designs preserved both widths.
- **NOT RUN** — The local session lacked Edit tags. The full-list check exposed only 30 rows after refresh, so the 60-row check does not cover all 113 poses. Browser measurements used DOM bounds because screenshot capture timed out. Divider dragging was tested in Jest. Viewer rotation, alternate layouts, snapshot workflows, the full suite and the production build were outside this default-width change. User acceptance remains pending.

Suggested manual check — open a fresh signed-in Preview, toggle Expand tags and select a second tag. Check the two button rows, then drag the divider to confirm manual sizing.
