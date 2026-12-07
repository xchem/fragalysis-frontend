/**
 * Created by abradley on 15/03/2018.
 */
import { parse } from 'date-fns';
import { setPoseIdForObservationsDialog } from './actions';
import { constants } from './constants';
import { DEFAULT_RHS_POSE_NAVIGATION_CONFIG, normalizeRhsPoseNavigationConfig } from '../../constants/poseNavigation';
import {
  SET_REVIEW_SETTINGS,
  SET_REVIEW_OWNERSHIP,
  UPDATE_REVIEW_CARD,
  normalizeCardView,
  normalizeReviewSettings,
  normalizeReviewOwnership,
  normalizeReviewSelection
} from '../../constants/reviewSettings';

export const INITIAL_STATE = {
  to_buy_list: [],
  vector_list: [],
  fragmentDisplayList: [],
  proteinList: [],
  complexList: [],
  surfaceList: [],
  densityList: [],
  densityListType: [],
  qualityList: [],
  informationList: [],
  vectorOnList: [],
  artefactsChainList: [],
  mol_group_selection: [],
  object_selection: undefined,
  filter: undefined,
  moleculeAllSelection: [],
  moleculeAllTypeSelection: [],
  tagEditorOpened: false,
  tagEditorOpenedObs: false,
  molForTagEdit: [],
  tagFilteringMode: false,

  selectedTagList: [],
  isGlobalEdit: false,
  isLHSCmpTagEdit: false,

  compoundsOfVectors: null, // list of all vector's compounds to pick
  // compoundsOfVectors: {
  //   [vectorID] :{}  // this object replaces to_select, based on vector smile
  // }
  bondColorMapOfVectors: null, // list of all vector's compounds to pick
  // bondColorMapOfVectors: {
  //   [vectorID] :{}  // based on currentVector  (smile)
  // }
  currentVector: null, // selected vector smile (ID) of compoundsOfVectors
  moleculesToEdit: [],

  // tags
  tagToEdit: null,
  //display all molecules in hit navigator regardless of the tag selection
  displayAllMolecules: false,
  displayUntaggedMolecules: false,
  nextXMolecules: 0,

  // Side-specific tag filtering state for LHS
  lhs_tagFilteringMode: false,
  lhs_displayAllMolecules: false,
  lhs_displayUntaggedMolecules: false,
  lhs_tagDetailView: false,

  // Side-specific tag filtering state for RHS
  rhs_tagFilteringMode: false,
  rhs_displayAllMolecules: false,
  rhs_displayUntaggedMolecules: false,
  rhs_tagDetailView: false,

  // Side-specific selected tags
  lhs_selectedTagList: [],
  rhs_selectedTagList: [],

  showDisplayedMolecules: true,
  showDisplayedMoleculesLHS: true,
  showDisplayedMoleculesRHS: true,

  isObservationDialogOpen: false,
  observationsForLHSCmp: [],
  poseIdForObservationsDialog: 0,
  observationsDialogSide: null,
  isObsInspirationDialogOpen: false,
  obsInspirationDialogObsIds: [],
  obsInspirationDialogPoseId: 0,

  areLSHCompoundsInitialized: false,
  areRHSCompoundsInitialized: false,
  toastMessages: [],
  isScrollFiredForLHS: false,
  targetToEdit: null,
  //   Shape of the object in toBeDisplayedList:
  // {
  // 	type: 'L|P|C|S|V|RIBBON|etc...',
  // 	id: 1,

  // 		center: true,
  // 		withQuality: true,
  // 		representations: [] etc...

  // 	display: true
  // }
  toBeDisplayedList: [],
  searchSettingsDialogOpen: false,
  searchSettings: {
    searchBy: {
      shortcode: true,
      aliases: true,
      compoundId: true
    }
  },
  rhsPoseNavigationConfig: { ...DEFAULT_RHS_POSE_NAVIGATION_CONFIG },
  lhsIsFullyRendered: false,
  rhsIsFullyRendered: false,

  unifiedFilter: {},
  review: normalizeReviewSettings(),
  reviewRevision: 0,
  activeCoordinateFilterSide: 'lhs',
  isCoordinateFilterApplied: false,
  isCoordinateFilterAppliedLHS: false,
  isCoordinateFilterAppliedRHS: false,
  coordinateFilterResults: [],
  coordinateFilterResultsLHS: [],
  coordinateFilterResultsRHS: [],
  sphereCoordinates: null,
  sphereCoordinatesLHS: null,
  sphereCoordinatesRHS: null,
  coordinateRadius: 5, // in Angstroms,
  coordinateRadiusLHS: 5,
  coordinateRadiusRHS: 5,
  sphereRendered: false,
  sphereRenderedLHS: false,
  sphereRenderedRHS: false,
  proteinSettings: []
};

