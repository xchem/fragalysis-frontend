# Editable grid for Edit tags

Implementation plan, 2026-12-10. The entry point is **Tag Details → Edit tags** in the Django-backed Preview. Hits and Designs open the same component. The separate observation tag-assignment and individual rename dialogs have their own callers.

## Requested behaviour

- Replace the single-tag form with a grid listing all tags in scope. Edit cells directly using the control appropriate to each field.
- Keep an empty entry row at the bottom. **+** stages a new tag and provides another empty row. Show **−** on hover for rows eligible for deletion.
- Make every data column sortable in both directions and resizable. Use a row action gutter for **+** and **−**.
- Apply edits, creations and deletions only when the user clicks **Save**. Preserve the existing editor's business rules.

## Current field and row rules

| Field | Behaviour to preserve |
| --- | --- |
| Display name | Editable, including on structural tags. A name and category are required to create or update. The literal `-- new tag --` is reserved. The current editor has no client-side uniqueness rule. |
| Category | Select from the categories returned by `getEditNewTagCategories`. Existing tags outside those choices have a locked category and cannot be deleted. The six named exclusions are ConformerSites, CanonSites, CrystalformSites, Quatassemblies, Crystalforms and Pose. Changing category applies its default colour. |
| Colour | Use the colour picker. Display the tag colour, falling back to the category colour and then the default grey. Opening the grid alone must never write a fallback colour. |
| Hidden | Editable, including on structural tags. Include hidden tags so they can be unhidden. Hiding a selected tag should deselect it when the change is saved and tell the user. |
| Side | The dialog title identifies the opening panel. New tags belong to that panel. The grid cannot move tags between sides. Tags with a missing side belong to Hits. |
| Tag prefix and Upload name | Both are read-only. For new tags, preview the display name as the upload name. For saved tags, preserve the supplied values even when the display name changes. The upload-name tooltip shows the cell value. |
| # Compounds and # Observations | Two read-only numeric columns. Count distinct `(cmpd, canon_site_conf)` pairs among matching observations for compounds. Use the length of the tag's `site_observations` for observations. Sort both numerically. |

Use the target's complete tag list as the source. The current editor filters by the opening side and excludes tags with a truthy `additional_info.downloadName`. The Tag Details panel also filters on search, visibility and certain structural categories, so its displayed rows would omit valid editor entries. The entry point and writes require `DJANGO_CONTEXT.pk`. [Editor](../js/components/preview/tags/modal/editTagsModal.js) · [Entry point](../js/components/preview/tags/details/tagDetails.js) · [Tag rules](../js/components/preview/tags/utils/tagUtils.js) · [Category names](../js/constants/constants.js)

New tags currently start in category ID 8, grey, visible, and take a copy of the observation IDs in `moleculesToEdit` at creation. Creation supplies target, user, timestamp and the existing Discourse behaviour. Updates preserve observation assignments and upload metadata. Deletion asks for confirmation and removes selection and observation references. [Tag payload and defaults](../js/components/preview/tags/utils/tagUtils.js) · [Existing update](../js/components/preview/tags/redux/dispatchActions.js) · [Tag requests](../js/components/preview/tags/api/tagsApi.js)

## Confirmed decisions

The user confirmed these three choices on 2026-12-10.

| Interaction | Agreed behaviour |
| --- | --- |
| Open Edit tags | List all eligible tags for the side that opened it, including hidden tags. Preserve the existing download-tag exclusion. |
| Delete a saved tag | **−** marks the row for deletion and reveals **Undo**. **Save** asks for one confirmation covering all marked deletions. Declining keeps the drafts available for further editing. |
| Save with input in the entry row | Include a valid entry in the same Save even if **+** was never pressed. Highlight missing fields on an incomplete row and keep the draft. An untouched entry row is skipped. |

### Open questions

The three interaction choices are resolved. The presentation and recovery details below are proposed implementation defaults.

### Other proposed defaults

- Use a wide dialog with a scrollable body, sticky column headers and the entry row directly above the Save and Cancel controls. Offer the minus action on keyboard focus as well as hover. Give both icon buttons accessible names.
- Open in the former category-then-natural-name order. Once the user sorts, compare the selected column's displayed values, using numeric counts and displayed hex values for colours. Keep the insertion row pinned, and keep the active cell in place while the user types. Keep widths and sort for the open session.
- Give each new row a stable local key and capture its observation IDs when it is staged. Editing it updates the same draft. Removing it before Save cancels its creation. Keep rows whose Side was edited visible until the save succeeds.
- Warn before discarding dirty drafts through Cancel, the close control or Escape. Keep the editor open after a successful Save with a fresh entry row, as the existing editor does after updates.

