# Unused frontend files and functions

Audited 2 December 2026 at commit `2295e7fa`. The Squonk Jobs UI is disconnected. Its table, configuration dialog and launcher can be considered together for retirement. Ordinary project links still use some of the same snapshot-loading code.

| Finding | Count | Meaning |
| --- | --- | --- |
| Unreachable source modules | 58 | No import path from either viewer, another application entry, a tool or a test. Includes files referenced solely by other unreachable modules. |
| Imported modules with unused contents | 12 | An import or re-export still reaches the file. No reachable caller uses the implementation or forwarding path listed below. |
| Unused functions in other files | 414 | Named functions, component/selector factories and reviewed callback properties. Includes helpers whose only callers are themselves unused. |
| Image assets without an active frontend display path | 16 | Includes eight logos Webpack can still resolve through its dynamic logo context. |

The audit treats both Moorhen and NGL as supported configurations. The viewer selector, both hosts and adapters, native rendering and display-queue code, proof route, review-card entry, workers, assets and viewer-specific test helpers are retained. Historical names containing `Ngl` also occur in the retired RHS navigator. Its entries below refer to that particular screen. [Viewer selection](../js/components/moorhenView/ViewerView.js) · [Viewer restoration](ngl-viewer-restoration.md)

## Jobs retirement and snapshot links