const leaveRhsActiveOnly = state =>
  state.unifiedFilter?.rhs?.activeOnly
    ? { unifiedFilter: { ...state.unifiedFilter, rhs: { ...state.unifiedFilter.rhs, activeOnly: false } } }
    : {};

export function selectionReducers(state = INITIAL_STATE, action = {}) {
  switch (action.type) {
    case UPDATE_REVIEW_CARD: {
      if ((state.reviewRevision || 0) !== action.revision) return state;
      const review = state.review || normalizeReviewSettings();
      const previous = review.cardViews?.[action.id];
      const next = normalizeCardView({ ...previous, ...action.settings });
      if (JSON.stringify(previous || {}) === JSON.stringify(next)) return state;
      return { ...state, review: { ...review, cardViews: { ...review.cardViews, [action.id]: next } } };
    }

    case SET_REVIEW_SETTINGS: {
      const previous = state.review || normalizeReviewSettings();
      const next = normalizeReviewSettings({ ...previous, cardViews: undefined, ...action.settings });
      if (!Object.hasOwn(action.settings, 'cardViews')) next.cardViews = previous.cardViews;
      if (JSON.stringify(next.orderingBySide) === JSON.stringify(previous.orderingBySide)) {
        next.orderingBySide = previous.orderingBySide;
      }
      if (JSON.stringify(next.diagramMembers) === JSON.stringify(previous.diagramMembers)) {
        next.diagramMembers = previous.diagramMembers;
      }
      if (JSON.stringify(next.scoreDisplay) === JSON.stringify(previous.scoreDisplay)) {
        next.scoreDisplay = previous.scoreDisplay;
      }
      if (
        next.owner === previous.owner &&
        next.open === previous.open &&
        next.height === previous.height &&
        next.cardSizePercent === previous.cardSizePercent &&
        next.orderingBySide === previous.orderingBySide &&
        next.diagramMembers === previous.diagramMembers &&
        next.scoreDisplay === previous.scoreDisplay &&
        next.cardViews === previous.cardViews
      )
        return state;
      return { ...state, review: { ...next, ligandGroups: previous.ligandGroups } };
    }

    case SET_REVIEW_OWNERSHIP:
      return {
        ...state,
        review: {
          ...(state.review || normalizeReviewSettings()),
          ligandGroups: normalizeReviewOwnership(action.ownership)
        }
      };

    case constants.SET_LHS_IS_FULLY_RENDERED:
      return { ...state, lhsIsFullyRendered: action.isFullyRendered };

    case constants.SET_RHS_IS_FULLY_RENDERED:
      return { ...state, rhsIsFullyRendered: action.isFullyRendered };

    case constants.SET_SEARCH_SETTINGS_DIALOG_OPEN:
      return { ...state, searchSettingsDialogOpen: action.isOpen };

    case constants.SET_SEARCH_SETTINGS:
      return { ...state, searchSettings: JSON.parse(JSON.stringify(action.settings)) };

    case constants.SET_RHS_POSE_NAVIGATION_CONFIG:
      return {
        ...state,
        rhsPoseNavigationConfig: normalizeRhsPoseNavigationConfig({
          ...state.rhsPoseNavigationConfig,
          ...action.config
        })
      };

    case constants.SET_TO_BE_DISPLAYED_LIST:
      return { ...state, toBeDisplayedList: action.toBeDisplayedList };

    case constants.APPEND_TO_BE_DISPLAYED_LIST:
      return { ...state, toBeDisplayedList: [...state.toBeDisplayedList, action.item] };

    case constants.APPEND_TO_BE_DISPLAYED_LIST_BULK:
      return { ...state, toBeDisplayedList: [...state.toBeDisplayedList, ...action.items] };

    case constants.REMOVE_FROM_TO_BE_DISPLAYED_LIST:
      return {
        ...state,
        toBeDisplayedList: state.toBeDisplayedList.filter(
          item => item.id !== action.item.id || item.type !== action.item.type
        )
      };

    case constants.UPDATE_IN_TO_BE_DISPLAYED_LIST:
      return {
        ...state,
        toBeDisplayedList: state.toBeDisplayedList.map(item => {
          if (item.id === action.item.id && item.type === action.item.type) {
            return { ...item, ...action.item };
          }
          return item;
        })
      };

    case constants.SET_SCROLL_FIRED_FOR_LHS: {
      return { ...state, isScrollFiredForLHS: action.isFired };
    }
    case constants.SET_TO_BUY_LIST:
      return Object.assign({}, state, {
        to_buy_list: action.to_buy_list
      });

    case constants.SET_TARGET_TO_EDIT:
      return { ...state, targetToEdit: { ...action.target } };

    case constants.APPEND_TO_BUY_LIST:
      const current_to_buy_list = state.to_buy_list.slice();
      let exists = false;
      for (let current_to_buy_item in current_to_buy_list) {
        if (current_to_buy_list[current_to_buy_item].smiles === action.item.smiles) {
          exists = true;
          if (current_to_buy_list[current_to_buy_item].class !== action.item.class) {
            Object.assign(current_to_buy_list[current_to_buy_item], { class: action.item.class });
          }
        }
      }
      if (exists === false) {
        current_to_buy_list.push(action.item);
      }
      return Object.assign({}, state, {
        to_buy_list: current_to_buy_list
      });

    case constants.SET_VECTOR_LIST:
      return Object.assign({}, state, {
        vector_list: action.vector_list
      });

    case constants.REMOVE_FROM_TO_BUY_LIST:
      const to_buy_list = state.to_buy_list.slice();
      let itemIndex = -1;
      for (var item in to_buy_list) {
        if (to_buy_list[item].smiles === action.item.smiles) {
          itemIndex = item;
          break;
        }
      }
      if (itemIndex !== -1) {
        to_buy_list.splice(itemIndex, 1);
        return Object.assign({}, state, { to_buy_list: to_buy_list });
      } else {
        return Object.assign({}, state);
      }

    case constants.SET_CURRENT_VECTOR:
      return Object.assign({}, state, {
        currentVector: action.payload
      });

    case constants.SET_FRAGMENT_DISPLAY_LIST:
      let newFragmentSet = new Set();
      action.fragmentDisplayList.forEach(f => {
        newFragmentSet.add(f);
      });

      return Object.assign({}, state, {
        fragmentDisplayList: [...newFragmentSet]
      });

    case constants.APPEND_FRAGMENT_DISPLAY_LIST:
      return Object.assign({}, state, {
        fragmentDisplayList: [...new Set([...state.fragmentDisplayList, action.item.id])]
      });

    case constants.REMOVE_FROM_FRAGMENT_DISPLAY_LIST:
      let diminishedFragmentList = new Set(state.fragmentDisplayList);
      diminishedFragmentList.delete(action.item.id);
      return Object.assign({}, state, {
        fragmentDisplayList: [...diminishedFragmentList]
      });

    case constants.SET_PROTEIN_LIST:
      let newProteinList = new Set();
      action.proteinList.forEach(f => {
        newProteinList.add(f);
      });
      return Object.assign({}, state, { proteinList: [...newProteinList] });

    case constants.APPEND_PROTEIN_LIST:
      return Object.assign({}, state, { proteinList: [...new Set([...state.proteinList, action.item.id])] });

    case constants.REMOVE_FROM_PROTEIN_LIST:
      let diminishedProteinList = new Set(state.proteinList);
      diminishedProteinList.delete(action.item.id);
      return Object.assign({}, state, { proteinList: [...diminishedProteinList] });

    case constants.SET_ARTEFACTS_CHAIN_LIST:
      let newArtefactsChainList = new Set();
      action.artefactsChainList.forEach(f => {
        newArtefactsChainList.add(f);
      });
      return Object.assign({}, state, { artefactsChainList: [...newArtefactsChainList] });

    case constants.APPEND_ARTEFACTS_CHAIN_LIST:
      return Object.assign({}, state, {
        artefactsChainList: [...new Set([...state.artefactsChainList, action.item.id])]
      });

    case constants.REMOVE_FROM_ARTEFACTS_CHAIN_LIST:
      let diminishedArtefactsChainList = new Set(state.artefactsChainList);
      diminishedArtefactsChainList.delete(action.item.id);
      return Object.assign({}, state, { artefactsChainList: [...diminishedArtefactsChainList] });

    case constants.SET_COMPLEX_LIST:
      let newComplexList = new Set();
      action.complexList.forEach(f => {
        newComplexList.add(f);
      });
      return Object.assign({}, state, { complexList: [...newComplexList] });

    case constants.APPEND_COMPLEX_LIST:
      return Object.assign({}, state, { complexList: [...new Set([...state.complexList, action.item.id])] });

    case constants.REMOVE_FROM_COMPLEX_LIST:
      let diminishedComplexList = new Set(state.complexList);
      diminishedComplexList.delete(action.item.id);
      return Object.assign({}, state, { complexList: [...diminishedComplexList] });

    case constants.SET_OPEN_OBSERVATIONS_DIALOG:
      return { ...state, isObservationDialogOpen: action.isOpen };

    case constants.SET_POSE_ID_FOR_OBSERVATIONS_DIALOG:
      return {
        ...state,
        poseIdForObservationsDialog: action.poseId
      };

    case constants.SET_OBSERVATIONS_DIALOG_SIDE:
      return { ...state, observationsDialogSide: action.side };

    case constants.SET_IS_OBS_INSPIRATION_DIALOG_OPEN:
      return { ...state, isObsInspirationDialogOpen: action.open };

    case constants.SET_OBS_INSPIRATION_DIALOG_OBS_IDS:
      return { ...state, obsInspirationDialogObsIds: [...(action.ids || [])] };

    case constants.SET_OBS_INSPIRATION_DIALOG_POSE_ID:
      return { ...state, obsInspirationDialogPoseId: action.poseId };

    case constants.SET_OBSERVATIONS_FOR_LHS_CMP: {
      const observations = action.observations || [];
      const previous = state.observationsForLHSCmp || [];
      if (previous.length === observations.length && previous.every((item, index) => item === observations[index])) {
        return state;
      }
      return { ...state, observationsForLHSCmp: [...observations] };
    }

    case constants.UPDATE_MOL_IN_LHS_OBSERVATIONS:
      let newList = [...state.observationsForLHSCmp];
      const indexOfMol = newList.findIndex(m => m.id === action.mol.id);
      if (indexOfMol >= 0) {
        newList[indexOfMol] = { ...action.mol };
        return { ...state, observationsForLHSCmp: [...newList] };
      } else {
        return state;
      }

    case constants.SET_SURFACE_LIST:
      let newSurfaceList = new Set();
      action.surfaceList.forEach(f => {
        newSurfaceList.add(f);
      });
      return Object.assign({}, state, { surfaceList: [...newSurfaceList] });

    case constants.APPEND_SURFACE_LIST:
      return Object.assign({}, state, { surfaceList: [...new Set([...state.surfaceList, action.item.id])] });

    case constants.REMOVE_FROM_SURFACE_LIST:
      let diminishedSurfaceList = new Set(state.surfaceList);
      diminishedSurfaceList.delete(action.item.id);
      return Object.assign({}, state, { surfaceList: [...diminishedSurfaceList] });

    case constants.APPEND_DENSITY_TYPE:
      return { ...state, densityListType: [...state.densityListType, action.item] };

    case constants.REMOVE_DENSITY_TYPE:
      let filteredList = state.densityListType.filter(d => d.id !== action.item.id);
      return { ...state, densityListType: [...filteredList] };

    case constants.SET_DENSITY_LIST:
      let newDensityList = new Set();
      action.densityList.forEach(f => {
        newDensityList.add(f);
      });
      return Object.assign({}, state, { densityList: [...newDensityList] });

    case constants.APPEND_DENSITY_LIST:
      return { ...state, densityList: [...state.densityList.filter(d => d.id !== action.item.id), action.item] };

    case constants.REMOVE_FROM_DENSITY_LIST: {
      const newDensityList = state.densityList.filter(d => d.id !== action.item.id);
      return { ...state, densityList: [...newDensityList] };
    }

    case constants.SET_QUALITY_LIST:
      let newQualityList = new Set();
      action.qualityList.forEach(f => {
        newQualityList.add(f);
      });
      return Object.assign({}, state, { qualityList: [...newQualityList] });

    case constants.APPEND_QUALITY_LIST:
      return Object.assign({}, state, { qualityList: [...new Set([...state.qualityList, action.item.id])] });

    case constants.REMOVE_FROM_QUALITY_LIST:
      let diminishedQualityList = new Set(state.qualityList);
      diminishedQualityList.delete(action.item.id);
      return Object.assign({}, state, { qualityList: [...diminishedQualityList] });

    case constants.APPEND_INFORMATION_LIST:
      return Object.assign({}, state, { informationList: [...new Set([...state.informationList, action.item.id])] });

    case constants.REMOVE_FROM_INFORMATION_LIST:
      let diminishedInformationList = new Set(state.informationList);
      diminishedInformationList.delete(action.item.id);
      return Object.assign({}, state, { informationList: [...diminishedInformationList] });

    case constants.SET_TAG_EDITOR_OPEN:
      return { ...state, tagEditorOpened: action.isOpen };

    case constants.SET_TAG_EDITOR_OPEN_OBS:
      return { ...state, tagEditorOpenedObs: action.isOpen };

    case constants.SET_MOLECULE_FOR_TAG_EDIT:
      return { ...state, molForTagEdit: [...action.molIds] };

    case constants.SWITCH_TAG_FILTERING_MODE:
      return { ...state, tagFilteringMode: action.mode };

    case constants.SET_LHS_COMPOUNDS_INITIALIZED:
      return { ...state, areLSHCompoundsInitialized: action.isInitialized };

    case constants.SET_RHS_COMPOUNDS_INITIALIZED:
      return { ...state, areRHSCompoundsInitialized: action.isInitialized };

    case constants.SET_VECTOR_ON_LIST:
      let newVectorOnList = new Set();

      action.vectorOnList.forEach(v => {
        newVectorOnList.add(v);
      });
      return Object.assign({}, state, { vectorOnList: [...newVectorOnList] });

    case constants.APPEND_VECTOR_ON_LIST:
      return Object.assign({}, state, { vectorOnList: [...new Set([...state.vectorOnList, action.item.id])] });

    case constants.REMOVE_FROM_VECTOR_ON_LIST:
      let diminishedVectorOnList = new Set(state.vectorOnList);
      diminishedVectorOnList.delete(action.item.id);
      return Object.assign({}, state, {
        vectorOnList: [...diminishedVectorOnList],
        currentVector: action.item.id === state.currentVector ? null : state.currentVector
      });

    case constants.RELOAD_SELECTION_REDUCER:
      let newFraments = new Set();
      (action.payload.fragmentDisplayList || []).forEach(f => {
        newFraments.add(f);
      });
      let newProteins = new Set();
      (action.payload.proteinList || []).forEach(p => {
        newProteins.add(p);
      });
      let newComplexes = new Set();
      (action.payload.complexList || []).forEach(c => {
        newComplexes.add(c);
      });
      let newSurfaces = new Set();
      (action.payload.surfaceList || []).forEach(s => {
        newSurfaces.add(s);
      });
      let newDensities = new Set();
      (action.payload.densityList || []).forEach(d => {
        newDensities.add(d);
      });
      let newVectors = new Set();
      (action.payload.vectorOnList || []).forEach(v => {
        newVectors.add(v);
      });
      let newArtefactsChain = new Set();
      (action.payload.artefactsChainList || []).forEach(v => {
        newArtefactsChain.add(v);
      });

      return Object.assign({}, state, {
        ...normalizeReviewSelection(action.payload),
        reviewRevision: (state.reviewRevision || 0) + 1,
        unifiedFilter: {
          ...action.payload.unifiedFilter,
          rhs: {
            ...normalizeReviewSelection(action.payload).unifiedFilter.rhs,
            resetVersion: (state.unifiedFilter?.rhs?.resetVersion || 0) + 1
          }
        },
        rhsPoseNavigationConfig: normalizeRhsPoseNavigationConfig(action.payload.rhsPoseNavigationConfig),
        fragmentDisplayList: [...newFraments],
        proteinList: [...newProteins],
        complexList: [...newComplexes],
        surfaceList: [...newSurfaces],
        densityList: [...newDensities],
        vectorOnList: [...newVectors],
        artefactsChainList: [...newArtefactsChain],
        proteinSettings: [...(action.payload.proteinSettings || [])]
      });

    case constants.RESET_SELECTION_STATE:
      const {
        vector_list,
        fragmentDisplayList,
        proteinList,
        complexList,
        surfaceList,
        densityList,
        densityListType,
        densityListCustom,
        qualityList,
        vectorOnList,
        artefactsChainList,
        informationList
      } = state;
      const newState = {
        ...INITIAL_STATE,
        vector_list,
        fragmentDisplayList,
        proteinList,
        complexList,
        surfaceList,
        densityList,
        densityListType,
        densityListCustom,
        qualityList,
        vectorOnList,
        artefactsChainList,
        informationList
      };
      return newState;

    case constants.SET_MOL_GROUP_SELECTION:
      return Object.assign({}, state, {
        mol_group_selection: action.mol_group_selection
      });
    case constants.SET_OBJECT_SELECTION:
      return Object.assign({}, state, {
        object_selection: action.payload
      });

    case constants.SET_FILTER:
      return Object.assign({}, state, {
        filter: action.payload
      });

    case constants.SET_TARGET_FILTER:
      return Object.assign({}, state, {
        targetFilter: action.payload
      });

    case constants.RESET_COMPOUNDS_OF_VECTORS:
      return Object.assign({}, state, {
        compoundsOfVectors: null
      });

    case constants.UPDATE_VECTOR_COMPOUNDS:
      let compoundsOfVectors = JSON.parse(JSON.stringify(state.compoundsOfVectors));
      if (!compoundsOfVectors) {
        compoundsOfVectors = {};
      }
      compoundsOfVectors[action.payload.key] = action.payload.value;

      return Object.assign({}, state, {
        compoundsOfVectors: compoundsOfVectors
      });

    case constants.RESET_BOND_COLOR_MAP_OF_VECTORS:
      return Object.assign({}, state, {
        bondColorMapOfVectors: null
      });

    case constants.UPDATE_BOND_COLOR_MAP_OF_COMPOUNDS:
      let bondColorMapOfVectors = JSON.parse(JSON.stringify(state.bondColorMapOfVectors));
      if (!bondColorMapOfVectors) {
        bondColorMapOfVectors = {};
      }
      bondColorMapOfVectors[action.payload.key] = action.payload.value;

      return Object.assign({}, state, {
        bondColorMapOfVectors
      });

    case constants.SET_SELECTED_ALL:
      return Object.assign({}, state, {
        moleculeAllSelection: [...new Set([...state.moleculeAllSelection, action.item.id])]
      });

    case constants.SET_DESELECTED_ALL:
      let selectedMolecules = new Set(state.moleculeAllSelection);
      selectedMolecules.delete(action.item.id);
      return Object.assign({}, state, {
        moleculeAllSelection: [...selectedMolecules]
      });

    case constants.SET_SELECTED_BY_TYPE:
      return Object.assign({}, state, {
        moleculeAllTypeSelection: action.payload.type
      });

    case constants.SET_DESELECTED_ALL_BY_TYPE:
      return Object.assign({}, state, {
        moleculeAllTypeSelection: action.payload.type
      });

    case constants.SET_HIDE_ALL:
      //what is this????
      return state;

    case constants.SET_SELECTED_TAG_LIST:
      let newSelectedTagList = new Set();
      action.selectedTagList.forEach(f => {
        newSelectedTagList.add(f);
      });
      return Object.assign({}, state, { selectedTagList: [...newSelectedTagList] });

    case constants.APPEND_SELECTED_TAG_LIST:
      return Object.assign({}, state, { selectedTagList: [...new Set([...state.selectedTagList, action.item])] });

    case constants.REMOVE_FROM_SELECTED_TAG_LIST:
      let diminishedSelectedTagList = new Set(state.selectedTagList);
      // TODO sometimes tag object changes for its updated version
      // handle it here or replace it in set in every place of change?
      if (diminishedSelectedTagList.has(action.item)) {
        diminishedSelectedTagList.delete(action.item);
      } else {
        let tagToDelete = null;
        diminishedSelectedTagList.forEach(tag => {
          if (tag.id === action.item.id) {
            tagToDelete = tag;
          }
        });
        if (tagToDelete) {
          diminishedSelectedTagList.delete(tagToDelete);
        }
      }
      return Object.assign({}, state, { selectedTagList: [...diminishedSelectedTagList] });

    case constants.SET_IS_TAG_GLOBAL_EDIT:
      return { ...state, isGlobalEdit: action.isGlobalEdit };

    case constants.SET_MOL_LIST_TO_EDIT:
      return { ...state, moleculesToEdit: [...action.list] };

    case constants.APPEND_TO_MOL_LIST_TO_EDIT:
      return { ...state, moleculesToEdit: [...state.moleculesToEdit, action.molId] };

    case constants.REMOVE_FROM_MOL_LIST_TO_EDIT:
      let reducedMolListToEdit = state.moleculesToEdit.filter(mid => mid !== action.molId);
      return { ...state, moleculesToEdit: [...reducedMolListToEdit] };

    case constants.SET_TAG_TO_EDIT: {
      return Object.assign({}, state, {
        tagToEdit: action.tagToEdit
      });
    }

    case constants.SET_DISPLAY_ALL_MOLECULES: {
      return { ...state, displayAllMolecules: action.displayAllMolecules };
    }

    case constants.SET_DISPLAY_UNTAGGED_MOLECULES: {
      return { ...state, displayUntaggedMolecules: action.displayUntaggedMolecules };
    }

    case constants.SET_NEXT_X_MOLECULES:
      return { ...state, nextXMolecules: action.nextXMolecules };

    case constants.SET_SHOW_DISPLAYED_MOLECULES: {
      const side = action.side === 'rhs' ? 'RHS' : 'LHS';
      return {
        ...state,
        ...(action.side === 'rhs' ? {} : { showDisplayedMolecules: action.showDisplayedMolecules }),
        [`showDisplayedMolecules${side}`]: action.showDisplayedMolecules
      };
    }

    case constants.SET_ASSIGN_TAGS_VIEW:
      return { ...state, assignTagView: action.payload };

    case constants.SET_TAG_DETAIL_VIEW:
      return { ...state, tagDetailView: action.payload };

    // Side-specific tag filtering actions
    case constants.SET_LHS_TAG_FILTERING_MODE:
      return { ...state, lhs_tagFilteringMode: action.mode };

    case constants.SET_RHS_TAG_FILTERING_MODE:
      return { ...state, rhs_tagFilteringMode: action.mode };

    case constants.SET_LHS_DISPLAY_ALL_MOLECULES:
      return { ...state, lhs_displayAllMolecules: action.displayAllMolecules };

    case constants.SET_RHS_DISPLAY_ALL_MOLECULES:
      return { ...state, ...leaveRhsActiveOnly(state), rhs_displayAllMolecules: action.displayAllMolecules };

    case constants.SET_LHS_DISPLAY_UNTAGGED_MOLECULES:
      return { ...state, lhs_displayUntaggedMolecules: action.displayUntaggedMolecules };

    case constants.SET_RHS_DISPLAY_UNTAGGED_MOLECULES:
      return { ...state, ...leaveRhsActiveOnly(state), rhs_displayUntaggedMolecules: action.displayUntaggedMolecules };

    case constants.SET_LHS_TAG_DETAIL_VIEW:
      return { ...state, lhs_tagDetailView: action.tagDetailView };

    case constants.SET_RHS_TAG_DETAIL_VIEW:
      return { ...state, rhs_tagDetailView: action.tagDetailView };

    case constants.SET_LHS_SELECTED_TAGS:
      return { ...state, lhs_selectedTagList: action.tagList };

    case constants.SET_RHS_SELECTED_TAGS:
      return { ...state, ...leaveRhsActiveOnly(state), rhs_selectedTagList: action.tagList };

    case constants.APPEND_LHS_SELECTED_TAG:
      return { ...state, lhs_selectedTagList: [...new Set([...state.lhs_selectedTagList, action.item])] };

    case constants.APPEND_RHS_SELECTED_TAG:
      return {
        ...state,
        ...leaveRhsActiveOnly(state),
        rhs_selectedTagList: [...new Set([...state.rhs_selectedTagList, action.item])]
      };

    case constants.REMOVE_LHS_SELECTED_TAG: {
      let filtered = new Set(state.lhs_selectedTagList);
      if (filtered.has(action.item)) {
        filtered.delete(action.item);
      } else {
        let tagToDelete = null;
        filtered.forEach(tag => {
          if (tag.id === action.item.id) {
            tagToDelete = tag;
          }
        });
        if (tagToDelete) {
          filtered.delete(tagToDelete);
        }
      }
      return { ...state, lhs_selectedTagList: [...filtered] };
    }

    case constants.REMOVE_RHS_SELECTED_TAG: {
      let filtered = new Set(state.rhs_selectedTagList);
      if (filtered.has(action.item)) {
        filtered.delete(action.item);
      } else {
        let tagToDelete = null;
        filtered.forEach(tag => {
          if (tag.id === action.item.id) {
            tagToDelete = tag;
          }
        });
        if (tagToDelete) {
          filtered.delete(tagToDelete);
        }
      }
      return { ...state, ...leaveRhsActiveOnly(state), rhs_selectedTagList: [...filtered] };
    }

    case constants.SET_RESIZABLE_LAYOUT:
      return Object.assign({}, state, { resizableLayout: action.payload });

    case constants.SET_IS_LHS_CMP_TAG_EDIT:
      return { ...state, isLHSCmpTagEdit: action.isLHSCmpTagEdit };

    case constants.SET_RHS_WIDTH:
      return Object.assign({}, state, { rhsWidth: action.payload });

    case constants.ADD_TOAST_MESSAGE:
      return { ...state, toastMessages: [...state.toastMessages, { ...action.toastMessage }] };

    case constants.SET_TOAST_MESSAGES:
      return { ...state, toastMessages: [...action.toastMessages] };

    case constants.HIDE_INACTIVE_RHS_OBSERVATIONS:
      return {
        ...state,
        rhs_selectedTagList: [],
        rhs_displayAllMolecules: false,
        rhs_displayUntaggedMolecules: false,
        unifiedFilter: { ...state.unifiedFilter, rhs: action.model }
      };

    case constants.SHOW_ALL_RHS_OBSERVATIONS:
      return {
        ...state,
        rhs_selectedTagList: action.tags,
        rhs_displayAllMolecules: true,
        rhs_displayUntaggedMolecules: false,
        isCoordinateFilterAppliedRHS: false,
        coordinateFilterResultsRHS: [],
        sphereCoordinatesRHS: null,
        coordinateRadiusRHS: '',
        unifiedFilter: { ...state.unifiedFilter, rhs: action.model }
      };

    case constants.SET_UNIFIED_FILTER_ITEM:
      const unifiedFilter = { ...state.unifiedFilter };
      unifiedFilter[action.key] = { ...action.value };
      return { ...state, unifiedFilter: JSON.parse(JSON.stringify(unifiedFilter)) };

    case constants.SET_ACTIVE_COORDINATE_FILTER_SIDE:
      return {
        ...state,
        activeCoordinateFilterSide: action.side === 'rhs' ? 'rhs' : 'lhs'
      };

    case constants.SET_COORDINATE_FILTER_RESULTS:
      const coordinateResultsSide = action.side === 'rhs' ? 'RHS' : 'LHS';
      return {
        ...state,
        activeCoordinateFilterSide: action.side === 'rhs' ? 'rhs' : 'lhs',
        coordinateFilterResults: action.results,
        [`coordinateFilterResults${coordinateResultsSide}`]: action.results
      };

    case constants.SET_IS_COORDINATE_FILTER_APPLIED:
      const coordinateAppliedSide = action.side === 'rhs' ? 'RHS' : 'LHS';
      return {
        ...state,
        activeCoordinateFilterSide: action.side === 'rhs' ? 'rhs' : 'lhs',
        isCoordinateFilterApplied: action.isApplied,
        [`isCoordinateFilterApplied${coordinateAppliedSide}`]: action.isApplied
      };

    case constants.SET_SPHERE_COORDINATE:
      const sphereCoordinateSide = action.side === 'rhs' ? 'RHS' : 'LHS';
      return {
        ...state,
        activeCoordinateFilterSide: action.side === 'rhs' ? 'rhs' : 'lhs',
        sphereCoordinates: action.coordinate,
        [`sphereCoordinates${sphereCoordinateSide}`]: action.coordinate
      };

    case constants.SET_COORDINATE_RADIUS:
      const coordinateRadiusSide = action.side === 'rhs' ? 'RHS' : 'LHS';
      return {
        ...state,
        activeCoordinateFilterSide: action.side === 'rhs' ? 'rhs' : 'lhs',
        coordinateRadius: action.radius,
        [`coordinateRadius${coordinateRadiusSide}`]: action.radius
      };

    case constants.SET_SPHERE_RENDERED:
      const sphereRenderedSide = action.side === 'rhs' ? 'RHS' : 'LHS';
      return {
        ...state,
        activeCoordinateFilterSide: action.side === 'rhs' ? 'rhs' : 'lhs',
        sphereRendered: action.isRendered,
        [`sphereRendered${sphereRenderedSide}`]: action.isRendered
      };

    case constants.SET_PROTEIN_SETTINGS:
      return Object.assign({}, state, { proteinSettings: [...action.item] });

    case constants.APPEND_PROTEIN_SETTINGS:
      return Object.assign({}, state, {
        proteinSettings: [
          ...state.proteinSettings.filter(item => item.id !== action.item.id),
          { ...action.item }
        ]
      });

    case constants.REMOVE_FROM_PROTEIN_SETTINGS:
      return Object.assign({}, state, {
        proteinSettings: state.proteinSettings.filter(item => item.id !== action.item.id)
      });

    // Cases like: @@redux/INIT
    default:
      return state;
  }
}