## Implementation stages

| Stage | Deliverable and dependencies | Automated verification | Manual check at stage completion |
| --- | --- | --- | --- |
| 1. Row rules and local drafts | Build a local draft model around persisted tag IDs and local keys. Reuse category, side, count and colour rules. Keep editable values separate from server metadata. Uses the confirmed side and bottom-row decisions. | Add focused Jest coverage for structural vs ordinary rows, missing sides, hidden/download tags, counts, name validation, staged add/edit/remove and edits reverted to their original values. Cover untouched, valid and incomplete entry rows on Save. | Inspect the fixtures for a hidden Hits tag, a Designs tag and a reserved category. Check which fields each permits. The existing editor remains the UI until integration. |
| 2. Save and recovery | Apply only changed rows through the existing tag endpoints. Validate the entire draft first. Use confirmed responses to update tag lists, observation references and selections. Depends on stage 1. | Exercise mixed writes, no-op Save, double-clicks, deletion with an empty success response, partial failure and retry, including failure between the Discourse post and tag creation. | Through the save harness, submit one create, one update and one delete. Fail the middle request and inspect which rows report success and what a retry sends. |
| 3. Grid and integration | Replace the form at the shared Edit tags entry point. Wire cell editors, sort/resize, pinned entry row, accessible row actions, deletion confirmation, Save and discard. Keep stable component keys across parent rerenders. Depends on stages 1–2. | Render the real editor through Tag Details. Cover both opening sides, focus/draft retention, sort and resize independently, +/−, Undo, one confirmation for multiple deletes, Save without +, restricted cells, and zero writes before Save or on Cancel. Run the broader checks below. | In a signed-in test target, edit several rows, sort and resize, then Cancel and reopen. Repeat and Save with a filled entry row and two marked deletes. Reload and verify names, sides, counts, assignments and deletions. Repeat with a hidden selected tag, a structural tag and enough rows to scroll. |

### Save implementation details

- Validate all changes, including any touched entry row, before prompting for deletion or sending any writes. Confirm all marked deletions together before starting the save. Treat a valid unadded entry as a single staged create for the duration of that save, including retries.
- The frontend issues one POST, PUT or DELETE per tag. One Save can therefore partially succeed. Keep the grid open on failure, identify the affected rows, retain unsaved input, and skip confirmed successes on retry. For an ambiguous create response, reconcile with the server before resending. If creation obtained a Discourse URL, retain it for the tag write. [Tag API](../js/components/preview/tags/api/tagsApi.js)
- The current helpers catch errors and some callers update Redux before the response. Give the grid a write path that distinguishes a successful empty DELETE from an error and preserves the behaviour of other callers. Apply edits to the current tag record so a full PUT does not overwrite unrelated observation changes in the store. [Update action](../js/components/preview/tags/redux/dispatchActions.js) · [API reducer](../js/reducers/api/apiReducers.js)
- The old editor deselects from the legacy selection list, while the actual Hits and Designs rows use side-specific selections. Cover both paths when a saved hide or delete should clear a selection, and test that unrelated selections survive. For removal, resolve the live tag by ID because the existing tag-list reducer deletes by object identity. [Row selection](../js/components/preview/tags/details/tagRowSelection.js) · [Selection reducer](../js/reducers/selection/selectionReducers.js)
- The current Edit tags launcher generates a fresh React key on render. Use stable identity for this editor so an unrelated update cannot discard an edit or interrupt a multi-row save. Keep drafts local to the target/dialog. Preserve the two existing tooltip paths. [Launcher](../js/components/preview/tags/details/tagDetails.js) · [Tooltips](../tooltips/tooltips.json)

## Dependencies and deferred scope

Implementation uses the existing frontend endpoints and category list. Live acceptance needs a signed-in Django test target with ordinary and structural tags and known observation assignments. A server-transactional, all-or-nothing save would require a separately agreed backend change. Snapshot migrations, editing observation assignments and changes to other tag dialogs are outside this request. No Coming soon features were requested.

## Planning verification record