The old Jobs workflow selected inputs, optionally created a snapshot, transferred files to Squonk, submitted the job and displayed its status and outputs. No current route mounts the table, configuration dialog, launcher or popup. Preview renders an empty project-history slot. The resizable layout mounts the snapshot list and pose navigator. The existing Jobs UI is a retirement candidate. The stated preference is to start afresh if the capability returns. [Preview](../js/components/preview/Preview.js#L342) · [Resizable layout](../js/components/preview/ResizableLayout.js#L92)

| Part | Current evidence and disposition |
| --- | --- |
| Table, dialogs and result selection | The [Jobs file list](#jobs-and-squonk) includes the table, row-selection action, variables dialog, launcher, schema compiler and helpers that selected a result dataset in the viewer. |
| API and Redux helpers | The disconnected dialogs provide the callers for `jobFileTransfer`, `jobRequest`, `getJobConfigurationsFromServer` and `getSquonkProject`. The configuration loader reads job overrides and individual job definitions. Job list, refresh and dialog setters also appear in the function inventory. [Project API helpers](../js/components/projects/redux/dispatchActions.js#L267) · [Squonk project lookup](../js/components/preview/redux/dispatchActions.js#L183) |
| Mounted wrapper | Preview still calls `withLoadingJobSpecs`. Its authenticated fetch and `setJobList` dispatch are commented out and it renders the wrapped component. The wrapper is a retirement candidate with an active caller. [Caller](../js/components/preview/Preview.js#L404) · [Wrapper](../js/components/preview/withLoadingJobSpecs.js#L7) |
| Registered state | The root reducer still registers `jobTableReducer` with `selectedRows`. The projects reducer also defines job lists and launcher fields. Retiring the UI and retiring these persisted keys are separate changes. [Root reducer](../js/reducers/rootReducer.js#L14) · [Project state](../js/components/projects/redux/reducer.js#L28) |
| Snapshot editor | Preview still renders `EditSnapshotDialog` to edit snapshot metadata. Keep it when retiring its Jobs neighbours. [Dialog mount](../js/components/preview/Preview.js#L396) · [Editor](../js/components/preview/projectHistoryPanel/editSnapshotDialog.js#L76) |

### Marked for removal — the job-execution snapshot branch

The user approved marking the `fromJobExec` branch for removal. Its job-specific uses call `changeSnapshot(projectId, snapshotId, stage, true)` while configuring inputs. A second, live use handles a fresh visit to a normal snapshot URL. `ProjectPreview` calls `loadCurrentSnapshotByIDOverlay`, which passes `null, true, true` to `changeSnapshot` and applies full-state hydration. Retiring this flag requires preserving full-state hydration on a fresh visit and incremental switching in an already-open project. [Job input selection](../js/components/preview/projectHistoryPanel/JobConfigurationDialog.js#L269) · [Direct-link entry](../js/components/projects/projectPreview/index.js#L143) · [Overlay caller](../js/components/projects/redux/dispatchActions.js#L117) · [State application](../js/components/snapshot/redux/dispatchActions.js#L743) · [Existing hydration test](../js/components/snapshot/redux/dispatchActions.test.js#L496)

**Unsupported-link toast.** If an identifiable historical job-created snapshot link is found, opening it should skip snapshot restoration and show a toast. Suggested toast text is “Snapshots created by Jobs are no longer supported.” Ordinary shared links continue to restore. The Jobs Copy button and ordinary sharing construct the same `/viewer/react/projects/<projectId>/<snapshotId>` URL. A job could reuse an existing snapshot, and the launcher used the ordinary manual type, timestamp title and generated description when creating one. The `fromJobExec` argument exists only during a call. No reliable origin marker was found in the link or the recorded snapshot fields. These URLs should continue through ordinary snapshot loading. [Jobs Copy](../js/components/preview/jobTable/JobTable.js#L231) · [Ordinary sharing](../js/components/snapshot/redux/dispatchActions.js#L302) · [Job snapshot creation](../js/components/preview/projectHistoryPanel/JobConfigurationDialog.js#L211) · [Ordinary snapshot defaults](../js/components/snapshot/modals/newSnapshotForm.js#L75)

## Unreachable modules

Each finding covers the whole file, including its private handlers and anonymous callbacks. The last column names module-level definitions or describes a file that only forwards exports. The middle column lists every direct importing module, all of which are also unreachable. “None” means no executable import or re-export was found. Generic source-scanning tests and mentions in historical documentation do not mount a component.

### Jobs and Squonk

| File | Direct importers | Contents |
| --- | --- | --- |
| [js/components/preview/constants.js](../js/components/preview/constants.js) | [JobTable.js](../js/components/preview/jobTable/JobTable.js) | `PROJECTS_JOBS_PANEL_HEIGHT` |
| [js/components/preview/jobTable/JobTable.js](../js/components/preview/jobTable/JobTable.js) | [jobTable/index.js](../js/components/preview/jobTable/index.js) | `getRowId`, `JobTable` |
| [js/components/preview/jobTable/JobVariablesDialog.js](../js/components/preview/jobTable/JobVariablesDialog.js) | [JobTable.js](../js/components/preview/jobTable/JobTable.js) | `renderListItem`, `renderInput`, `JobVariablesDialog` |
| [js/components/preview/jobTable/index.js](../js/components/preview/jobTable/index.js) | None | Re-exports JobTable.js. |
| [js/components/preview/jobTable/redux/actions.js](../js/components/preview/jobTable/redux/actions.js) | [JobTable.js](../js/components/preview/jobTable/JobTable.js) | `setSelectedRows` |
| [js/components/preview/jobTable/redux/dispatchActions.js](../js/components/preview/jobTable/redux/dispatchActions.js) | [JobTable.js](../js/components/preview/jobTable/JobTable.js) | `removeRHSfromNGL`, `showFirstCompound`, `selectDatasetResultsForJob` |
| [js/components/preview/projectHistoryPanel/JobConfigurationDialog.js](../js/components/preview/projectHistoryPanel/JobConfigurationDialog.js) | None | `JobConfigurationDialog` |
| [js/components/preview/projectHistoryPanel/JobLauncherDialog.js](../js/components/preview/projectHistoryPanel/JobLauncherDialog.js) | None | `JobLauncherDialog` |
| [js/components/preview/projectHistoryPanel/JobPopup.js](../js/components/preview/projectHistoryPanel/JobPopup.js) | None | `JobPopup` |
| [js/components/preview/projectHistoryPanel/constants.js](../js/components/preview/projectHistoryPanel/constants.js) | None | `SQUONK_NOT_AVAILABLE` |
| [js/components/preview/projectHistoryPanel/useJobSchema.js](../js/components/preview/projectHistoryPanel/useJobSchema.js) | [JobLauncherDialog.js](../js/components/preview/projectHistoryPanel/JobLauncherDialog.js) | `expandVars`, `getCompileData`, `getMoleculeEnumName`, `prepareItem`, `compileProperty`, `useJobSchema` |
| [js/components/preview/projectHistoryPanel/utils.js](../js/components/preview/projectHistoryPanel/utils.js) | [JobTable.js](../js/components/preview/jobTable/JobTable.js), [JobConfigurationDialog.js](../js/components/preview/projectHistoryPanel/JobConfigurationDialog.js), [JobPopup.js](../js/components/preview/projectHistoryPanel/JobPopup.js) | `isSquonkProjectAccessible`, `extractRelativePath` |
| [js/hooks/useGetJobDefinition.js](../js/hooks/useGetJobDefinition.js) | [JobVariablesDialog.js](../js/components/preview/jobTable/JobVariablesDialog.js), [useJobSchema.js](../js/components/preview/projectHistoryPanel/useJobSchema.js) | `getSchemaDefinition`, `useGetJobDefinition`, `getJobInputs` |
| [js/utils/array.js](../js/utils/array.js) | [JobConfigurationDialog.js](../js/components/preview/projectHistoryPanel/JobConfigurationDialog.js) | `observationCompareFn`, `areArraysSame`, `areObjectsSame` |

### Former RHS compound navigator

The old `rhsCmpList.js` owns the cross-reference dialog and dataset row controls. The live Designs panel renders `PoseListRHS` and uses its own observation and inspiration UI. [Designs panel](../js/components/preview/ResizableLayout.js#L184)

| File | Direct importers | Contents |
| --- | --- | --- |
| [js/components/datasets/crossReferenceDialog.js](../js/components/datasets/crossReferenceDialog.js) | [rhsCmpList.js](../js/components/preview/molecule/rhsCmpList.js) | `CrossReferenceDialog` |
| [js/components/datasets/datasetMoleculeView/datasetMoleculeSelectCheckbox.js](../js/components/datasets/datasetMoleculeView/datasetMoleculeSelectCheckbox.js) | [datasetMoleculeView.js](../js/components/datasets/datasetMoleculeView/datasetMoleculeView.js) | `DatasetMoleculeSelectCheckbox` |
| [js/components/datasets/datasetMoleculeView/datasetMoleculeView.js](../js/components/datasets/datasetMoleculeView/datasetMoleculeView.js) | [datasetMoleculeView/index.js](../js/components/datasets/datasetMoleculeView/index.js) | `DatasetMoleculeView` |
| [js/components/datasets/datasetMoleculeView/index.js](../js/components/datasets/datasetMoleculeView/index.js) | [crossReferenceDialog.js](../js/components/datasets/crossReferenceDialog.js) | Re-exports datasetMoleculeView.js. |
| [js/components/datasets/groupDatasetNglControlButtonsContext.js](../js/components/datasets/groupDatasetNglControlButtonsContext.js) | [crossReferenceDialog.js](../js/components/datasets/crossReferenceDialog.js), [datasetMoleculeSelectCheckbox.js](../js/components/datasets/datasetMoleculeView/datasetMoleculeSelectCheckbox.js), [rhsCmpList.js](../js/components/preview/molecule/rhsCmpList.js) | `GroupDatasetNglControlButtonsContext` for the former dataset rows. |
| [js/components/datasets/inspirationDialog.js](../js/components/datasets/inspirationDialog.js) | None | `InspirationDialog` |
| [js/components/datasets/lockVisibleCompoundsDialog.js](../js/components/datasets/lockVisibleCompoundsDialog.js) | [datasetMoleculeView.js](../js/components/datasets/datasetMoleculeView/datasetMoleculeView.js) | `LockVisibleCompoundsDialog` |
| [js/components/datasets/useDisableDatasetNglControlButtons.js](../js/components/datasets/useDisableDatasetNglControlButtons.js) | [crossReferenceDialog.js](../js/components/datasets/crossReferenceDialog.js), [rhsCmpList.js](../js/components/preview/molecule/rhsCmpList.js) | `useDisableDatasetNglControlButtons` |
| [js/components/datasets/useDragDropMoleculeView.js](../js/components/datasets/useDragDropMoleculeView.js) | [datasetMoleculeView.js](../js/components/datasets/datasetMoleculeView/datasetMoleculeView.js) | `useDragDropMoleculeView` |
| [js/components/datasets/useScrollToCompound.js](../js/components/datasets/useScrollToCompound.js) | None | `useScrollToCompound` |
| [js/components/datasets/useScrollToSelected.js](../js/components/datasets/useScrollToSelected.js) | [rhsCmpList.js](../js/components/preview/molecule/rhsCmpList.js) | `useScrollToSelected` |
| [js/components/preview/molecule/rhsCmpList.js](../js/components/preview/molecule/rhsCmpList.js) | None | `RhsCmpList` and its wrapper. The active resizable layout renders PoseListRHS. |

### Compound list, summary, hotspots and molecule groups

These are the former list and summary screens and their private helpers. The current snapshot restore code still reloads the summary and compounds Redux slices. [Preview reducer reload](../js/components/preview/redux/dispatchActions.js#L129)

| File | Direct importers | Contents |
| --- | --- | --- |
| [js/components/preview/compounds/compoundDataView.js](../js/components/preview/compounds/compoundDataView.js) | [compoundView.js](../js/components/preview/compounds/compoundView.js) | `CompoundDataView` |
| [js/components/preview/compounds/compoundList.js](../js/components/preview/compounds/compoundList.js) | None | `CompoundList` |
| [js/components/preview/compounds/compoundView.js](../js/components/preview/compounds/compoundView.js) | [compoundList.js](../js/components/preview/compounds/compoundList.js) | `CompoundView` |
| [js/components/preview/compounds/redux/selectors.js](../js/components/preview/compounds/redux/selectors.js) | [compoundList.js](../js/components/preview/compounds/compoundList.js) | `getCompoundsPerPage`, `getCurrentPage`, `getCurrentCompounds`, `getCompoundListOffset`, `getCanLoadMoreCompounds` |
| [js/components/preview/hotspot/hotspotList.js](../js/components/preview/hotspot/hotspotList.js) | None | `HotspotList`, `mapStateToProps` |
| [js/components/preview/hotspot/hotspotView.js](../js/components/preview/hotspot/hotspotView.js) | [hotspotList.js](../js/components/preview/hotspot/hotspotList.js) | `HotspotView`, `mapStateToProps` |
| [js/components/preview/moleculeGroups/withLoadingMolGroupList.js](../js/components/preview/moleculeGroups/withLoadingMolGroupList.js) | None | `withLoadingMolGroupList` |
| [js/components/preview/summary/CmpdSummaryImage.js](../js/components/preview/summary/CmpdSummaryImage.js) | [summaryView.js](../js/components/preview/summary/summaryView.js) | `CmpdSummaryImage` |
| [js/components/preview/summary/redux/dispatchAction.js](../js/components/preview/summary/redux/dispatchAction.js) | [CmpdSummaryImage.js](../js/components/preview/summary/CmpdSummaryImage.js), [summaryView.js](../js/components/preview/summary/summaryView.js) | `fetchCompoundImage`, `getAtomIndices`, `reloadSummaryCompoundImage`, `updateSummaryView`, `convert_data_to_list`, `download_file`, `generate_smiles`, `exportCsv` |
| [js/components/preview/summary/summaryView.js](../js/components/preview/summary/summaryView.js) | None | `SummaryView` |
| [js/utils/script_utils.js](../js/utils/script_utils.js) | None | `DockingScripts` and its methods `getDuckYaml`, `getYankYaml`, `getPrmFile`, `getDockingScript`. |

### Molecule and tag controls

| File | Direct importers | Contents |
| --- | --- | --- |
| [js/components/preview/molecule/MoleculeSlider.js](../js/components/preview/molecule/MoleculeSlider.js) | None | Comment-only file. |
| [js/components/preview/molecule/moleculeListSortFilterItem.js](../js/components/preview/molecule/moleculeListSortFilterItem.js) | None | `moleculeListSortFilterItem` |
| [js/components/preview/molecule/moleculeStatusView.js](../js/components/preview/molecule/moleculeStatusView.js) | None | Default molecule status component and `molStatusTypes`. |
| [js/components/preview/molecule/moleculeView/moleculeTagEditorButton.js](../js/components/preview/molecule/moleculeView/moleculeTagEditorButton.js) | None | `MoleculeTagEditorButton` |
| [js/components/preview/molecule/moleculeView/qualityStatus/index.js](../js/components/preview/molecule/moleculeView/qualityStatus/index.js) | None | Re-export index. Its PeerRewviewModal path is misspelled. The active component imports use PeerReviewModal directly. |
| [js/components/preview/molecule/observationUnifiedView/index.js](../js/components/preview/molecule/observationUnifiedView/index.js) | None | Re-exports copyDataTable.js, observationUnifiedView.js, observationUnifiedViewWrapper.js, viewConfigs.js. |
| [js/components/preview/molecule/observationUnifiedView/table/filters/defaultFilter.js](../js/components/preview/molecule/observationUnifiedView/table/filters/defaultFilter.js) | [filters/index.js](../js/components/preview/molecule/observationUnifiedView/table/filters/index.js) | `DefaultFilter` |
| [js/components/preview/molecule/observationUnifiedView/table/filters/index.js](../js/components/preview/molecule/observationUnifiedView/table/filters/index.js) | None | Re-exports defaultFilter.js, moleculeFilter.js, numericFilter.js, observationFilter.js, peerReviewFilter.js, textFilter.js. |
| [js/components/preview/molecule/refinementOutcome.js](../js/components/preview/molecule/refinementOutcome.js) | [moleculeStatusView.js](../js/components/preview/molecule/moleculeStatusView.js) | `RefinementOutcome` |
| [js/components/preview/tags/details/newTagDetailRow.js](../js/components/preview/tags/details/newTagDetailRow.js) | None | `NewTagDetailRow` |
| [js/components/preview/tags/modal/tagAddModal.js](../js/components/preview/tags/modal/tagAddModal.js) | None | `TagAddModal` |
| [js/components/preview/tags/redux/tempData.js](../js/components/preview/tags/redux/tempData.js) | None | `generateTags` |
| [js/components/preview/tags/withLoadingMolecules.js](../js/components/preview/tags/withLoadingMolecules.js) | None | `withLoadingMolecules` |

### Shared components, projects and utilities

| File | Direct importers | Contents |
| --- | --- | --- |
| [js/components/common/Components/index.js](../js/components/common/Components/index.js) | None | Re-exports ColorPicker/index.js, SearchField/index.js. |
| [js/components/common/ModalSaveSnapshot/AlertModal/index.js](../js/components/common/ModalSaveSnapshot/AlertModal/index.js) | None | `AlertModal` |
| [js/components/common/Tabs/index.js](../js/components/common/Tabs/index.js) | None | `TabsHeader`, `Tab`, `a11yTabProps`, `TabPanel` |
| [js/components/projects/helperConstants.js](../js/components/projects/helperConstants.js) | None | `projectProperty` |
| [js/components/projects/sortProjects/sortProjects.js](../js/components/projects/sortProjects/sortProjects.js) | None | `compareNameAsc`, `compareNameDesc`, `compareTargetAsc`, `compareTargetDesc`, `compareDescriptionAsc`, `compareDescriptionDesc`, `compareTargetAccessStringAsc`, `compareTargetAccessStringDesc`, `compareTagsAsc`, `compareTagsDesc`, `compareAuthorityAsc`, `compareAuthorityDesc`, `compareCreatedAtDateAsc`, `compareCreatedAtDateDesc` |
| [js/components/userFeedback/githubApi.js](../js/components/userFeedback/githubApi.js) | None | `getIssuesLink`, `getContentLink`, `getAssetLink`, `getHeaders`, `uploadFile`, `createIssue` |
| [js/utils/csv.js](../js/utils/csv.js) | None | `downloadRHSCSVExport`, `generateCSVExportFromObject`, `generateCSVRowFromObject`, `generateCSVHeaderFromKeys`, `getReferenceDataForHeader` |
| [js/utils/effects.js](../js/utils/effects.js) | None | `usePrevious`, `useEffectDebugger` |

## Imported modules with unused contents

These paths still have import statements. Removing a file would also require updating its importers or re-exports.

| File | Evidence |
| --- | --- |
| [js/components/common/DataDisplay/List/index.js](../js/components/common/DataDisplay/List/index.js) | Only the common DataDisplay index re-exports this wrapper. |
| [js/components/common/DataDisplay/ListItem/index.js](../js/components/common/DataDisplay/ListItem/index.js) | Only the common DataDisplay index re-exports this wrapper. |
| [js/components/common/DataDisplay/index.js](../js/components/common/DataDisplay/index.js) | The common index re-exports List and ListItem. Neither wrapper has a consumer. |
| [js/components/common/Navigation/index.js](../js/components/common/Navigation/index.js) | Re-exports Drawer. The live display, mouse and settings drawers import Navigation/Drawer directly. |
| [js/components/funders/fundersHolder.js](../js/components/funders/fundersHolder.js) | Routes imports FundersHolder. Its JSX route is commented out and the active funders route renders Landing. |
| [js/components/header/errorReport.js](../js/components/header/errorReport.js) | HandleUnrecognisedTarget imports ErrorReport. Its only JSX use is commented out. |
| [js/components/target/MOCK.js](../js/components/target/MOCK.js) | The target filter item imports MOCK_LIST_OF_TARGETS without reading it. |
| [js/components/target/editTargetDialog.js](../js/components/target/editTargetDialog.js) | Landing imports EditTargetDialog and renders TargetSettingsModal for that control. |
| [js/components/userFeedback/redux/actions.js](../js/components/userFeedback/redux/actions.js) | The GitHub feedback form and its captureScreen thunk have no live caller. |
| [js/utils/genericDispatchActions.js](../js/utils/genericDispatchActions.js) | getCompoundById is read by the old dataset navigation and Jobs results paths. |
| [js/utils/genericView.js](../js/utils/genericView.js) | Only the disconnected compound image loader reads this version of loadFromServer. |
| [js/utils/merge.js](../js/utils/merge.js) | The job schema and the unused deepMergeOjects helper call this version of deepMerge. |

<details>
<summary>Function index for the 70 whole-file findings</summary>

This index includes module-level and nested named definitions, class methods and function-valued properties. Each location identifies the declaration even when the same callback name occurs more than once. Anonymous inline callbacks are covered by their containing file.

**[js/components/common/DataDisplay/List/index.js](../js/components/common/DataDisplay/List/index.js)**

- [useStyles](../js/components/common/DataDisplay/List/index.js#L5), [List](../js/components/common/DataDisplay/List/index.js#L11).

**[js/components/common/DataDisplay/ListItem/index.js](../js/components/common/DataDisplay/ListItem/index.js)**

- [ListItem](../js/components/common/DataDisplay/ListItem/index.js#L4).

**[js/components/common/ModalSaveSnapshot/AlertModal/index.js](../js/components/common/ModalSaveSnapshot/AlertModal/index.js)**

- [AlertModal](../js/components/common/ModalSaveSnapshot/AlertModal/index.js#L5).

**[js/components/common/Tabs/index.js](../js/components/common/Tabs/index.js)**

- [TabsHeader](../js/components/common/Tabs/index.js#L9), [Tab](../js/components/common/Tabs/index.js#L24), [a11yTabProps](../js/components/common/Tabs/index.js#L57), [TabPanel](../js/components/common/Tabs/index.js#L67).

**[js/components/datasets/crossReferenceDialog.js](../js/components/datasets/crossReferenceDialog.js)**

- [useStyles](../js/components/datasets/crossReferenceDialog.js#L50), [CrossReferenceDialog](../js/components/datasets/crossReferenceDialog.js#L143), [removeSelectedType](../js/components/datasets/crossReferenceDialog.js#L200), [addSelectedType](../js/components/datasets/crossReferenceDialog.js#L215), [getMoleculesToSelect](../js/components/datasets/crossReferenceDialog.js#L246), [getMoleculesToDeselect](../js/components/datasets/crossReferenceDialog.js#L250), [getSelectedMoleculesByType](../js/components/datasets/crossReferenceDialog.js#L254), [removeOrAddType](../js/components/datasets/crossReferenceDialog.js#L267).

**[js/components/datasets/datasetMoleculeView/datasetMoleculeSelectCheckbox.js](../js/components/datasets/datasetMoleculeView/datasetMoleculeSelectCheckbox.js)**

- [DatasetMoleculeSelectCheckbox](../js/components/datasets/datasetMoleculeView/datasetMoleculeSelectCheckbox.js#L6).

**[js/components/datasets/datasetMoleculeView/datasetMoleculeView.js](../js/components/datasets/datasetMoleculeView/datasetMoleculeView.js)**

- [useStyles](../js/components/datasets/datasetMoleculeView/datasetMoleculeView.js#L96), [DatasetMoleculeView](../js/components/datasets/datasetMoleculeView/datasetMoleculeView.js#L364), [resetIterator](../js/components/datasets/datasetMoleculeView/datasetMoleculeView.js#L556), [addNewLigand](../js/components/datasets/datasetMoleculeView/datasetMoleculeView.js#L564), [removeSelectedLigand](../js/components/datasets/datasetMoleculeView/datasetMoleculeView.js#L572), [onLigand](../js/components/datasets/datasetMoleculeView/datasetMoleculeView.js#L581), [removeSelectedProtein](../js/components/datasets/datasetMoleculeView/datasetMoleculeView.js#L604), [addNewProtein](../js/components/datasets/datasetMoleculeView/datasetMoleculeView.js#L613).
- [onProtein](../js/components/datasets/datasetMoleculeView/datasetMoleculeView.js#L626), [removeSelectedComplex](../js/components/datasets/datasetMoleculeView/datasetMoleculeView.js#L645), [addNewComplex](../js/components/datasets/datasetMoleculeView/datasetMoleculeView.js#L654), [onComplex](../js/components/datasets/datasetMoleculeView/datasetMoleculeView.js#L667), [removeSelectedSurface](../js/components/datasets/datasetMoleculeView/datasetMoleculeView.js#L686), [addNewSurface](../js/components/datasets/datasetMoleculeView/datasetMoleculeView.js#L695), [onSurface](../js/components/datasets/datasetMoleculeView/datasetMoleculeView.js#L708), [setCalledFromAll](../js/components/datasets/datasetMoleculeView/datasetMoleculeView.js#L727).
- [isMatchingValue](../js/components/datasets/datasetMoleculeView/datasetMoleculeView.js#L741), [getValueMatchingClass](../js/components/datasets/datasetMoleculeView/datasetMoleculeView.js#L754), [scrollToElement](../js/components/datasets/datasetMoleculeView/datasetMoleculeView.js#L762), [handleColorGroupButtonClick](../js/components/datasets/datasetMoleculeView/datasetMoleculeView.js#L770), [handleRemoveColorFromCompound](../js/components/datasets/datasetMoleculeView/datasetMoleculeView.js#L782), [handleShoppingCartClick](../js/components/datasets/datasetMoleculeView/datasetMoleculeView.js#L789), [moveDownSelectedCompound](../js/components/datasets/datasetMoleculeView/datasetMoleculeView.js#L798), [handleClickOnDownArrow](../js/components/datasets/datasetMoleculeView/datasetMoleculeView.js#L857).
- [moveUpSelectedCompound](../js/components/datasets/datasetMoleculeView/datasetMoleculeView.js#L905), [handleClickOnUpArrow](../js/components/datasets/datasetMoleculeView/datasetMoleculeView.js#L965).

**[js/components/datasets/inspirationDialog.js](../js/components/datasets/inspirationDialog.js)**

- [useStyles](../js/components/datasets/inspirationDialog.js#L35), [InspirationDialog](../js/components/datasets/inspirationDialog.js#L117), [getRationale](../js/components/datasets/inspirationDialog.js#L156), [getRefUrl](../js/components/datasets/inspirationDialog.js#L172), [removeSelectedTypes](../js/components/datasets/inspirationDialog.js#L228), [removeSelectedType](../js/components/datasets/inspirationDialog.js#L236), [addNewType](../js/components/datasets/inspirationDialog.js#L250), [ucfirst](../js/components/datasets/inspirationDialog.js#L287).
- [onButtonToggle](../js/components/datasets/inspirationDialog.js#L291), [getSelectedMoleculesByType](../js/components/datasets/inspirationDialog.js#L312), [getMoleculesToSelect](../js/components/datasets/inspirationDialog.js#L325), [getMoleculesToDeselect](../js/components/datasets/inspirationDialog.js#L330).

**[js/components/datasets/lockVisibleCompoundsDialog.js](../js/components/datasets/lockVisibleCompoundsDialog.js)**

- [useStyles](../js/components/datasets/lockVisibleCompoundsDialog.js#L21), [LockVisibleCompoundsDialog](../js/components/datasets/lockVisibleCompoundsDialog.js#L38), [handleYesClick](../js/components/datasets/lockVisibleCompoundsDialog.js#L44), [handleNoClick](../js/components/datasets/lockVisibleCompoundsDialog.js#L78).

**[js/components/datasets/useDisableDatasetNglControlButtons.js](../js/components/datasets/useDisableDatasetNglControlButtons.js)**

- [useDisableDatasetNglControlButtons](../js/components/datasets/useDisableDatasetNglControlButtons.js#L4).

**[js/components/datasets/useDragDropMoleculeView.js](../js/components/datasets/useDragDropMoleculeView.js)**

- [useDragDropMoleculeView](../js/components/datasets/useDragDropMoleculeView.js#L8), [collect](../js/components/datasets/useDragDropMoleculeView.js#L13), [hover](../js/components/datasets/useDragDropMoleculeView.js#L18), [drop](../js/components/datasets/useDragDropMoleculeView.js#L58), [item](../js/components/datasets/useDragDropMoleculeView.js#L65), [collect](../js/components/datasets/useDragDropMoleculeView.js#L68).

**[js/components/datasets/useScrollToCompound.js](../js/components/datasets/useScrollToCompound.js)**

- [useScrollToCompound](../js/components/datasets/useScrollToCompound.js#L13), [elementIsVisibleInViewport](../js/components/datasets/useScrollToCompound.js#L170), [addMoleculeViewRef](../js/components/datasets/useScrollToCompound.js#L179), [getNode](../js/components/datasets/useScrollToCompound.js#L195).

**[js/components/datasets/useScrollToSelected.js](../js/components/datasets/useScrollToSelected.js)**

- [useScrollToSelected](../js/components/datasets/useScrollToSelected.js#L9), [elementIsVisibleInViewport](../js/components/datasets/useScrollToSelected.js#L138), [addMoleculeViewRef](../js/components/datasets/useScrollToSelected.js#L155), [getNode](../js/components/datasets/useScrollToSelected.js#L165).

**[js/components/funders/fundersHolder.js](../js/components/funders/fundersHolder.js)**

- [FundersHolder](../js/components/funders/fundersHolder.js#L7), [constructor](../js/components/funders/fundersHolder.js#L8), [openXchem](../js/components/funders/fundersHolder.js#L18), [openDls](../js/components/funders/fundersHolder.js#L21), [openSgc](../js/components/funders/fundersHolder.js#L24), [openInext](../js/components/funders/fundersHolder.js#L27), [openJff](../js/components/funders/fundersHolder.js#L30), [openNf](../js/components/funders/fundersHolder.js#L33).
- [openMrc](../js/components/funders/fundersHolder.js#L36), [openWt](../js/components/funders/fundersHolder.js#L39), [render](../js/components/funders/fundersHolder.js#L43).

**[js/components/header/errorReport.js](../js/components/header/errorReport.js)**

- [useStyles](../js/components/header/errorReport.js#L10), [ErrorReport](../js/components/header/errorReport.js#L19).

**[js/components/preview/compounds/compoundDataView.js](../js/components/preview/compounds/compoundDataView.js)**

- [useStyles](../js/components/preview/compounds/compoundDataView.js#L9), [CompoundDataView](../js/components/preview/compounds/compoundDataView.js#L29).

**[js/components/preview/compounds/compoundList.js](../js/components/preview/compounds/compoundList.js)**

- [useStyles](../js/components/preview/compounds/compoundList.js#L31), [CompoundList](../js/components/preview/compounds/compoundList.js#L95).

**[js/components/preview/compounds/compoundView.js](../js/components/preview/compounds/compoundView.js)**

- [useStyles](../js/components/preview/compounds/compoundView.js#L20), [CompoundView](../js/components/preview/compounds/compoundView.js#L27), [onCancel](../js/components/preview/compounds/compoundView.js#L40).

**[js/components/preview/compounds/redux/selectors.js](../js/components/preview/compounds/redux/selectors.js)**

- [getCompoundsPerPage](../js/components/preview/compounds/redux/selectors.js#L4), [getCurrentPage](../js/components/preview/compounds/redux/selectors.js#L5), [getCurrentCompounds](../js/components/preview/compounds/redux/selectors.js#L6), [getCompoundListOffset](../js/components/preview/compounds/redux/selectors.js#L8), [getCanLoadMoreCompounds](../js/components/preview/compounds/redux/selectors.js#L16).

**[js/components/preview/hotspot/hotspotList.js](../js/components/preview/hotspot/hotspotList.js)**

- [HotspotList](../js/components/preview/hotspot/hotspotList.js#L14), [setOldUrl](../js/components/preview/hotspot/hotspotList.js#L17), [updateCount](../js/components/preview/hotspot/hotspotList.js#L22), [onCancel](../js/components/preview/hotspot/hotspotList.js#L24), [onCancel](../js/components/preview/hotspot/hotspotList.js#L51), [setOldUrl](../js/components/preview/hotspot/hotspotList.js#L54), [mapStateToProps](../js/components/preview/hotspot/hotspotList.js#L81), [default](../js/components/preview/hotspot/hotspotList.js#L92).

**[js/components/preview/hotspot/hotspotView.js](../js/components/preview/hotspot/hotspotView.js)**

- [HotspotView](../js/components/preview/hotspot/hotspotView.js#L16), [constructor](../js/components/preview/hotspot/hotspotView.js#L17), [handleHotspot](../js/components/preview/hotspot/hotspotView.js#L61), [colorToggle](../js/components/preview/hotspot/hotspotView.js#L69), [fetchHotspotUrl](../js/components/preview/hotspot/hotspotView.js#L89), [onHotspot](../js/components/preview/hotspot/hotspotView.js#L118), [buttonRender](../js/components/preview/hotspot/hotspotView.js#L133), [render](../js/components/preview/hotspot/hotspotView.js#L138).
- [mapStateToProps](../js/components/preview/hotspot/hotspotView.js#L166), [default](../js/components/preview/hotspot/hotspotView.js#L175).

**[js/components/preview/jobTable/JobTable.js](../js/components/preview/jobTable/JobTable.js)**

- [useStyles](../js/components/preview/jobTable/JobTable.js#L25), [getRowId](../js/components/preview/jobTable/JobTable.js#L73), [JobTable](../js/components/preview/jobTable/JobTable.js#L75), [Cell](../js/components/preview/jobTable/JobTable.js#L144), [Cell](../js/components/preview/jobTable/JobTable.js#L163), [Cell](../js/components/preview/jobTable/JobTable.js#L184), [Cell](../js/components/preview/jobTable/JobTable.js#L225), [Header](../js/components/preview/jobTable/JobTable.js#L256).
- [Cell](../js/components/preview/jobTable/JobTable.js#L265).

**[js/components/preview/jobTable/JobVariablesDialog.js](../js/components/preview/jobTable/JobVariablesDialog.js)**

- [renderListItem](../js/components/preview/jobTable/JobVariablesDialog.js#L6), [renderInput](../js/components/preview/jobTable/JobVariablesDialog.js#L8), [JobVariablesDialog](../js/components/preview/jobTable/JobVariablesDialog.js#L17).

**[js/components/preview/jobTable/redux/actions.js](../js/components/preview/jobTable/redux/actions.js)**

- [setSelectedRows](../js/components/preview/jobTable/redux/actions.js#L3).

**[js/components/preview/jobTable/redux/dispatchActions.js](../js/components/preview/jobTable/redux/dispatchActions.js)**

- [removeRHSfromNGL](../js/components/preview/jobTable/redux/dispatchActions.js#L14), [showFirstCompound](../js/components/preview/jobTable/redux/dispatchActions.js#L54), [selectDatasetResultsForJob](../js/components/preview/jobTable/redux/dispatchActions.js#L68).

**[js/components/preview/molecule/moleculeListSortFilterItem.js](../js/components/preview/molecule/moleculeListSortFilterItem.js)**

- [useStyles](../js/components/preview/molecule/moleculeListSortFilterItem.js#L13), [moleculeListSortFilterItem](../js/components/preview/molecule/moleculeListSortFilterItem.js#L75), [handleChangeOrder](../js/components/preview/molecule/moleculeListSortFilterItem.js#L97), [handleChangeSlider](../js/components/preview/molecule/moleculeListSortFilterItem.js#L106), [handleCommitChangeSlider](../js/components/preview/molecule/moleculeListSortFilterItem.js#L110).

**[js/components/preview/molecule/moleculeStatusView.js](../js/components/preview/molecule/moleculeStatusView.js)**

- [useStyles](../js/components/preview/molecule/moleculeStatusView.js#L6), [default](../js/components/preview/molecule/moleculeStatusView.js#L44).

**[js/components/preview/molecule/moleculeView/moleculeTagEditorButton.js](../js/components/preview/molecule/moleculeView/moleculeTagEditorButton.js)**

- [MoleculeTagEditorButton](../js/components/preview/molecule/moleculeView/moleculeTagEditorButton.js#L6).

**[js/components/preview/molecule/observationUnifiedView/table/filters/defaultFilter.js](../js/components/preview/molecule/observationUnifiedView/table/filters/defaultFilter.js)**

- [useStyles](../js/components/preview/molecule/observationUnifiedView/table/filters/defaultFilter.js#L5), [DefaultFilter](../js/components/preview/molecule/observationUnifiedView/table/filters/defaultFilter.js#L21).

**[js/components/preview/molecule/refinementOutcome.js](../js/components/preview/molecule/refinementOutcome.js)**

- [RefinementOutcome](../js/components/preview/molecule/refinementOutcome.js#L12), [constructor](../js/components/preview/molecule/refinementOutcome.js#L13), [getUrl](../js/components/preview/molecule/refinementOutcome.js#L20), [convertJson](../js/components/preview/molecule/refinementOutcome.js#L25), [componentDidMount](../js/components/preview/molecule/refinementOutcome.js#L41), [render](../js/components/preview/molecule/refinementOutcome.js#L52).

**[js/components/preview/molecule/rhsCmpList.js](../js/components/preview/molecule/rhsCmpList.js)**

- [useStyles](../js/components/preview/molecule/rhsCmpList.js#L76), [RhsCmpList](../js/components/preview/molecule/rhsCmpList.js#L344), [loadNextMolecules](../js/components/preview/molecule/rhsCmpList.js#L420), [isSelectedTypeOn](../js/components/preview/molecule/rhsCmpList.js#L454), [isTypeOn](../js/components/preview/molecule/rhsCmpList.js#L470), [removeSelectedType](../js/components/preview/molecule/rhsCmpList.js#L509), [addNewType](../js/components/preview/molecule/rhsCmpList.js#L537), [ucfirst](../js/components/preview/molecule/rhsCmpList.js#L602).
- [onButtonToggle](../js/components/preview/molecule/rhsCmpList.js#L606), [getSelectedMoleculesByType](../js/components/preview/molecule/rhsCmpList.js#L628), [getCompoundForId](../js/components/preview/molecule/rhsCmpList.js#L641), [getMoleculesToSelect](../js/components/preview/molecule/rhsCmpList.js#L645), [getMoleculesToDeselect](../js/components/preview/molecule/rhsCmpList.js#L653), [moveMolecule](../js/components/preview/molecule/rhsCmpList.js#L687), [resetIterator](../js/components/preview/molecule/rhsCmpList.js#L698), [getFirstItemForIterationStart](../js/components/preview/molecule/rhsCmpList.js#L702).
- [getNextItemForIteration](../js/components/preview/molecule/rhsCmpList.js#L737), [getPrevItemForIteration](../js/components/preview/molecule/rhsCmpList.js#L742), [handleClickOnDownArrow](../js/components/preview/molecule/rhsCmpList.js#L751), [handleClickOnUpArrow](../js/components/preview/molecule/rhsCmpList.js#L814), [selectAllDatasetMolecule](../js/components/preview/molecule/rhsCmpList.js#L874), [default](../js/components/preview/molecule/rhsCmpList.js#L1196).

**[js/components/preview/moleculeGroups/withLoadingMolGroupList.js](../js/components/preview/moleculeGroups/withLoadingMolGroupList.js)**

- [withLoadingMolGroupList](../js/components/preview/moleculeGroups/withLoadingMolGroupList.js#L13), [onCancel](../js/components/preview/moleculeGroups/withLoadingMolGroupList.js#L20).

**[js/components/preview/projectHistoryPanel/JobConfigurationDialog.js](../js/components/preview/projectHistoryPanel/JobConfigurationDialog.js)**

- [useStyles](../js/components/preview/projectHistoryPanel/JobConfigurationDialog.js#L35), [JobConfigurationDialog](../js/components/preview/projectHistoryPanel/JobConfigurationDialog.js#L154), [handleTooltipClose](../js/components/preview/projectHistoryPanel/JobConfigurationDialog.js#L163), [handleTooltipOpen](../js/components/preview/projectHistoryPanel/JobConfigurationDialog.js#L166), [getMoleculeTitle](../js/components/preview/projectHistoryPanel/JobConfigurationDialog.js#L193), [createSnapshot](../js/components/preview/projectHistoryPanel/JobConfigurationDialog.js#L211), [validate](../js/components/preview/projectHistoryPanel/JobConfigurationDialog.js#L247), [onSubmitForm](../js/components/preview/projectHistoryPanel/JobConfigurationDialog.js#L257).
- [getFilteredJob](../js/components/preview/projectHistoryPanel/JobConfigurationDialog.js#L402), [onClose](../js/components/preview/projectHistoryPanel/JobConfigurationDialog.js#L456).

**[js/components/preview/projectHistoryPanel/JobLauncherDialog.js](../js/components/preview/projectHistoryPanel/JobLauncherDialog.js)**

- [useStyles](../js/components/preview/projectHistoryPanel/JobLauncherDialog.js#L20), [JobLauncherDialog](../js/components/preview/projectHistoryPanel/JobLauncherDialog.js#L82), [resolveSelectedProtein](../js/components/preview/projectHistoryPanel/JobLauncherDialog.js#L120), [onSubmitForm](../js/components/preview/projectHistoryPanel/JobLauncherDialog.js#L129), [onClose](../js/components/preview/projectHistoryPanel/JobLauncherDialog.js#L184).

**[js/components/preview/projectHistoryPanel/JobPopup.js](../js/components/preview/projectHistoryPanel/JobPopup.js)**

- [useStyles](../js/components/preview/projectHistoryPanel/JobPopup.js#L11), [JobPopup](../js/components/preview/projectHistoryPanel/JobPopup.js#L52), [getStatus](../js/components/preview/projectHistoryPanel/JobPopup.js#L63).

**[js/components/preview/projectHistoryPanel/useJobSchema.js](../js/components/preview/projectHistoryPanel/useJobSchema.js)**

- [expandVars](../js/components/preview/projectHistoryPanel/useJobSchema.js#L7), [getCompileData](../js/components/preview/projectHistoryPanel/useJobSchema.js#L22), [getMoleculeEnumName](../js/components/preview/projectHistoryPanel/useJobSchema.js#L34), [prepareItem](../js/components/preview/projectHistoryPanel/useJobSchema.js#L41), [compileProperty](../js/components/preview/projectHistoryPanel/useJobSchema.js#L64), [useJobSchema](../js/components/preview/projectHistoryPanel/useJobSchema.js#L122), [recompileSchemaResult](../js/components/preview/projectHistoryPanel/useJobSchema.js#L129).

**[js/components/preview/projectHistoryPanel/utils.js](../js/components/preview/projectHistoryPanel/utils.js)**

- [isSquonkProjectAccessible](../js/components/preview/projectHistoryPanel/utils.js#L4), [extractRelativePath](../js/components/preview/projectHistoryPanel/utils.js#L8).

**[js/components/preview/summary/CmpdSummaryImage.js](../js/components/preview/summary/CmpdSummaryImage.js)**

- [CmpdSummaryImage](../js/components/preview/summary/CmpdSummaryImage.js#L13).

**[js/components/preview/summary/redux/dispatchAction.js](../js/components/preview/summary/redux/dispatchAction.js)**

- [fetchCompoundImage](../js/components/preview/summary/redux/dispatchAction.js#L17), [getAtomIndices](../js/components/preview/summary/redux/dispatchAction.js#L34), [reloadSummaryCompoundImage](../js/components/preview/summary/redux/dispatchAction.js#L58), [updateSummaryView](../js/components/preview/summary/redux/dispatchAction.js#L81), [convert_data_to_list](../js/components/preview/summary/redux/dispatchAction.js#L101), [download_file](../js/components/preview/summary/redux/dispatchAction.js#L131), [generate_smiles](../js/components/preview/summary/redux/dispatchAction.js#L140), [exportCsv](../js/components/preview/summary/redux/dispatchAction.js#L149).

**[js/components/preview/summary/summaryView.js](../js/components/preview/summary/summaryView.js)**

- [useStyles](../js/components/preview/summary/summaryView.js#L14), [SummaryView](../js/components/preview/summary/summaryView.js#L23).

**[js/components/preview/tags/details/newTagDetailRow.js](../js/components/preview/tags/details/newTagDetailRow.js)**

- [useStyles](../js/components/preview/tags/details/newTagDetailRow.js#L27), [NewTagDetailRow](../js/components/preview/tags/details/newTagDetailRow.js#L68), [resetTagToEditState](../js/components/preview/tags/details/newTagDetailRow.js#L107), [onCategoryForNewTagChange](../js/components/preview/tags/details/newTagDetailRow.js#L115), [onNameForNewTagChange](../js/components/preview/tags/details/newTagDetailRow.js#L126), [createTag](../js/components/preview/tags/details/newTagDetailRow.js#L130), [updateTag](../js/components/preview/tags/details/newTagDetailRow.js#L166), [cancelTag](../js/components/preview/tags/details/newTagDetailRow.js#L200).
- [deleteTag](../js/components/preview/tags/details/newTagDetailRow.js#L204), [CreateButton](../js/components/preview/tags/details/newTagDetailRow.js#L226).

**[js/components/preview/tags/modal/tagAddModal.js](../js/components/preview/tags/modal/tagAddModal.js)**

- [useStyles](../js/components/preview/tags/modal/tagAddModal.js#L16), [TagAddModal](../js/components/preview/tags/modal/tagAddModal.js#L36), [handleCloseModal](../js/components/preview/tags/modal/tagAddModal.js#L45), [handleTagChange](../js/components/preview/tags/modal/tagAddModal.js#L49), [handleTagNewChange](../js/components/preview/tags/modal/tagAddModal.js#L57).

**[js/components/preview/tags/redux/tempData.js](../js/components/preview/tags/redux/tempData.js)**

- [generateTags](../js/components/preview/tags/redux/tempData.js#L14).

**[js/components/preview/tags/withLoadingMolecules.js](../js/components/preview/tags/withLoadingMolecules.js)**

- [withLoadingMolecules](../js/components/preview/tags/withLoadingMolecules.js#L8).

**[js/components/projects/sortProjects/sortProjects.js](../js/components/projects/sortProjects/sortProjects.js)**

- [compareNameAsc](../js/components/projects/sortProjects/sortProjects.js#L1), [compareNameDesc](../js/components/projects/sortProjects/sortProjects.js#L11), [compareTargetAsc](../js/components/projects/sortProjects/sortProjects.js#L21), [compareTargetDesc](../js/components/projects/sortProjects/sortProjects.js#L31), [compareDescriptionAsc](../js/components/projects/sortProjects/sortProjects.js#L41), [compareDescriptionDesc](../js/components/projects/sortProjects/sortProjects.js#L51), [compareTargetAccessStringAsc](../js/components/projects/sortProjects/sortProjects.js#L61), [compareTargetAccessStringDesc](../js/components/projects/sortProjects/sortProjects.js#L73).
- [compareTagsAsc](../js/components/projects/sortProjects/sortProjects.js#L85), [compareTagsDesc](../js/components/projects/sortProjects/sortProjects.js#L95), [compareAuthorityAsc](../js/components/projects/sortProjects/sortProjects.js#L105), [compareAuthorityDesc](../js/components/projects/sortProjects/sortProjects.js#L117), [compareCreatedAtDateAsc](../js/components/projects/sortProjects/sortProjects.js#L129), [compareCreatedAtDateDesc](../js/components/projects/sortProjects/sortProjects.js#L139).

**[js/components/target/editTargetDialog.js](../js/components/target/editTargetDialog.js)**

- [useStyles](../js/components/target/editTargetDialog.js#L14), [EditTargetDialog](../js/components/target/editTargetDialog.js#L74), [onClose](../js/components/target/editTargetDialog.js#L81), [validate](../js/components/target/editTargetDialog.js#L86), [onSubmitForm](../js/components/target/editTargetDialog.js#L96).

**[js/components/userFeedback/githubApi.js](../js/components/userFeedback/githubApi.js)**

- [getIssuesLink](../js/components/userFeedback/githubApi.js#L14), [getContentLink](../js/components/userFeedback/githubApi.js#L17), [getAssetLink](../js/components/userFeedback/githubApi.js#L20), [getHeaders](../js/components/userFeedback/githubApi.js#L24), [uploadFile](../js/components/userFeedback/githubApi.js#L33), [createIssue](../js/components/userFeedback/githubApi.js#L64).

**[js/components/userFeedback/redux/actions.js](../js/components/userFeedback/redux/actions.js)**

- [resetForm](../js/components/userFeedback/redux/actions.js#L3), [setIsOpenForm](../js/components/userFeedback/redux/actions.js#L5), [setName](../js/components/userFeedback/redux/actions.js#L7), [setEmail](../js/components/userFeedback/redux/actions.js#L8), [setTitle](../js/components/userFeedback/redux/actions.js#L9), [setDescription](../js/components/userFeedback/redux/actions.js#L10), [setResponse](../js/components/userFeedback/redux/actions.js#L11), [setImageSource](../js/components/userFeedback/redux/actions.js#L12).

**[js/hooks/useGetJobDefinition.js](../js/hooks/useGetJobDefinition.js)**

- [getSchemaDefinition](../js/hooks/useGetJobDefinition.js#L5), [useGetJobDefinition](../js/hooks/useGetJobDefinition.js#L24), [getJobInputs](../js/hooks/useGetJobDefinition.js#L63).

**[js/utils/array.js](../js/utils/array.js)**

- [observationCompareFn](../js/utils/array.js#L1), [areArraysSame](../js/utils/array.js#L11), [areObjectsSame](../js/utils/array.js#L36).

**[js/utils/csv.js](../js/utils/csv.js)**

- [downloadRHSCSVExport](../js/utils/csv.js#L1), [generateCSVExportFromObject](../js/utils/csv.js#L13), [generateCSVRowFromObject](../js/utils/csv.js#L36), [generateCSVHeaderFromKeys](../js/utils/csv.js#L49), [getReferenceDataForHeader](../js/utils/csv.js#L62).

**[js/utils/effects.js](../js/utils/effects.js)**

- [usePrevious](../js/utils/effects.js#L4), [useEffectDebugger](../js/utils/effects.js#L12).

**[js/utils/genericDispatchActions.js](../js/utils/genericDispatchActions.js)**

- [getCompoundById](../js/utils/genericDispatchActions.js#L1).

**[js/utils/genericView.js](../js/utils/genericView.js)**

- [loadFromServer](../js/utils/genericView.js#L3).

**[js/utils/merge.js](../js/utils/merge.js)**

- [deepMerge](../js/utils/merge.js#L1).

**[js/utils/script_utils.js](../js/utils/script_utils.js)**

- [DockingScripts](../js/utils/script_utils.js#L4), [getDuckYaml](../js/utils/script_utils.js#L5), [getYankYaml](../js/utils/script_utils.js#L28), [getPrmFile](../js/utils/script_utils.js#L36), [getDockingScript](../js/utils/script_utils.js#L67).

</details>

## Unused functions in other files

Names link to the declaration. **No reader** means the binding has no executable consumer outside its own definition after resolving local names, aliases, JSX, imports and re-exports. **Only unused callers** means every reader belongs to a disconnected file or another unused binding. A Redux action creator entry concerns that function alone. Its action type, reducer branch and serialized state may have independent consumers.

### Datasets

**[js/components/datasets/helpers.js](../js/components/datasets/helpers.js)**

- Only unused callers — [sortMoleculesByDragDropState](../js/components/datasets/helpers.js#L10).

**[js/components/datasets/redux/actions.js](../js/components/datasets/redux/actions.js)**

- No reader — [removeMoleculeList](../js/components/datasets/redux/actions.js#L22), [replaceAllMoleculeLists](../js/components/datasets/redux/actions.js#L40), [setDatasetFilter](../js/components/datasets/redux/actions.js#L55), [setFilterDialogOpen](../js/components/datasets/redux/actions.js#L60), [setLigandList](../js/components/datasets/redux/actions.js#L75), [setProteinList](../js/components/datasets/redux/actions.js#L105), [setComplexList](../js/components/datasets/redux/actions.js#L135), [setSurfaceList](../js/components/datasets/redux/actions.js#L165).
- No reader — [setInspirationDialogOpenedForSelectedCompounds](../js/components/datasets/redux/actions.js#L224), [appendInspirationList](../js/components/datasets/redux/actions.js#L229), [removeFromInspirationList](../js/components/datasets/redux/actions.js#L238), [setInspirationFragmentList](../js/components/datasets/redux/actions.js#L248), [removeFromInspirationFragmentList](../js/components/datasets/redux/actions.js#L253), [removeFromScoreDatasetMap](../js/components/datasets/redux/actions.js#L263), [appendToScoreCompoundMap](../js/components/datasets/redux/actions.js#L273), [removeFromScoreCompoundMap](../js/components/datasets/redux/actions.js#L278).
- No reader — [removeFromFilterShowedScoreProperties](../js/components/datasets/redux/actions.js#L295), [removeFromInspirationMoleculeDataList](../js/components/datasets/redux/actions.js#L336), [setFilterWithInspirations](../js/components/datasets/redux/actions.js#L363), [appendColorToAllCompoundsOfDataset](../js/components/datasets/redux/actions.js#L446), [removeColorFromAllCompoundsOfDataset](../js/components/datasets/redux/actions.js#L451), [reloadDatasetsReducer](../js/components/datasets/redux/actions.js#L466), [setArrowUpDown](../js/components/datasets/redux/actions.js#L526), [resetDatasetsStateOnSnapshotChange](../js/components/datasets/redux/actions.js#L562).
- No reader — [resetDatasetScrolledMap](../js/components/datasets/redux/actions.js#L576), [setSelectedCompoundsList](../js/components/datasets/redux/actions.js#L612), [setExpandCompoundSets](../js/components/datasets/redux/actions.js#L622), [setUpdatedDatasets](../js/components/datasets/redux/actions.js#L627), [setToBeDisplayedListForDataset](../js/components/datasets/redux/actions.js#L632), [setToBeDisplayedLists](../js/components/datasets/redux/actions.js#L664).
- Only unused callers — [addDataset](../js/components/datasets/redux/actions.js#L3), [setTabValue](../js/components/datasets/redux/actions.js#L35), [setFilterSettings](../js/components/datasets/redux/actions.js#L45), [setFilterProperties](../js/components/datasets/redux/actions.js#L50), [setDatasetIterator](../js/components/datasets/redux/actions.js#L65), [setSelectedCompoundsIterator](../js/components/datasets/redux/actions.js#L70), [setInspirationList](../js/components/datasets/redux/actions.js#L193), [setInspirationDialogAction](../js/components/datasets/redux/actions.js#L203).
- Only unused callers — [appendToScoreDatasetMap](../js/components/datasets/redux/actions.js#L258), [appendToScoreCompoundMapByScoreCategory](../js/components/datasets/redux/actions.js#L268), [clearScoreCompoundMap](../js/components/datasets/redux/actions.js#L283), [setFilterShowedScoreProperties](../js/components/datasets/redux/actions.js#L290), [setSearchStringOfCompoundSet](../js/components/datasets/redux/actions.js#L300), [setIsLoadingInspirationListOfMolecules](../js/components/datasets/redux/actions.js#L306), [setInspirationMoleculeDataList](../js/components/datasets/redux/actions.js#L311), [setAllInspirationMoleculeDataList](../js/components/datasets/redux/actions.js#L321).
- Only unused callers — [appendToInspirationMoleculeDataList](../js/components/datasets/redux/actions.js#L326), [appendToAllInspirationMoleculeDataList](../js/components/datasets/redux/actions.js#L331), [setIsOpenInspirationDialog](../js/components/datasets/redux/actions.js#L341), [setCrossReferenceCompoundName](../js/components/datasets/redux/actions.js#L353), [setIsLoadingCrossReferenceScores](../js/components/datasets/redux/actions.js#L358), [setCompoundToSelectedCompoundsByDataset](../js/components/datasets/redux/actions.js#L368), [setSelectAllButtonForDataset](../js/components/datasets/redux/actions.js#L373), [appendCompoundToSelectedCompoundsByDataset](../js/components/datasets/redux/actions.js#L378).
- Only unused callers — [removeCompoundFromSelectedCompoundsByDataset](../js/components/datasets/redux/actions.js#L389), [appendMoleculeToCompoundsOfDatasetToBuy](../js/components/datasets/redux/actions.js#L400), [removeMoleculeFromCompoundsOfDatasetToBuy](../js/components/datasets/redux/actions.js#L411), [appendCompoundColorOfDataset](../js/components/datasets/redux/actions.js#L422), [removeCompoundColorOfDataset](../js/components/datasets/redux/actions.js#L434), [appendColorToSelectedColorFilter](../js/components/datasets/redux/actions.js#L456), [removeColorFromSelectedColorFilter](../js/components/datasets/redux/actions.js#L461), [setSelectedAll](../js/components/datasets/redux/actions.js#L484).
- Only unused callers — [setDeselectedAll](../js/components/datasets/redux/actions.js#L495), [setSelectedAllByType](../js/components/datasets/redux/actions.js#L506), [setDeselectedAllByType](../js/components/datasets/redux/actions.js#L516), [setDragDropState](../js/components/datasets/redux/actions.js#L537), [dragDropStarted](../js/components/datasets/redux/actions.js#L542), [dragDropFinished](../js/components/datasets/redux/actions.js#L547), [disableDatasetMoleculeNglControlButton](../js/components/datasets/redux/actions.js#L552), [enableDatasetMoleculeNglControlButton](../js/components/datasets/redux/actions.js#L557).
- Only unused callers — [setDatasetScrolled](../js/components/datasets/redux/actions.js#L566), [setSelectedDatasetScrolled](../js/components/datasets/redux/actions.js#L571), [removeDataset](../js/components/datasets/redux/actions.js#L580), [setIsOpenLockVisibleCompoundsDialogGlobal](../js/components/datasets/redux/actions.js#L587), [setIsOpenLockVisibleCompoundsDialogLocal](../js/components/datasets/redux/actions.js#L592), [setCmpForLocalLockVisibleCompoundsDialog](../js/components/datasets/redux/actions.js#L597), [setAskLockCompoundsQuestion](../js/components/datasets/redux/actions.js#L602), [setEditedColorGroup](../js/components/datasets/redux/actions.js#L607).
- Only unused callers — [setAskLockSelectedCompoundsQuestion](../js/components/datasets/redux/actions.js#L617).

**[js/components/datasets/redux/constants.js](../js/components/datasets/redux/constants.js)**

- No reader — [createFilterSettingsObject](../js/components/datasets/redux/constants.js#L138).

**[js/components/datasets/redux/dispatchActions.js](../js/components/datasets/redux/dispatchActions.js)**

- No reader — [initializeDatasetFilter](../js/components/datasets/redux/dispatchActions.js#L87), [loadNewDatasetsAndCompounds](../js/components/datasets/redux/dispatchActions.js#L292), [loadMoleculesOfDataSet](../js/components/datasets/redux/dispatchActions.js#L298), [selectScoreProperty](../js/components/datasets/redux/dispatchActions.js#L368), [loadInspirationMoleculesDataList](../js/components/datasets/redux/dispatchActions.js#L403), [clearDatasetSettings](../js/components/datasets/redux/dispatchActions.js#L435), [autoHideDatasetDialogsOnScroll](../js/components/datasets/redux/dispatchActions.js#L464), [mergeCompoundIdsList](../js/components/datasets/redux/dispatchActions.js#L807).
- No reader — [moveSelectedInspirations](../js/components/datasets/redux/dispatchActions.js#L1231), [getDatasetMoleculeID](../js/components/datasets/redux/dispatchActions.js#L1404), [deleteDataset](../js/components/datasets/redux/dispatchActions.js#L1480), [getCurrentSelectedCompoundIterator](../js/components/datasets/redux/dispatchActions.js#L1540).
- Only unused callers — [addDatasetHitProtein](../js/components/datasets/redux/dispatchActions.js#L104), [removeDatasetHitProtein](../js/components/datasets/redux/dispatchActions.js#L124), [addDatasetComplex](../js/components/datasets/redux/dispatchActions.js#L135), [removeDatasetComplex](../js/components/datasets/redux/dispatchActions.js#L155), [addDatasetSurface](../js/components/datasets/redux/dispatchActions.js#L166), [removeDatasetSurface](../js/components/datasets/redux/dispatchActions.js#L185), [addDatasetLigand](../js/components/datasets/redux/dispatchActions.js#L196), [removeDatasetLigand](../js/components/datasets/redux/dispatchActions.js#L216).
- Only unused callers — [loadNewDataSets](../js/components/datasets/redux/dispatchActions.js#L247), [loadCompoundNumericalScoreList](../js/components/datasets/redux/dispatchActions.js#L315), [loadCompoundTextScoreList](../js/components/datasets/redux/dispatchActions.js#L336), [clearAllInspirationsOfDataset](../js/components/datasets/redux/dispatchActions.js#L423), [clearInspirationsOfDataset](../js/components/datasets/redux/dispatchActions.js#L428), [clickOnInspirations](../js/components/datasets/redux/dispatchActions.js#L445), [resetCrossReferenceDialog](../js/components/datasets/redux/dispatchActions.js#L451), [loadScoresOfCrossReferenceCompounds](../js/components/datasets/redux/dispatchActions.js#L457).
- Only unused callers — [getObservationForLHSReference](../js/components/datasets/redux/dispatchActions.js#L511), [getRHSCmpReferencingLHSObservation](../js/components/datasets/redux/dispatchActions.js#L523), [clearCompoundView](../js/components/datasets/redux/dispatchActions.js#L547), [removeSelectedDatasetMolecules](../js/components/datasets/redux/dispatchActions.js#L600), [flattenInspirationsList](../js/components/datasets/redux/dispatchActions.js#L685), [removeSelectedTypesOfDatasetInspirations](../js/components/datasets/redux/dispatchActions.js#L719), [moveSelectedDatasetMoleculeInspirationsSettings](../js/components/datasets/redux/dispatchActions.js#L734), [lockSelectedCompounds](../js/components/datasets/redux/dispatchActions.js#L767).
- Only unused callers — [lockCompounds](../js/components/datasets/redux/dispatchActions.js#L788), [isCompoundLocked](../js/components/datasets/redux/dispatchActions.js#L817), [getAllVisibleButNotLockedSelectedCompounds](../js/components/datasets/redux/dispatchActions.js#L823), [isCompoundVisible](../js/components/datasets/redux/dispatchActions.js#L850), [getAllVisibleButNotLockedCompounds](../js/components/datasets/redux/dispatchActions.js#L875), [isDatasetCompoundLocked](../js/components/datasets/redux/dispatchActions.js#L908), [getFirstUnlockedCompoundAfter](../js/components/datasets/redux/dispatchActions.js#L917), [getFirstUnlockedSelectedCompoundAfter](../js/components/datasets/redux/dispatchActions.js#L930).
- Only unused callers — [getFirstUnlockedSelectedCompoundBefore](../js/components/datasets/redux/dispatchActions.js#L953), [getFirstUnlockedCompoundBefore](../js/components/datasets/redux/dispatchActions.js#L976), [moveSelectedDatasetMoleculeUpDown](../js/components/datasets/redux/dispatchActions.js#L991), [moveDatasetMoleculeUpDown](../js/components/datasets/redux/dispatchActions.js#L1046), [getInspirationsForMol](../js/components/datasets/redux/dispatchActions.js#L1076), [moveMoleculeInspirationsSettings](../js/components/datasets/redux/dispatchActions.js#L1090), [moveInspirations](../js/components/datasets/redux/dispatchActions.js#L1142), [moveSelectedMoleculeSettings](../js/components/datasets/redux/dispatchActions.js#L1321).
- Only unused callers — [dragDropMoleculeStarted](../js/components/datasets/redux/dispatchActions.js#L1406), [dragDropMoleculeInProgress](../js/components/datasets/redux/dispatchActions.js#L1415), [dragDropMoleculeFinished](../js/components/datasets/redux/dispatchActions.js#L1427), [moveDatasetMolecule](../js/components/datasets/redux/dispatchActions.js#L1436), [withDisabledDatasetMoleculeNglControlButton](../js/components/datasets/redux/dispatchActions.js#L1441), [withDisabledDatasetMoleculesNglControlButtons](../js/components/datasets/redux/dispatchActions.js#L1452), [getCurrentDatasetIterator](../js/components/datasets/redux/dispatchActions.js#L1528), [resetDatasetIterator](../js/components/datasets/redux/dispatchActions.js#L1549).
- Only unused callers — [resetSelectedCompoundIterator](../js/components/datasets/redux/dispatchActions.js#L1553).

**[js/components/datasets/redux/selectors.js](../js/components/datasets/redux/selectors.js)**

- No reader — [filteredScoreProperties](../js/components/datasets/redux/selectors.js#L22), [getLHSVisibleListsForRHS](../js/components/datasets/redux/selectors.js#L472).
- Only unused callers — [moleculeLists](../js/components/datasets/redux/selectors.js#L7), [scoreCompoundMap](../js/components/datasets/redux/selectors.js#L8), [scoreDatasetMap](../js/components/datasets/redux/selectors.js#L9), [filterDatasetMap](../js/components/datasets/redux/selectors.js#L10), [filterPropertiesDatasetMap](../js/components/datasets/redux/selectors.js#L11), [filterWithInspirations](../js/components/datasets/redux/selectors.js#L12), [compoundsToBuyDatasetMap](../js/components/datasets/redux/selectors.js#L13), [crossReferenceCompoundName](../js/components/datasets/redux/selectors.js#L14).
- Only unused callers — [selectedVectorCompounds](../js/components/datasets/redux/selectors.js#L24), [listOfCompoundColors](../js/components/datasets/redux/selectors.js#L26), [getInitialDatasetFilterSettings](../js/components/datasets/redux/selectors.js#L44), [getInitialDatasetFilterProperties](../js/components/datasets/redux/selectors.js#L63), [isAnyInspirationTurnedOnByType](../js/components/datasets/redux/selectors.js#L175), [isAnyInspirationTurnedOnDensity](../js/components/datasets/redux/selectors.js#L187), [getFilteredDatasetMoleculeList](../js/components/datasets/redux/selectors.js#L198), [getMoleculesObjectIDListOfCompoundsToBuy](../js/components/datasets/redux/selectors.js#L327).
- Only unused callers — [getCrossReferenceCompoundListByCompoundName](../js/components/datasets/redux/selectors.js#L370), [getListOfSelectedLigandOfAllDatasets](../js/components/datasets/redux/selectors.js#L388), [getListOfSelectedProteinOfAllDatasets](../js/components/datasets/redux/selectors.js#L401), [getListOfSelectedComplexOfAllDatasets](../js/components/datasets/redux/selectors.js#L414), [getListOfSelectedSurfaceOfAllDatasets](../js/components/datasets/redux/selectors.js#L427), [getJoinedMoleculeLists](../js/components/datasets/redux/selectors.js#L440).

### Preview

**[js/components/preview/compounds/redux/actions.js](../js/components/preview/compounds/redux/actions.js)**

- No reader — [updateCurrentCompound](../js/components/preview/compounds/redux/actions.js#L33), [setShowedCompoundList](../js/components/preview/compounds/redux/actions.js#L70).
- Only unused callers — [setCurrentPage](../js/components/preview/compounds/redux/actions.js#L8), [setCompoundClasses](../js/components/preview/compounds/redux/actions.js#L42), [setCurrentCompoundClass](../js/components/preview/compounds/redux/actions.js#L55), [setHighlightedCompoundId](../js/components/preview/compounds/redux/actions.js#L64), [setConfiguration](../js/components/preview/compounds/redux/actions.js#L66), [resetConfiguration](../js/components/preview/compounds/redux/actions.js#L68), [addShowedCompoundToList](../js/components/preview/compounds/redux/actions.js#L75), [removeShowedCompoundFromList](../js/components/preview/compounds/redux/actions.js#L81).
- Only unused callers — [addSelectedCompoundClass](../js/components/preview/compounds/redux/actions.js#L87), [removeSelectedCompoundClass](../js/components/preview/compounds/redux/actions.js#L92), [resetSelectedCompoundClass](../js/components/preview/compounds/redux/actions.js#L97), [setSelectedCompounds](../js/components/preview/compounds/redux/actions.js#L106).

**[js/components/preview/compounds/redux/dispatchActions.js](../js/components/preview/compounds/redux/dispatchActions.js)**

- No reader — [onClickFilterClassCheckBox](../js/components/preview/compounds/redux/dispatchActions.js#L156), [onClickFilterClass](../js/components/preview/compounds/redux/dispatchActions.js#L160), [onKeyDownFilterClass](../js/components/preview/compounds/redux/dispatchActions.js#L164), [handleBuyList](../js/components/preview/compounds/redux/dispatchActions.js#L378), [handleBuyListAll](../js/components/preview/compounds/redux/dispatchActions.js#L403), [handleShowVectorCompound](../js/components/preview/compounds/redux/dispatchActions.js#L411).
- Only unused callers — [selectAllCompounds](../js/components/preview/compounds/redux/dispatchActions.js#L44), [onChangeCompoundClassValue](../js/components/preview/compounds/redux/dispatchActions.js#L88), [onKeyDownCompoundClass](../js/components/preview/compounds/redux/dispatchActions.js#L105), [onStartEditColorClassName](../js/components/preview/compounds/redux/dispatchActions.js#L115), [onChangeCompoundClassCheckbox](../js/components/preview/compounds/redux/dispatchActions.js#L126), [onClickCompoundClass](../js/components/preview/compounds/redux/dispatchActions.js#L138), [handleColorOfFilter](../js/components/preview/compounds/redux/dispatchActions.js#L146), [loadNextPageOfCompounds](../js/components/preview/compounds/redux/dispatchActions.js#L170).
- Only unused callers — [showCompoundNglView](../js/components/preview/compounds/redux/dispatchActions.js#L175), [clearAllSelectedCompounds](../js/components/preview/compounds/redux/dispatchActions.js#L240), [clearCompounds](../js/components/preview/compounds/redux/dispatchActions.js#L247), [deselectVectorCompound](../js/components/preview/compounds/redux/dispatchActions.js#L309), [showHideLigand](../js/components/preview/compounds/redux/dispatchActions.js#L324), [handleClickOnCompound](../js/components/preview/compounds/redux/dispatchActions.js#L337), [loadCompoundImageData](../js/components/preview/compounds/redux/dispatchActions.js#L421).

**[js/components/preview/molecule/moleculeListSortFilterDialog.js](../js/components/preview/molecule/moleculeListSortFilterDialog.js)**

- No reader — [getFilteredMoleculesCount](../js/components/preview/molecule/moleculeListSortFilterDialog.js#L4), [getAttrDefinition](../js/components/preview/molecule/moleculeListSortFilterDialog.js#L24).

**[js/components/preview/molecule/moleculeView/moleculeView.js](../js/components/preview/molecule/moleculeView/moleculeView.js)**

- No reader — [getDataForTagsTooltip](../js/components/preview/molecule/moleculeView/moleculeView.js#L668), [scrollToElement](../js/components/preview/molecule/moleculeView/moleculeView.js#L1316).

**[js/components/preview/molecule/moleculeView/qualityStatus/QualityStatusModal.js](../js/components/preview/molecule/moleculeView/qualityStatus/QualityStatusModal.js)**

- No reader — [getPeerReviews](../js/components/preview/molecule/moleculeView/qualityStatus/QualityStatusModal.js#L74).

**[js/components/preview/molecule/molecules_helpers.js](../js/components/preview/molecule/molecules_helpers.js)**

- No reader — [generateMolecule](../js/components/preview/molecule/molecules_helpers.js#L4), [generateComplex](../js/components/preview/molecule/molecules_helpers.js#L19), [getTotalCountOfCompounds](../js/components/preview/molecule/molecules_helpers.js#L52).

**[js/components/preview/molecule/redux/actions.js](../js/components/preview/molecule/redux/actions.js)**

- No reader — [addProteindDataToCache](../js/components/preview/molecule/redux/actions.js#L18).

**[js/components/preview/molecule/redux/dispatchActions.js](../js/components/preview/molecule/redux/dispatchActions.js)**

- No reader — [autoHideTagEditorDialogsOnScroll](../js/components/preview/molecule/redux/dispatchActions.js#L110), [removeInformation](../js/components/preview/molecule/redux/dispatchActions.js#L527), [getFirstTag](../js/components/preview/molecule/redux/dispatchActions.js#L564), [getFirstMoleculeForTag](../js/components/preview/molecule/redux/dispatchActions.js#L646), [getFirstMolecule](../js/components/preview/molecule/redux/dispatchActions.js#L660), [getMolImage](../js/components/preview/molecule/redux/dispatchActions.js#L1002), [moveMoleculeUpDown](../js/components/preview/molecule/redux/dispatchActions.js#L1153).
- Only unused callers — [addDensityCustomView](../js/components/preview/molecule/redux/dispatchActions.js#L309), [setDensityCustom](../js/components/preview/molecule/redux/dispatchActions.js#L344), [getSiteCategoryId](../js/components/preview/molecule/redux/dispatchActions.js#L670), [hideAllSelectedMolecules](../js/components/preview/molecule/redux/dispatchActions.js#L692), [moveSelectedMolSettings](../js/components/preview/molecule/redux/dispatchActions.js#L782), [loadMolImage](../js/components/preview/molecule/redux/dispatchActions.js#L1120), [onCancel](../js/components/preview/molecule/redux/dispatchActions.js#L1136).

**[js/components/preview/moleculeGroups/redux/dispatchActions.js](../js/components/preview/moleculeGroups/redux/dispatchActions.js)**

- No reader — [saveMoleculeGroupsToNglViewWithoutProject](../js/components/preview/moleculeGroups/redux/dispatchActions.js#L39), [selectFirstMolGroup](../js/components/preview/moleculeGroups/redux/dispatchActions.js#L73), [loadMoleculeGroupsOfTarget](../js/components/preview/moleculeGroups/redux/dispatchActions.js#L109), [clearMoleculeGroupSelection](../js/components/preview/moleculeGroups/redux/dispatchActions.js#L132), [restoreSnapshotActions](../js/components/preview/moleculeGroups/redux/dispatchActions.js#L171), [onSelectMoleculeGroup](../js/components/preview/moleculeGroups/redux/dispatchActions.js#L213).
- Only unused callers — [saveMoleculeGroupsToNglView](../js/components/preview/moleculeGroups/redux/dispatchActions.js#L28), [selectMoleculeGroup](../js/components/preview/moleculeGroups/redux/dispatchActions.js#L47), [loadMoleculeGroups](../js/components/preview/moleculeGroups/redux/dispatchActions.js#L80), [onDeselectMoleculeGroup](../js/components/preview/moleculeGroups/redux/dispatchActions.js#L176).

**[js/components/preview/redux/dispatchActions.js](../js/components/preview/redux/dispatchActions.js)**

- No reader — [loadProteinOfRestoringActions](../js/components/preview/redux/dispatchActions.js#L111), [unmountPreviewComponent](../js/components/preview/redux/dispatchActions.js#L135), [resetReducersForRestoringActions](../js/components/preview/redux/dispatchActions.js#L154).
- Only unused callers — [resetReducersBetweenSnapshots](../js/components/preview/redux/dispatchActions.js#L160), [switchBetweenSnapshots](../js/components/preview/redux/dispatchActions.js#L174), [getSquonkProject](../js/components/preview/redux/dispatchActions.js#L183).

**[js/components/preview/review/reviewQualityStatus.js](../js/components/preview/review/reviewQualityStatus.js)**

- No reader — [getReviewMainStatus](../js/components/preview/review/reviewQualityStatus.js#L5).

**[js/components/preview/summary/redux/actions.js](../js/components/preview/summary/redux/actions.js)**

- Only unused callers — [setOldUrl](../js/components/preview/summary/redux/actions.js#L3), [setCompoundImage](../js/components/preview/summary/redux/actions.js#L5), [resetCompoundImage](../js/components/preview/summary/redux/actions.js#L7), [setIsLoadingCompoundImage](../js/components/preview/summary/redux/actions.js#L9), [setCountOfPicked](../js/components/preview/summary/redux/actions.js#L12), [setCountOfExploredVectors](../js/components/preview/summary/redux/actions.js#L13), [setCountOfExploredSeries](../js/components/preview/summary/redux/actions.js#L14), [setEstimatedCost](../js/components/preview/summary/redux/actions.js#L15).
- Only unused callers — [setSelectedInteraction](../js/components/preview/summary/redux/actions.js#L16).

**[js/components/preview/tags/api/tagsApi.js](../js/components/preview/tags/api/tagsApi.js)**

- No reader — [getCanonSites](../js/components/preview/tags/api/tagsApi.js#L64), [getCanonConformSites](../js/components/preview/tags/api/tagsApi.js#L72), [getTagMolecules](../js/components/preview/tags/api/tagsApi.js#L88).

**[js/components/preview/tags/details/tagDetailRow.js](../js/components/preview/tags/details/tagDetailRow.js)**

- No reader — [handleEditTag](../js/components/preview/tags/details/tagDetailRow.js#L135).

**[js/components/preview/tags/redux/dispatchActions.js](../js/components/preview/tags/redux/dispatchActions.js)**

- No reader — [selectAllTags](../js/components/preview/tags/redux/dispatchActions.js#L80), [clearAllTags](../js/components/preview/tags/redux/dispatchActions.js#L86), [editTag](../js/components/preview/tags/redux/dispatchActions.js#L92), [clearTagSelection](../js/components/preview/tags/redux/dispatchActions.js#L113), [storeData](../js/components/preview/tags/redux/dispatchActions.js#L136), [selectTag](../js/components/preview/tags/redux/dispatchActions.js#L190), [unselectTag](../js/components/preview/tags/redux/dispatchActions.js#L198).
- Only unused callers — [addTag](../js/components/preview/tags/redux/dispatchActions.js#L101), [clearSelectionState](../js/components/preview/tags/redux/dispatchActions.js#L118).

**[js/components/preview/viewerControls/redux/actions.js](../js/components/preview/viewerControls/redux/actions.js)**

- Only unused callers — [resetViewerControlsState](../js/components/preview/viewerControls/redux/actions.js#L9).

### Projects, snapshots, targets and utilities

**[js/components/helpers/globalStore.js](../js/components/helpers/globalStore.js)**

- No reader — [getStore](../js/components/helpers/globalStore.js#L6).

**[js/components/projects/redux/actions.js](../js/components/projects/redux/actions.js)**

- No reader — [setDefaultFilter](../js/components/projects/redux/actions.js#L3), [setCurrentProjectProperty](../js/components/projects/redux/actions.js#L13), [resetProjectState](../js/components/projects/redux/actions.js#L18), [setCurrentSnapshotProperty](../js/components/projects/redux/actions.js#L27), [setListOfFilteredProjects](../js/components/projects/redux/actions.js#L45), [setListOfFilteredProjectsByDate](../js/components/projects/redux/actions.js#L50), [setSnapshotJobList](../js/components/projects/redux/actions.js#L60), [setSearchName](../js/components/projects/redux/actions.js#L96).
- No reader — [setSearchTarget](../js/components/projects/redux/actions.js#L103), [setSearchTargetAccessString](../js/components/projects/redux/actions.js#L110), [setSearchDescription](../js/components/projects/redux/actions.js#L117), [setSearchAuthority](../js/components/projects/redux/actions.js#L124), [setSearchDateFrom](../js/components/projects/redux/actions.js#L130), [setSearchDateTo](../js/components/projects/redux/actions.js#L137).
- Only unused callers — [resetLoadedSnapshots](../js/components/projects/redux/actions.js#L43), [setCurrentSnapshotList](../js/components/projects/redux/actions.js#L55), [setJobConfigurationDialogOpen](../js/components/projects/redux/actions.js#L65), [setJobLauncherDialogOpen](../js/components/projects/redux/actions.js#L70), [setJobLauncherData](../js/components/projects/redux/actions.js#L75), [setJobLauncherSquonkUrl](../js/components/projects/redux/actions.js#L80), [setJobList](../js/components/projects/redux/actions.js#L85), [refreshJobsData](../js/components/projects/redux/actions.js#L90).

**[js/components/projects/redux/dispatchActions.js](../js/components/projects/redux/dispatchActions.js)**

- No reader — [loadCurrentSnapshotByID](../js/components/projects/redux/dispatchActions.js#L134), [createProjectDiscoursePost](../js/components/projects/redux/dispatchActions.js#L238), [createProject](../js/components/projects/redux/dispatchActions.js#L245).
- Only unused callers — [removeSnapshotByID](../js/components/projects/redux/dispatchActions.js#L18), [removeChildren](../js/components/projects/redux/dispatchActions.js#L30), [parseSnapshotAttributes](../js/components/projects/redux/dispatchActions.js#L196), [getSnapshotAttributesByID](../js/components/projects/redux/dispatchActions.js#L207), [populateChildren](../js/components/projects/redux/dispatchActions.js#L232), [jobFileTransfer](../js/components/projects/redux/dispatchActions.js#L267), [jobRequest](../js/components/projects/redux/dispatchActions.js#L275), [getJobConfigurationsFromServer](../js/components/projects/redux/dispatchActions.js#L283).
- Only unused callers — [preprocessJobConfig](../js/components/projects/redux/dispatchActions.js#L320), [removePropDeep](../js/components/projects/redux/dispatchActions.js#L326), [getJobConfigFromServer](../js/components/projects/redux/dispatchActions.js#L338), [getJobOverrides](../js/components/projects/redux/dispatchActions.js#L351).

**[js/components/snapshot/downloadPdb.js](../js/components/snapshot/downloadPdb.js)**

- No reader — [handlePdbDownload](../js/components/snapshot/downloadPdb.js#L24).

**[js/components/snapshot/helpers.js](../js/components/snapshot/helpers.js)**

- No reader — [generateBondColorMap](../js/components/snapshot/helpers.js#L9), [generateObjectList](../js/components/snapshot/helpers.js#L38).
- Only unused callers — [generateArrowObject](../js/components/snapshot/helpers.js#L20), [generateCylinderObject](../js/components/snapshot/helpers.js#L29).

**[js/components/snapshot/redux/actions.js](../js/components/snapshot/redux/actions.js)**

- No reader — [setIsLoadingListOfSnapshots](../js/components/snapshot/redux/actions.js#L29), [setSnapshotIsDirty](../js/components/snapshot/redux/actions.js#L69).

**[js/components/snapshot/redux/dispatchActions.js](../js/components/snapshot/redux/dispatchActions.js)**

- No reader — [isSnapshotModified](../js/components/snapshot/redux/dispatchActions.js#L777).

**[js/components/target/redux/actions.js](../js/components/target/redux/actions.js)**

- No reader — [setTargetDiscourseLinks](../js/components/target/redux/actions.js#L7), [setCurrentTargetLink](../js/components/target/redux/actions.js#L12), [setListOfFilteredTargets](../js/components/target/redux/actions.js#L24), [setListOfFilteredTargetsByDate](../js/components/target/redux/actions.js#L29), [setSortTargetDialogOpen](../js/components/target/redux/actions.js#L34), [setListOfTargets](../js/components/target/redux/actions.js#L39), [setDefaultFilter](../js/components/target/redux/actions.js#L44), [setSearchTarget](../js/components/target/redux/actions.js#L49).
- No reader — [setSearchNumberOfChains](../js/components/target/redux/actions.js#L61), [setSearchPrimaryChain](../js/components/target/redux/actions.js#L68), [setSearchUniprot](../js/components/target/redux/actions.js#L75), [setSearchRange](../js/components/target/redux/actions.js#L82), [setSearchProteinName](../js/components/target/redux/actions.js#L89), [setSearchGeneName](../js/components/target/redux/actions.js#L96), [setSearchSpecies](../js/components/target/redux/actions.js#L103), [setSearchDomain](../js/components/target/redux/actions.js#L110).
- No reader — [setSearchECNumber](../js/components/target/redux/actions.js#L117), [setSearchNHits](../js/components/target/redux/actions.js#L124), [setSearchDateLastEditFrom](../js/components/target/redux/actions.js#L131), [setSearchDateLastEditTo](../js/components/target/redux/actions.js#L138), [setSearchTargetAccessString](../js/components/target/redux/actions.js#L145), [setSearchInitDateFrom](../js/components/target/redux/actions.js#L152), [setSearchInitDateTo](../js/components/target/redux/actions.js#L159).

**[js/components/target/sortTargets/sortTargets.js](../js/components/target/sortTargets/sortTargets.js)**

- No reader — [compareIdAsc](../js/components/target/sortTargets/sortTargets.js#L1), [compareIdDesc](../js/components/target/sortTargets/sortTargets.js#L11), [compareNumberOfChainAsc](../js/components/target/sortTargets/sortTargets.js#L41), [compareNumberOfChainDesc](../js/components/target/sortTargets/sortTargets.js#L51), [comparePrimaryChainAsc](../js/components/target/sortTargets/sortTargets.js#L61), [comparePrimaryChainDesc](../js/components/target/sortTargets/sortTargets.js#L71), [compareUniprotAsc](../js/components/target/sortTargets/sortTargets.js#L81), [compareUniprotDesc](../js/components/target/sortTargets/sortTargets.js#L91).
- No reader — [compareRangeAsc](../js/components/target/sortTargets/sortTargets.js#L101), [compareRangeDesc](../js/components/target/sortTargets/sortTargets.js#L111), [compareProteinNameAsc](../js/components/target/sortTargets/sortTargets.js#L121), [compareProteinNameDesc](../js/components/target/sortTargets/sortTargets.js#L131), [compareGeneNameAsc](../js/components/target/sortTargets/sortTargets.js#L141), [compareGeneNameDesc](../js/components/target/sortTargets/sortTargets.js#L151), [compareSpeciesIdAsc](../js/components/target/sortTargets/sortTargets.js#L161), [compareSpeciesIdDesc](../js/components/target/sortTargets/sortTargets.js#L171).
- No reader — [compareSpeciesAsc](../js/components/target/sortTargets/sortTargets.js#L181), [compareSpeciesDesc](../js/components/target/sortTargets/sortTargets.js#L191), [compareDomainAsc](../js/components/target/sortTargets/sortTargets.js#L201), [compareDomainDesc](../js/components/target/sortTargets/sortTargets.js#L211), [compareECNumberAsc](../js/components/target/sortTargets/sortTargets.js#L221), [compareECNumberDesc](../js/components/target/sortTargets/sortTargets.js#L231), [compareNHitsAsc](../js/components/target/sortTargets/sortTargets.js#L240), [compareNHitsDesc](../js/components/target/sortTargets/sortTargets.js#L250).
- No reader — [compareDateLastEditAsc](../js/components/target/sortTargets/sortTargets.js#L259), [compareDateLastEditDesc](../js/components/target/sortTargets/sortTargets.js#L269), [compareVersionIdAsc](../js/components/target/sortTargets/sortTargets.js#L279), [compareVersionIdDesc](../js/components/target/sortTargets/sortTargets.js#L289).

**[js/components/target/targetList.js](../js/components/target/targetList.js)**

- No reader — [updateWidthForColumn](../js/components/target/targetList.js#L378), [handleMouseDownResizerSGC](../js/components/target/targetList.js#L935).

**[js/components/target/targetListSortFilterDialog.js](../js/components/target/targetListSortFilterDialog.js)**

- No reader — [getAttrDefinition](../js/components/target/targetListSortFilterDialog.js#L55), [sortTargets](../js/components/target/targetListSortFilterDialog.js#L73).
- Only unused callers — [getNestedAttributeValue](../js/components/target/targetListSortFilterDialog.js#L59).

**[js/components/userFeedback/browserApi.js](../js/components/userFeedback/browserApi.js)**

- No reader — [isFirefox](../js/components/userFeedback/browserApi.js#L7), [isChrome](../js/components/userFeedback/browserApi.js#L10), [captureScreen](../js/components/userFeedback/browserApi.js#L51).
- Only unused callers — [canCaptureScreen](../js/components/userFeedback/browserApi.js#L14), [takeScreenshot](../js/components/userFeedback/browserApi.js#L26).

**[js/utils/discourse.js](../js/utils/discourse.js)**

- No reader — [getProjectPosts](../js/utils/discourse.js#L86).

**[js/utils/genericList.js](../js/utils/genericList.js)**

- No reader — [loadAllMolsFromMolGroup](../js/utils/genericList.js#L170).

**[js/utils/objectUtils.js](../js/utils/objectUtils.js)**

- No reader — [setDeepValue](../js/utils/objectUtils.js#L3), [getDeepValue](../js/utils/objectUtils.js#L10), [deepMergeOjects](../js/utils/objectUtils.js#L14), [getDeepValueWithKeys](../js/utils/objectUtils.js#L19).
- Only unused callers — [deepEqual](../js/utils/objectUtils.js#L109).

**[js/utils/testUtils.js](../js/utils/testUtils.js)**

- No reader — [getActionType](../js/utils/testUtils.js#L16).

### Shared Redux

**[js/reducers/api/actions.js](../js/reducers/api/actions.js)**

- Only unused callers — [setMolGroupList](../js/reducers/api/actions.js#L101), [setMoleculeList](../js/reducers/api/actions.js#L108).

**[js/reducers/api/selectors.js](../js/reducers/api/selectors.js)**

- No reader — [getMoleculeList](../js/reducers/api/selectors.js#L4).

**[js/reducers/selection/actions.js](../js/reducers/selection/actions.js)**

- No reader — [setArtefactsChainList](../js/reducers/selection/actions.js#L108), [appendToDensityListType](../js/reducers/selection/actions.js#L180), [removeFromDensityListType](../js/reducers/selection/actions.js#L188), [setTargetFilter](../js/reducers/selection/actions.js#L309), [resetFilters](../js/reducers/selection/actions.js#L314), [setHideAll](../js/reducers/selection/actions.js#L363), [setTagFilteringMode](../js/reducers/selection/actions.js#L499), [setDisplayAllMolecules](../js/reducers/selection/actions.js#L548).
- No reader — [setDisplayUntaggedMolecules](../js/reducers/selection/actions.js#L555), [setTagDetailView](../js/reducers/selection/actions.js#L613), [setResizableLayout](../js/reducers/selection/actions.js#L721), [setScrollFiredForLHS](../js/reducers/selection/actions.js#L754).
- Only unused callers — [appendToBuyListAll](../js/reducers/selection/actions.js#L32), [removeFromToBuyListAll](../js/reducers/selection/actions.js#L39), [setProteinList](../js/reducers/selection/actions.js#L84), [setSurfaceList](../js/reducers/selection/actions.js#L156), [removeFromInformationList](../js/reducers/selection/actions.js#L234), [resetCompoundsOfVectors](../js/reducers/selection/actions.js#L319), [resetBondColorMapOfVectors](../js/reducers/selection/actions.js#L328), [setArrowUpDown](../js/reducers/selection/actions.js#L369).
- Only unused callers — [setSelectedTagList](../js/reducers/selection/actions.js#L379).

**[js/reducers/selection/dispatchActions.js](../js/reducers/selection/dispatchActions.js)**

- No reader — [getListedMolecules](../js/reducers/selection/dispatchActions.js#L21).

**[js/reducers/selection/selectors.js](../js/reducers/selection/selectors.js)**

- Only unused callers — [getBondColorMapOfVectors](../js/reducers/selection/selectors.js#L8), [getAllCurrentBondColorMapOfVectors](../js/reducers/selection/selectors.js#L50).

### Unused object callbacks and page-object methods

| File | Function | Evidence |
| --- | --- | --- |
| [js/components/preview/molecule/observationUnifiedView/viewConfigs.js](../js/components/preview/molecule/observationUnifiedView/viewConfigs.js) | [LHS_OBSERVATION_VIEW_CONFIG.getDetailTitle](../js/components/preview/molecule/observationUnifiedView/viewConfigs.js#L103), [RHS_OBSERVATION_VIEW_CONFIG.getDetailTitle](../js/components/preview/molecule/observationUnifiedView/viewConfigs.js#L125) | Both view configurations supply this callback. The observation table reads getDetailDefaultName and never reads getDetailTitle. |
| [js/components/preview/molecule/poseListLHS.js](../js/components/preview/molecule/poseListLHS.js) | [handlers.setCompoundsInitialized](../js/components/preview/molecule/poseListLHS.js#L109) | The shared pose list has no reader for this supplied handler. Other initialization paths dispatch the underlying LHS action. |
| [js/components/preview/molecule/poseListRHS.js](../js/components/preview/molecule/poseListRHS.js) | [handlers.setCompoundsInitialized](../js/components/preview/molecule/poseListRHS.js#L269) | The shared pose list has no reader for this supplied handler. The RHS initialization path still dispatches the underlying action. |
| [cypress/pageobjects/loginPage.js](../cypress/pageobjects/loginPage.js) | [elements.submitButton](../cypress/pageobjects/loginPage.js#L4), [elements.message](../cypress/pageobjects/loginPage.js#L7), [LoginPage.message](../cypress/pageobjects/loginPage.js#L50) | No spec calls LoginPage.message or reads its submitButton selector. Only that unused method reads elements.message. |
| [cypress/pageobjects/snapshots.js](../cypress/pageobjects/snapshots.js) | [elements.waiting](../cypress/pageobjects/snapshots.js#L7) | No snapshot spec or method reads this selector. General has its own waiting helper. |

## Functions referenced only through tests

These definitions have test consumers and are excluded from the unused counts. The listed application functions have no reachable application caller. Test fixtures, setup code and explicit viewer test hooks remain test infrastructure.

| File | Definitions |
| --- | --- |
| [js/components/common/Inputs/TextField/index.js](../js/components/common/Inputs/TextField/index.js) | [useStyles](../js/components/common/Inputs/TextField/index.js#L5), [TextField](../js/components/common/Inputs/TextField/index.js#L12) |
| [js/reducers/api/actions.js](../js/reducers/api/actions.js) | [setCachedMolLists](../js/reducers/api/actions.js#L115), [setSavingState](../js/reducers/api/actions.js#L220), [setSeshListSaving](../js/reducers/api/actions.js#L227), [setLatestSnapshot](../js/reducers/api/actions.js#L234), [setLatestSession](../js/reducers/api/actions.js#L241), [setSessionTitle](../js/reducers/api/actions.js#L248), [setSessionId](../js/reducers/api/actions.js#L255), [setSessionIdList](../js/reducers/api/actions.js#L262), [updateSessionIdList](../js/reducers/api/actions.js#L269), [reloadApiState](../js/reducers/api/actions.js#L339) |
| [js/reducers/selection/actions.js](../js/reducers/selection/actions.js) | [setToBuyList](../js/reducers/selection/actions.js#L7), [appendToBuyList](../js/reducers/selection/actions.js#L14), [removeFromToBuyList](../js/reducers/selection/actions.js#L23), [setFragmentDisplayList](../js/reducers/selection/actions.js#L60), [setComplexList](../js/reducers/selection/actions.js#L132), [setDensityList](../js/reducers/selection/actions.js#L196), [setQualityList](../js/reducers/selection/actions.js#L219), [setVectorOnList](../js/reducers/selection/actions.js#L257), [setObjectSelection](../js/reducers/selection/actions.js#L299), [setToBeDisplayedList](../js/reducers/selection/actions.js#L768) |
| [js/reducers/selection/selectors.js](../js/reducers/selection/selectors.js) | [fragmentDisplayList](../js/reducers/selection/selectors.js#L11), [proteinList](../js/reducers/selection/selectors.js#L12), [complexList](../js/reducers/selection/selectors.js#L13), [surfaceList](../js/reducers/selection/selectors.js#L14), [densityList](../js/reducers/selection/selectors.js#L15), [vectorOnList](../js/reducers/selection/selectors.js#L16), [isAnyObservationTurnedOnForCmp](../js/reducers/selection/selectors.js#L106) |
| [js/utils/common.js](../js/utils/common.js) | [isURL](../js/utils/common.js#L1) |

## Image assets

The active funders modal and header resolve filenames from the company registry. Webpack builds a context for the logo directory, so an image can be packaged even when no company selects it. Direct static URLs in external Django templates or deployments are outside the frontend call graph. [Logo lookup and company registry](../js/components/funders/constants.js#L7)

| Group | Files | Evidence |
| --- | --- | --- |
| Standalone images | [Fragglebox_logo_v0.2.png](../js/img/Fragglebox_logo_v0.2.png), [helpScreenshot.png](../js/img/helpScreenshot.png) | No tracked frontend reference to either filename. |
| Favicons | [favicon.ico](../js/img/favicon.ico), [favicon.png](../js/img/favicon.png) | No tracked frontend reference. A deployment can serve a favicon by convention. |
| Former refinement status icons | [status_4.svg](../js/img/status_4.svg), [status_5.svg](../js/img/status_5.svg), [status_6.svg](../js/img/status_6.svg), [status_6_gray.svg](../js/img/status_6_gray.svg) | Their only source importer is the disconnected refinementOutcome.js. |
| Unselected funder logos | [acelleraLogo.png](../js/img/logos/acelleraLogo.png), [inextLogo.png](../js/img/logos/inextLogo.png), [informaticsLogo.png](../js/img/logos/informaticsLogo.png), [m2msLogo_old.png](../js/img/logos/m2msLogo_old.png), [molsoftLogo.png](../js/img/logos/molsoftLogo.png), [niaidLogo.png](../js/img/logos/niaidLogo.png), [oxrseLogo.png](../js/img/logos/oxrseLogo.png), [welcomeLogo.jpg](../js/img/logos/welcomeLogo.jpg) | None is selected by the current company registry. Only the unused FundersHolder directly requests inextLogo.png. Current selections include inextLogo2.png, informaticsLogo.svg, m2msLogo.png, niaidLogo.svg and welcomeLogo.png. |

## Verification and coverage

The inventory covers tracked application code, test code, build and development tooling, and frontend display assets. Git-tracked documentation, requirements, workflows, licenses, package-manager patches and fixtures serve purposes independent of JavaScript imports. The vendored contact detector was treated as a generated unit with an explicit worker consumer. Local dependencies and generated output are outside the inventory.

- **PASS — Source and import graph.** Enumerated 795 tracked files with `git ls-files` and parsed all 666 first-party JS, CJS and TS files using the installed Babel parser and scope traversal. Followed both Webpack entries, lazy imports, JSX, local CommonJS, named and star re-exports, selectors, component wrappers, nested functions and callback references. Counted tool commands and regeneration scripts as entry points. The only unresolved relative import was the misspelled re-export inside the unreachable qualityStatus index.
- **PASS — Independent viewer check.** Collected the actual Webpack module graphs for both source-selector values with emission and minification disabled. Both runs resolved the same 473 modules and assets under `js/`, including both hosts and adapters, with zero compilation errors. The inclusion of every first-party application JS file agreed with the independent import traversal. Both raw compilations recorded the existing dynamic-dependency warning from `react-datepicker`. The NGL check substituted the selector in memory.
- **PASS — Test discovery.** `corepack yarn test:ci --listTests` found 138 Jest suites. The graph also included all nine configured Cypress specs, support entry, page objects and the worker build fixture.
- **PASS — Inventory validation.** Checked every linked file and source line. All 58 unreachable modules were absent from both Webpack graphs. None of the 12 imported-module findings had a used export on the reported path in either graph. Verified the function inventory against its declaration locations and the image list against the logo context.
- **NOT RUN — Application acceptance.** This is a source inventory. The Jest and Cypress suites, production release build and live browser workflows were not executed. Runtime usage frequency requires deployment evidence. Computed property names, framework callbacks, externally served assets and external consumers limit what source inspection can prove.

To recheck a finding after code changes, start at the linked declaration and follow imports or property reads back to a live route, tool or test. For a future Jobs removal, check a fresh ordinary snapshot URL, an in-project switch with overlapping structures, and the snapshot editor. If a distinct historical Jobs link is located, check that it produces one unsupported-link toast before restoring any state.
