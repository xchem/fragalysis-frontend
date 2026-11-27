/**
 * Created by abradley on 14/03/2018.
 */
import React, { memo, useMemo, useEffect, useCallback, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { createUuid } from '../../../utils/uuid';
import { VIEWER_ENGINE } from '../../../config/viewer';
import { colourList } from './utils/color';
import {
  addVector,
  removeVector,
  addHitProtein,
  removeHitProtein,
  addComplex,
  removeComplex,
  addSurface,
  removeSurface,
  addDensity,
  removeDensity,
  addLigand,
  addLigandsBulk,
  removeLigand,
  initializeRHSMolecules,
  applyDirectSelection,
  addQuality,
  removeQuality,
  withDisabledMoleculesNglControlButtons,
  removeSelectedTypesInHitNavigator,
  selectAllHits,
  selectAllVisibleObservations,
  searchForObservations
} from './redux/dispatchActions';
import { getRHSCompoundsList, selectAllMoleculeList, selectJoinedMoleculeListRHS } from './redux/selectors';
import {
  setMolListToEdit,
  setNextXMolecules,
  setObservationsForLHSCmp,
  setOpenObservationsDialog,
  setRHSCompoundsInitialized,
  setPoseIdForObservationsDialog,
  setSearchSettingsDialogOpen,
  setRHSIsFullyRendered,
  setSelectedAllByType,
  setDeselectedAllByType,
  setTagEditorOpen,
  setTagEditorOpenObs,
  setMoleculeForTagEdit,
  setIsObsInspirationDialogOpen,
  setObsInspirationDialogObsIds,
  setObsInspirationDialogPoseId,
  setRhsPoseNavigationConfig,
  setIsTagGlobalEdit,
  updateMoleculeInLHSObservations,
  addToastMessage
} from '../../../reducers/selection/actions';
import { initializeFilter } from '../../../reducers/selection/dispatchActions';
import { setSortDialogOpen, setSearchStringOfHitNavigator } from './redux/actions';
import { getMoleculeForId } from '../tags/redux/dispatchActions';
import { setRHSCompoundsList, updateRHSCompound } from '../../../reducers/api/actions';
import { PoseList } from './poseList';
import { persistedObservationPoseOperations } from './observationDialogPoseOperations';
import { ObservationInspirationDialog } from './observationInspirationDialog';
import { TooltipPathProvider } from '../../tooltip/TooltipPathContext';
import { MOL_REPRESENTATION } from '../../nglView/constants';
import { getComputedInspirationsForPose } from './utils/computedInspirations';
import { TAG_META_CATEGORIES } from '../tags/utils/tagUtils';
import { setIsOpenCrossReferenceDialog } from '../../datasets/redux/actions';
import { createRhsPoseTransferConfig } from './rhsPoseTransferConfig';
import { RhsReviewButton } from '../review/RhsReviewButton';
import { selectRhsObservationData, getRhsPoseObservation, searchRhsObservations } from './utils/rhsObservations';
import { RHS_REVIEW_VIEW_CONFIG, useRhsObservationResult } from '../review/useRhsObservationResult';
import { selectRhsGeneralFilter, setRhsGeneralFilter } from '../review/rhsObservationResult';

const renderReviewButton = ({ hasItems }) => <RhsReviewButton hasItems={hasItems} />;

const restoreInspirationDialog = ({ dispatch, pose, ids, requestAnchor }) => {
  dispatch(setObsInspirationDialogObsIds(ids));
  dispatch(setObsInspirationDialogPoseId(pose.id));
  dispatch(setIsObsInspirationDialogOpen(true));
  requestAnchor(pose.id);
};

const isInspirationDialogForPose = ({ state, pose }) =>
  state.selectionReducers.isObsInspirationDialogOpen && state.selectionReducers.obsInspirationDialogPoseId === pose.id;

const RHS_TRANSFER_DIALOGS = {
  hasTransferableState: isInspirationDialogForPose,
  capture: ({ state, sourcePose }) => ({
    transferInspirations: isInspirationDialogForPose({ state, pose: sourcePose })
  }),
  beforeTransfer: ({ dispatch }) => {
    [
      setTagEditorOpen(false), setTagEditorOpenObs(false), setMoleculeForTagEdit([]), setIsTagGlobalEdit(false),
      setObservationsForLHSCmp([]), setOpenObservationsDialog(false), setPoseIdForObservationsDialog(0),
      setIsOpenCrossReferenceDialog(false), setSearchSettingsDialogOpen(false), setSortDialogOpen(false),
      setIsObsInspirationDialogOpen(false), setObsInspirationDialogObsIds([]), setObsInspirationDialogPoseId(0)
    ].forEach(action => dispatch(action));
  },
  afterTransfer: ({ dispatch, dialogState, destinationPose, destinationInspirationIds, requestAnchor }) => {
    if (dialogState?.transferInspirations) {
      restoreInspirationDialog({ dispatch, pose: destinationPose, ids: destinationInspirationIds, requestAnchor });
    }
  },
  onTransferFailure: ({ dispatch, dialogState, sourcePose, sourceInspirationIds, requestAnchor }) => {
    if (dialogState?.transferInspirations) {
      restoreInspirationDialog({ dispatch, pose: sourcePose, ids: sourceInspirationIds, requestAnchor });
    }
  }
};

const RHS_LIGAND_REPRESENTATIONS = [
  {
    type: MOL_REPRESENTATION.licorice,
    params: {
      colorScheme: 'element',
      multipleBond: true,
      radiusSize: 0.11
    }
  }
];

const RhsInspirationDialog = memo(({ anchorEl }) => {
  const open = useSelector(state => state.selectionReducers.isObsInspirationDialogOpen);
  const dialogRef = useRef();
  if (!open) return null;

  return (
    <TooltipPathProvider path="observationInspirationDialog">
      <ObservationInspirationDialog
        ref={dialogRef}
        open={open}
        anchorEl={anchorEl}
        ligandRepresentations={RHS_LIGAND_REPRESENTATIONS}
      />
    </TooltipPathProvider>
  );
});

const updateRHSObservationPose = pose => (dispatch, getState) => {
  const observation = getRhsPoseObservation(pose);

  if (!observation) {
    dispatch(updateRHSCompound(pose));
    return;
  }

  const rhsCompoundsList = getState().apiReducers.rhs_compounds_list || [];
  const parentPose =
    rhsCompoundsList.find(rhsPose => rhsPose.id === pose.parent_pose_id) ||
    rhsCompoundsList.find(rhsPose => rhsPose.id === pose.id) ||
    rhsCompoundsList.find(rhsPose => rhsPose.site_observations?.includes(observation.id));

  if (!parentPose) {
    dispatch(updateRHSCompound(pose));
    return;
  }

  const associatedObs = parentPose.associatedObs || [];
  const nextAssociatedObs = associatedObs.some(obs => obs.id === observation.id)
    ? associatedObs.map(obs => (obs.id === observation.id ? observation : obs))
    : [...associatedObs, observation];
  const nextSiteObservations = parentPose.site_observations?.includes(observation.id)
    ? parentPose.site_observations
    : [...(parentPose.site_observations || []), observation.id];

  dispatch(
    updateRHSCompound({
      ...parentPose,
      associatedObs: nextAssociatedObs,
      site_observations: nextSiteObservations
    })
  );
};

export const PoseListRHS = memo(({ expandHandler }) => {
  const dispatch = useDispatch();

  // RHS-specific dataset state
  const rhsObservationData = useSelector(selectRhsObservationData);
  const currentMoleculeList = rhsObservationData.datasetObservations;
  const rhsCompoundsList = useSelector(state => getRHSCompoundsList(state));
  const rhsPosesByObservation = rhsObservationData.poses;
  const observationResult = useRhsObservationResult();
  const sortingConfig = observationResult.ordering;

  // Shared state (same as PoseListLHS)
  const nextXMolecules = useSelector(state => state.selectionReducers.nextXMolecules);
  const searchString = useSelector(state => state.previewReducers.molecule.searchStringRHS);
  const filter = useSelector(selectRhsGeneralFilter);
  const allMoleculesList = useSelector(state => selectAllMoleculeList(state));
  const dataAreDownloading = useSelector(state => state.apiReducers.dataAreDownloading);
  const dataAreDownloaded = useSelector(state => state.apiReducers.dataAreDownloaded);
  const errorOccuredDuringDownload = useSelector(state => state.apiReducers.errorOccuredDuringDownload);
  const proteinList = useSelector(state => state.selectionReducers.proteinList);
  const complexList = useSelector(state => state.selectionReducers.complexList);
  const fragmentDisplayList = useSelector(state => state.selectionReducers.fragmentDisplayList);
  const surfaceList = useSelector(state => state.selectionReducers.surfaceList);
  const densityList = useSelector(state => state.selectionReducers.densityList);
  const qualityList = useSelector(state => state.selectionReducers.qualityList);
  const vectorOnList = useSelector(state => state.selectionReducers.vectorOnList);
  const informationList = useSelector(state => state.selectionReducers.informationList);
  const isTagEditorOpen = useSelector(state => state.selectionReducers.tagEditorOpened);
  const isLHSCmpTagEdit = useSelector(state => state.selectionReducers.isLHSCmpTagEdit);
  const isTagEditorForCurrentSide = !isLHSCmpTagEdit;
  const molForTagEditId = useSelector(state => state.selectionReducers.molForTagEdit);
  const moleculesToEditIds = useSelector(state => state.selectionReducers.moleculesToEdit);
  const isGlobalEdit = useSelector(state => state.selectionReducers.isGlobalEdit);
  const object_selection = useSelector(state => state.selectionReducers.mol_group_selection);
  const all_mol_lists = useSelector(state => state.apiReducers.all_mol_lists);
  const directDisplay = useSelector(state => state.apiReducers.direct_access);
  const directAccessProcessed = useSelector(state => state.apiReducers.direct_access_processed);
  const tags = useSelector(state => state.apiReducers.tagList);
  const rhsSelectedTags = useSelector(state => state.selectionReducers.rhs_selectedTagList);
  const noTagsReceived = useSelector(state => state.apiReducers.noTagsReceived);
  const categories = useSelector(state => state.apiReducers.categoryList);
  const rhsDataIsLoaded = useSelector(state => state.apiReducers.rhsDataIsLoaded);
  const observationsForLHSCmp = useSelector(state => state.selectionReducers.observationsForLHSCmp);
  const proteinsHasLoaded = useSelector(state => state.nglReducers.proteinsHasLoaded);
  const searchSettings = useSelector(state => state.selectionReducers.searchSettings);
  const rhsPoseNavigationConfig = useSelector(state => state.selectionReducers.rhsPoseNavigationConfig);

  // When rhs_compounds_list is empty but the dataset molecule list is not, generate virtual poses.
  // This is a fallback for when poses were not populated by loadMoleculesAndTagsNew.
  useEffect(() => {
    if (!rhsCompoundsList || rhsCompoundsList.length === 0) {
      const generatedPoses = [];
      if (currentMoleculeList?.length > 0) {
        currentMoleculeList.forEach(m => {
          const observation = allMoleculesList?.find(mol => mol.id === m.id) || m;
          if (observation) {
            generatedPoses.push({
              id: createUuid(),
              display_name: m.name,
              canon_site: null,
              compound: observation.cmpd,
              main_site_observation: observation.id,
              site_observations: [observation.id],
              main_site_observation_cmpd_code: observation.cmpd_code,
              smiles: observation.smiles,
              code: observation.code,
              canonSiteConf: observation.canon_site_conf,
              canonSite: null,
              associatedObs: [{ ...observation }]
            });
          }
        });
        if (generatedPoses.length > 0) {
          dispatch(setRHSCompoundsList(generatedPoses));
        }
      }
    }
  }, [rhsCompoundsList, currentMoleculeList, allMoleculesList, dispatch]);

  // Apply RHS tag rules to the full RHS observation universe, across datasets.
  const getJoinedMoleculeList = useSelector(selectJoinedMoleculeListRHS);

  const handlers = useMemo(
    () => ({
      setFullyRendered: value => dispatch(setRHSIsFullyRendered(value)),
      addToastMessage: payload => dispatch(addToastMessage(payload)),
      searchForObservations: (searchTerm, observations, settings) =>
        dispatch(searchForObservations(searchTerm, observations, settings)),
      searchHitNavigator: (searchTerm, joinedMoleculeList, compoundsList, settings) =>
        searchRhsObservations(searchTerm, joinedMoleculeList, compoundsList, settings,
          (...args) => dispatch(searchForObservations(...args))),
      setNextXMolecules: value => dispatch(setNextXMolecules(value)),
      getMoleculeForId: moleculeId => dispatch(getMoleculeForId(moleculeId)),
      applyDirectSelection: majorViewStage => dispatch(applyDirectSelection(majorViewStage)),
      setCompoundsInitialized: value => dispatch(setRHSCompoundsInitialized(value)),
      initializeFilter: (objectSelection, joinedMolecules) =>
        dispatch(initializeFilter(objectSelection, joinedMolecules)),
      onInitialize: ({
        majorViewStage,
        target,
        joinedMoleculeLists,
        areLSHCompoundsInitialized,
        proteinsHasLoaded,
        all_mol_lists,
        lhsCompoundsList,
        directAccessProcessed,
        directDisplay,
        object_selection,
        tags,
        categories,
        noTagsReceived
      }) => {
        if (
          (proteinsHasLoaded === true || proteinsHasLoaded === null) &&
          all_mol_lists?.length > 0 &&
          (lhsCompoundsList?.length > 0 || currentMoleculeList?.length > 0)
        ) {
          if (
            !directAccessProcessed &&
            directDisplay &&
            directDisplay.molecules &&
            directDisplay.molecules.length > 0
          ) {
            dispatch(applyDirectSelection(majorViewStage));
            dispatch(setRHSCompoundsInitialized(true));
          }
          if (
            majorViewStage &&
            all_mol_lists &&
            target !== undefined &&
            !areLSHCompoundsInitialized &&
            tags &&
            tags.length > 0 &&
            categories &&
            categories.length > 0
          ) {
            dispatch(initializeFilter(object_selection, joinedMoleculeLists));
            dispatch(initializeRHSMolecules());
            dispatch(setRHSCompoundsInitialized(true));
          }
          if (
            majorViewStage &&
            all_mol_lists &&
            target !== undefined &&
            !areLSHCompoundsInitialized &&
            noTagsReceived
          ) {
            dispatch(initializeFilter(object_selection, joinedMoleculeLists));
            dispatch(initializeRHSMolecules());
            dispatch(setRHSCompoundsInitialized(true));
          }
        }
      },
      setFilter: filterValue => dispatch(setRhsGeneralFilter(filterValue)),
      setObservationsForLHSCmp: observations => dispatch(setObservationsForLHSCmp(observations)),
      setOpenObservationsDialog: open => dispatch(setOpenObservationsDialog(open)),
      setPoseIdForObservationsDialog: poseId => dispatch(setPoseIdForObservationsDialog(poseId)),
      setMolListToEdit: molecules => dispatch(setMolListToEdit(molecules)),
      addLigand: (...args) => dispatch(addLigand(...args)),
      addHitProtein: (...args) => dispatch(addHitProtein(...args)),
      addComplex: (...args) => dispatch(addComplex(...args)),
      addSurface: (...args) => dispatch(addSurface(...args)),
      addQuality: (...args) => dispatch(addQuality(...args)),
      addDensity: (...args) => dispatch(addDensity(...args)),
      addVector: (...args) => dispatch(addVector(...args)),
      removeLigand: (...args) => dispatch(removeLigand(...args)),
      removeHitProtein: (...args) => dispatch(removeHitProtein(...args)),
      removeComplex: (...args) => dispatch(removeComplex(...args)),
      removeSurface: (...args) => dispatch(removeSurface(...args)),
      removeQuality: (...args) => dispatch(removeQuality(...args)),
      removeDensity: (...args) => dispatch(removeDensity(...args)),
      removeVector: (...args) => dispatch(removeVector(...args)),
      removeSelectedTypesInHitNavigator: (...args) => dispatch(removeSelectedTypesInHitNavigator(...args)),
      addNewType: (
        type,
        selectedMolecules,
        majorViewStage,
        skipTracking = false,
        ligandRepresentations = undefined
      ) => {
        if (VIEWER_ENGINE === 'moorhen' && type === 'ligand' && selectedMolecules.length > 1) {
          return dispatch(addLigandsBulk(selectedMolecules, ligandRepresentations));
        }
        const addType = {
          ligand: addLigand,
          protein: addHitProtein,
          complex: addComplex,
          surface: addSurface,
          quality: addQuality,
          density: addDensity,
          vector: addVector
        };

        return dispatch(
          withDisabledMoleculesNglControlButtons(
            selectedMolecules.map(molecule => molecule.id),
            type,
            async () => {
              const promises = [];
              const actionCreator = addType[type];

              if (!actionCreator) {
                return;
              }

              if (type === 'ligand') {
                selectedMolecules.forEach(molecule => {
                  promises.push(
                    dispatch(
                      actionCreator(
                        majorViewStage,
                        molecule,
                        colourList[molecule.id % colourList.length],
                        false,
                        true,
                        skipTracking,
                        ligandRepresentations
                      )
                    )
                  );
                });
              } else {
                selectedMolecules.forEach(molecule => {
                  promises.push(
                    dispatch(
                      actionCreator(majorViewStage, molecule, colourList[molecule.id % colourList.length], skipTracking)
                    )
                  );
                });
              }

              await Promise.all(promises);
            }
          )
        );
      },
      setSelectedAllByType: (type, molecules) => dispatch(setSelectedAllByType(type, molecules)),
      setDeselectedAllByType: (type, molecules) => dispatch(setDeselectedAllByType(type, molecules)),
      setSearchSettingsDialogOpen: open => dispatch(setSearchSettingsDialogOpen(open)),
      setSearchString: value => dispatch(setSearchStringOfHitNavigator(value, 'rhs')),
      setIsTagGlobalEdit: value => dispatch(setIsTagGlobalEdit(value)),
      setTagEditorOpen: value => dispatch(setTagEditorOpen(value)),
      setIsTagEditorForCurrentSide: () => dispatch(RHS_REVIEW_VIEW_CONFIG.setTagEditorOwner()),
      resetTagEditorSide: () => dispatch(RHS_REVIEW_VIEW_CONFIG.resetTagEditorOwner()),
      updateTagEditorCompound: cmp => dispatch(updateRHSObservationPose(cmp)),
      updateMoleculeInTagEditorObservations: mol => dispatch(updateMoleculeInLHSObservations(mol)),
      setSortDialogOpen: value => dispatch(setSortDialogOpen(value)),
      selectAllHits: (allFilteredLhsCompounds, unselect) =>
        dispatch(selectAllHits(allFilteredLhsCompounds, setNextXMolecules, unselect)),
      selectAllVisibleObservations: (visibleObservations, setNextXMoleculesFn, unselect) =>
        dispatch(selectAllVisibleObservations(visibleObservations, setNextXMoleculesFn, unselect))
    }),
    [dispatch, currentMoleculeList]
  );

  const instanceConfig = useMemo(
    () => ({
      selectSortDialogOpen: state => state.previewReducers.molecule.sortDialogOpen,
      selectIsObservationDialogOpen: state => state.selectionReducers.isObservationDialogOpen,
      selectSearchSettingsDialogOpen: state => state.selectionReducers.searchSettingsDialogOpen,
      selectAreLHSCompoundsInitialized: state => state.selectionReducers.areRHSCompoundsInitialized,
      tagEditorOpenActionCreator: setTagEditorOpen,
      instanceSide: 'rhs',
      metaCategory: TAG_META_CATEGORIES.RHS
    }),
    []
  );

  const viewConfig = RHS_REVIEW_VIEW_CONFIG;
  const getComputedInspirations = useCallback(
    context => getComputedInspirationsForPose(context, rhsSelectedTags),
    [rhsSelectedTags]
  );
  const detailControlProps = useMemo(() => ({ getComputedInspirations }), [getComputedInspirations]);

  const poseTransferConfig = useMemo(() => createRhsPoseTransferConfig({
    getComputedInspirations,
    ligandRepresentations: RHS_LIGAND_REPRESENTATIONS,
    ...rhsPoseNavigationConfig,
    dialogs: RHS_TRANSFER_DIALOGS
  }), [getComputedInspirations, rhsPoseNavigationConfig]);
  const poseNavigationConfig = useMemo(() => ({
    value: rhsPoseNavigationConfig,
    onChange: changes => dispatch(setRhsPoseNavigationConfig(changes))
  }), [dispatch, rhsPoseNavigationConfig]);

  return (
    <TooltipPathProvider absolute path="fragalysis.preview.hitnavigator">
      <PoseList
        nextXMolecules={nextXMolecules}
        searchString={searchString}
        filter={filter}
        getJoinedMoleculeList={getJoinedMoleculeList}
        allMoleculesList={allMoleculesList}
        dataAreDownloading={dataAreDownloading}
        dataAreDownloaded={dataAreDownloaded}
        errorOccuredDuringDownload={errorOccuredDuringDownload}
        proteinList={proteinList}
        complexList={complexList}
        fragmentDisplayList={fragmentDisplayList}
        surfaceList={surfaceList}
        densityList={densityList}
        qualityList={qualityList}
        vectorOnList={vectorOnList}
        informationList={informationList}
        isTagEditorOpen={isTagEditorOpen}
        molForTagEditId={molForTagEditId}
        moleculesToEditIds={moleculesToEditIds}
        isGlobalEdit={isGlobalEdit}
        object_selection={object_selection}
        all_mol_lists={all_mol_lists}
        directDisplay={directDisplay}
        directAccessProcessed={directAccessProcessed}
        tags={tags}
        noTagsReceived={noTagsReceived}
        categories={categories}
        lhsDataIsLoaded={rhsDataIsLoaded}
        observationsForLHSCmp={observationsForLHSCmp}
        lhsCompoundsList={rhsPosesByObservation}
        proteinsHasLoaded={proteinsHasLoaded}
        searchSettings={searchSettings}
        viewConfig={viewConfig}
        detailControlProps={detailControlProps}
        poseTransferConfig={poseTransferConfig}
        poseNavigationConfig={poseNavigationConfig}
        ligandRepresentations={RHS_LIGAND_REPRESENTATIONS}
        isTagEditorForCurrentSide={isTagEditorForCurrentSide}
        handlers={handlers}
        instanceConfig={instanceConfig}
        poseOperations={persistedObservationPoseOperations}
        expandHandler={expandHandler}
        navigatorTitle="Design navigator"
        RowDialog={RhsInspirationDialog}
        renderListOverlay={renderReviewButton}
        sortingConfig={sortingConfig}
        observationResult={observationResult}
      />
    </TooltipPathProvider>
  );
});