| Check | Planning result |
| --- | --- |
| Source inspection | PASS. Traced both launchers, nine displayed data fields, six named category exclusions, tag API writes and selection paths. The current Tag Details test mocks the editor. |
| Automated application tests and build | NOT RUN. Documentation-only planning. For implementation, run focused editor, tag utility, Tag Details and persistence Jest suites first, then `yarn test:ci`, `yarn build` and `yarn verify:moorhen-assets`. |
| Agent browser checks | NOT RUN. No grid has been implemented. Use the Django-backed Preview for stage 3. |
| User acceptance | Pending implementation and user review. |

## Stage 1 implementation

Implemented separate source values and local field changes, legacy-side and colour defaults, category protection, owned observation IDs and the compound-count index. The same validation serves staged rows and the bottom entry. [Draft model](../js/components/preview/tags/modal/tagGridDraft.js)

**PASS** — `corepack yarn test:ci --runTestsByPath js/components/preview/tags/modal/tagGridDraft.test.js`, four tests. The fixtures cover both sides, a hidden structural tag, reverting edits, the reserved name, duplicate observation IDs and distinct compound/site pairs. For manual review, compare the ordinary and structural rows and check their allowed edits. The grid UI follows in stage 3.

## Stage 2 implementation

Implemented acknowledged writes, creation checkpoints for discussion links and interrupted POSTs, and reconciliation of the two tag lists, observation membership and selection. Existing update/delete callers retain their error handling. The grid's update payload starts from the current store's observation assignments. [Persistence](../js/components/preview/tags/modal/saveTagGridRow.js)

**PASS** — `corepack yarn test:ci --runTestsByPath js/components/preview/tags/modal/saveTagGridRow.test.js`, four tests using real reducers and simulated HTTP responses. The interrupted-write fixture caught millisecond loss comparing a Date with the serialized response, which was corrected and retested. For manual review, inspect the PUT assignments, empty DELETE response and the single discussion creation across two save attempts. Mixed-row user interaction follows in stage 3.

## Stage 3 implementation

Both Edit tags launchers now open the same target-scoped dialog. A sortable, resizable table presents all nine fields with a pinned creation row, inline validation, unsaved count, reusable colour palette, and keyboard-accessible row actions. Existing structural tags allow name, colour, Hidden and Side edits. A staged change of side stays visible until Save succeeds. Closing with unsaved edits requires confirmation. [Dialog](../js/components/preview/tags/modal/editTagsModal.js) · [Grid](../js/components/preview/tags/modal/tagGridTable.js)

Save validates the whole draft and asks once about the marked deletions. The grid keeps each failed row and its server message for retry, including an entry submitted directly through Save. A discussion response lost in transit is checked using the existing Discourse lookup endpoint, then its link is recovered in the target category. Successful writes refresh the tag data and affected observation memberships. These changes use the frontend's existing endpoints and preserve snapshot shapes. [Save tests](../js/components/preview/tags/modal/saveTagGridRow.test.js) · [Launcher and grid tests](../js/components/preview/tags/modal/editTagsModal.test.js)

| Verification | Result |
| --- | --- |
| Focused Jest | **PASS.** `corepack yarn test:ci --runTestsByPath` for editTagsModal, saveTagGridRow, tagGridDraft, tagDetails and tagUtils passed 18 tests across five suites. Covers a structural tag moving sides, editing colour, focus retention, grouped delete confirmation and an update failing between a successful creation and deletion. |
| Full Jest suite | **PASS.** The final standalone `corepack yarn test:ci` run passed all 1,051 tests across 143 suites. An earlier run during the build had one 5-second timeout in the RHS filter reset test (1,048 of 1,049 passed at that point). The standalone run used the default timeout and included the two additional colour/side and Discourse recovery tests. |
| Agent browser, interactive fixture | **PASS.** Edge rendered the real dialog and reducers with 75 fixture tags and intercepted writes. All nine headers sorted both ways. Dragging the name divider increased its displayed width from 233 px to 275 px without sorting. The header and entry row held position through a 500 px scroll. Verified horizontal scrolling at 800 px, hover-only removal, Undo, palette editing, discard, and two creations plus two deletes from one confirmed Save. |
| Agent browser, Django Preview | **PASS** for the signed-out entry point on the local Flavi_NS5_RdRp target. Tag Details rendered and the edit launcher was absent. Signed-in writes were subsequently verified in the live check below. |
| Targeted ESLint | **PASS.** `corepack yarn exec eslint` on all ten changed JavaScript files. |
| Production build and assets | **PASS.** `corepack yarn build` validated the legacy stats contract for one main chunk. Webpack reported its asset-size and entrypoint-size warnings. `corepack yarn verify:moorhen-assets` verified 262 files (76,158,196 bytes). Used an isolated copy with matching hashes for all ten changed JavaScript files to preserve the running development server's bundle manifest. |
| User acceptance | Pending. |

