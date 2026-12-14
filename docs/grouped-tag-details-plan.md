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