### Signed-in Django persistence check, 2026-12-10

**PASS.** Used the signed-in Chrome session on the localhost Django target `Flavi_NS5_RdRp`, project `lb18145-1`, in **Tag Details → Edit tags → Hits**. All three test names were absent initially. First saved a dedicated deletion control. Then staged one tag with **+**, typed the second into the new bottom row, and marked the control for deletion. The grid showed **3 unsaved tags**. Clicked **Save**, accepted the single deletion confirmation and observed **Changes saved.**

| Tag | Action in the combined save | Matching grid rows after a full page reload |
| --- | --- | ---: |
| `Grid QA 2026-12-10 staged` | Staged with **+** | 1 |
| `Grid QA 2026-12-10 bottom row` | Left in the entry row until **Save** | 1 |
| `Grid QA 2026-12-10 delete control` | Marked with **−** | 0 |

Reopened the editor after reload. The saved tag count rose from 212 to 213, and **Save** was disabled. The two created tags were left on the disposable target.

### Alternating row colours, 2026-12-14

The shared [tag grid](../js/components/preview/tags/modal/tagGridTable.js) initially shaded even body rows pale blue-grey (`#F4F6F8`) in display order. Hover and keyboard focus used a slightly darker shade. The pinned entry row stays white.

- **PASS** — Targeted ESLint on `tagGridTable.js` and all seven Jest tests in `editTagsModal.test.js`. Jest reported the existing MUI GridLegacy warning.
- **PASS** — In Chrome on the local Flavi_NS5_RdRp Hits grid, checked the colours before sorting and verified all 213 rows after sorting by Display name, including separate hovered and keyboard-focused rows. The white entry row retained sticky positioning. A service status warning appeared without blocking the check.
- **NOT RUN** — Separate Designs browser check. Both sides use the same styles. User acceptance remains pending.

### Stronger row contrast, 2026-12-14

The user found the original stripes hard to see on an IPS LCD. The shared tag grid now uses `#E8EDF2` for even rows and `#D7E2ED` for hover and keyboard focus. These colours apply only to the tag editor.

- **PASS** — Targeted ESLint on `tagGridTable.js` and all seven tests in `editTagsModal.test.js` passed with the existing MUI GridLegacy warning.
- **PASS** — In Chrome on the local Flavi_NS5_RdRp Hits grid, checked the rendered colours after sorting by Display name. All 213 rows matched the expected colours, including separate hovered and focused rows. The entry row stayed white. The service status warning remained visible.
- **NOT RUN** — Physical display comparison and separate Designs browser check. User acceptance of the revised contrast is pending.

### Upload name preview, 2026-12-14

The user requested a frontend-only preview of Django's current creation behaviour. In [the shared table](../js/components/preview/tags/modal/tagGridTable.js), the entry row and staged tags mirror Display name in the Upload name cell and tooltip. Sorting uses that preview and waits until editing ends to move the row. The preview stays out of the save payload. Saved rows use the API value, including an empty value. Revisit the preview if Django changes how it assigns upload names.

- **PASS** — Targeted ESLint on the table and dialog test. `corepack yarn test:ci --runTestsByPath` for `editTagsModal.test.js`, `tagGridDraft.test.js` and `saveTagGridRow.test.js` passed all 17 tests. The new test covers staging, sorting, the unchanged POST field and a different upload name returned by the server.
- **PASS** — In the local Flavi_NS5_RdRp Hits grid in Chrome, typed a name, staged it with **+**, checked the cleared entry row, sorted by Upload name and renamed the staged tag. The preview updated immediately and the row moved on Tab. A saved CanonSites tag kept its original upload name during a rename. Reverted both edits and confirmed **Save** was disabled.
- **NOT RUN** — This browser check made no writes. The save response was tested with a mock. User acceptance is pending.

### In-app deletion confirmation, 2026-12-14

The user requested an in-app confirmation for tag deletion. The shared [Edit tags dialog](../js/components/preview/tags/modal/editTagsModal.js) now follows the target download dialog pattern. After validation, Save lists the original names of all saved tags still marked for deletion. The action reads **Delete** or **Delete and save** when other changes are pending. Cancel has initial focus. Cancel, Escape and backdrop dismissal return to the grid without starting any writes. The separate prompt for discarding unsaved edits on close is unchanged.

- **PASS** — `corepack yarn test:ci js/components/preview/tags/` passed 32 tests across eight suites. [Editor tests](../js/components/preview/tags/modal/editTagsModal.test.js) cover validation, Undo, focus, cancellation, single and grouped confirmation, combined writes and partial failure. Targeted ESLint and Prettier checks passed after formatting.
- **PASS** — In signed-in Chrome on the local Flavi_NS5_RdRp Hits grid, marked two QA tags and filled the entry row. Escape restored focus to Save and left all three drafts intact. After Undo and clearing the entry, Cancel kept the one remaining deletion pending. Undid that deletion, then created and deleted a separate temporary tag through the new dialog. After reload, both original QA tags remained, the temporary tag was absent and Save was disabled.
- **NOT RUN** — Separate Designs browser check. Both launchers use the same dialog. User acceptance is pending.

### In-app discard confirmation and prompt audit, 2026-12-14

The user requested in-app dialogs throughout tag editing. The only remaining native prompt was the unsaved-changes confirmation. The individual rename, assignment, progress and error flows already use in-app controls. [Edit tags](../js/components/preview/tags/modal/editTagsModal.js) now shares one confirmation component for deletion and discard on both sides.

Closing a dirty editor with **Cancel**, **×**, Escape or a backdrop click shows the number of affected tags. **Keep editing** has initial focus. Dismissing the confirmation keeps the drafts. **Discard** closes without saving. A clean editor closes immediately.

- **PASS** — Searched application source under `js/` for native alerts, prompts, confirmations and unload handlers. No calls remained. Targeted ESLint and Prettier passed. `corepack yarn test:ci js/components/preview/tags/` passed 33 tests across eight suites. [Editor tests](../js/components/preview/tags/modal/editTagsModal.test.js) cover Hits and Designs, all four close paths, focus restoration, both confirmation actions and zero writes on discard. The focused run reported the existing MUI GridLegacy deprecation warning.
- **PASS** — In signed-in Chrome on the local Flavi_NS5_RdRp Hits grid, staged one tag, filled the entry row and marked a saved tag for deletion. Checked **×**, **Keep editing**, the deletion prompt on Save, Escape on both prompts and the editor, and **Cancel** followed by **Discard**. On reopening, both drafts were gone, the saved tag remained and Save was disabled. The clean editor closed immediately.
- **NOT RUN** — The Designs side and backdrop clicks were covered by automated tests only. User acceptance is pending.

### Follow-up — Use the opening panel for new tags, 2026-12-17

The user requested removal of the Side column. [TagGridTable](../js/components/preview/tags/modal/tagGridTable.js) now has eight sortable, resizable data columns. The shared editor already creates each entry with the opening panel's `meta_category`, including after **+** and when launched from an expanded category. Existing tags retain their side. The API and backend are unchanged.

- **PASS** — `corepack yarn test:ci js/components/preview/tags/ --silent` passed 43 tests in nine suites. The editor tests check both launchers, the absence of Side controls, both creation paths on each side and a legacy tag update. Targeted ESLint, Prettier and `git diff --check` passed.
- **PASS** — In signed-in Chrome on the local Flavi_NS5_RdRp target, both editors showed eight data columns. Staged a Hits tag with **+** and saved a Designs tag directly from the entry row. After reload each appeared only in its own editor. Removed both temporary tags and verified the original counts of 211 Hits tags and one Designs tag.
- **NOT RUN** — The full suite and production build were outside this grid-only change. User acceptance remains pending.

### Recommended manual checks

1. In a signed-in test target, open Edit tags from Hits, change a structural tag's colour, resize a column and Cancel. Reopen and verify the original colour.
2. Stage a new tag with **+**, type another into the bottom row and mark two ordinary tags for deletion. Undo one, Save and verify the confirmation names only the remaining deletion. Reload and verify both creations and their observation counts.
3. Create a tag from each panel, Save and reload. Verify each tag appears only in its own editor. Hide a selected tag, Save, and check its selection and the deselection notice.
4. On the IPS display, sort a column in Designs, hover a row and tab through the cells to check the contrast against both row colours. Compare with OLED if available.
5. Type a new display name, stage it with **+** and rename it. Check that Upload name follows each edit. After saving, rename the tag again and check that Upload name stays fixed.
6. Mark two tags for deletion and click Save. Press Escape, undo one deletion and click Save again. Check that the in-app dialog names only the remaining tag.
7. Type a new tag name, click **×** and choose **Keep editing**. Check the name remains. Click outside the grid, choose **Discard** and reopen to check the draft has gone.
