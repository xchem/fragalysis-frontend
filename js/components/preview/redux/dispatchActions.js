import { generateProteinObject } from '../../nglView/generatingObjects';
import { SUFFIX, VIEWS } from '../../../constants/constants';
import { loadObject, setOrientation } from '../../../reducers/ngl/dispatchActions';
import { reloadSummaryReducer } from '../summary/redux/actions';
import { reloadCompoundsReducer } from '../compounds/redux/actions';
import { reloadMoleculeReducer } from '../molecule/redux/actions';
import { setProteinLoadingState } from '../../../reducers/ngl/actions';
import { setProteinIsLoaded, setProteinIsLoading } from '../../../reducers/api/actions';
import { getProjectsForTarget } from '../utils';
import { asViewerAdapter } from '../../../viewer';

const loadProtein = nglView => (dispatch, getState) => {
  const state = getState();
  const target_on = state.apiReducers.target_on;
  const targetIdList = state.apiReducers.target_id_list;

  if (target_on !== undefined && targetIdList && nglView && nglView.id && nglView.stage) {
    let targetData = null;
    targetIdList.forEach(thisTarget => {
      if (thisTarget.id === target_on && targetData === null) {
        targetData = thisTarget;
      }
    });
    if (!targetData.template_protein) return;
    const targObject = generateProteinObject(targetData);
    if (targObject) {
      let newParams = { display_div: nglView.id };
      if (nglView.id === VIEWS.MAJOR_VIEW) {
        newParams.name = targObject.name + SUFFIX.MAIN;
      }
      return dispatch(loadObject({ target: Object.assign({}, targObject, newParams), stage: nglView.stage }));
    }
  }
  // return Promise.reject('Cannot load Protein to NGL View ID ', nglView.id);
};

export const shouldLoadProtein = ({
  nglViewList,
  isStateLoaded,
  routeProjectID,
  routeSnapshotID,
  currentSnapshotID,
  isLoadingCurrentSnapshot
}) => (dispatch, getState) => {
  const state = getState();
  const targetIdList = state.apiReducers.target_id_list;
  const targetOnId = state.apiReducers.target_on;

  const proteinIsLoading = state.apiReducers.proteinIsLoading;
  const proteinIsLoaded = state.apiReducers.proteinIsLoaded;

  if (proteinIsLoading || proteinIsLoaded) return;

  const targetOn = targetIdList.find(target => target.id === targetOnId);

  const isRestoring = false; //state.trackingReducers.isActionRestoring;
  if (
    targetIdList &&
    targetIdList.length > 0 &&
    nglViewList &&
    nglViewList.length > 0 &&
    isLoadingCurrentSnapshot === false
  ) {
    //  1. Generate new protein or skip this action and everything will be loaded from project actions
    // if (!isStateLoaded && currentSnapshotID === null && !routeSnapshotID) {
    dispatch(setProteinLoadingState(false));
    dispatch(setProteinIsLoading(true));
    Promise.all(
      nglViewList.map(nglView =>
        dispatch(loadProtein(nglView))?.finally(() => {
          dispatch(setOrientation(nglView.id, asViewerAdapter(nglView.stage).getOrientation()));
        })
      )
    )
      .then(() => {
        dispatch(setProteinLoadingState(true));
        dispatch(setProteinIsLoading(false));
        dispatch(setProteinIsLoaded(true));
      })
      .catch(error => {
        dispatch(setProteinLoadingState(false));
        throw new Error(error);
      });
    // } else if (
    //   currentSnapshotID !== null &&
    //   (!routeSnapshotID || routeSnapshotID === currentSnapshotID.toString()) &&
    //   isRestoring === true
    // ) {
    //   // dispatch(restoreAfterTargetActions(nglViewList, routeProjectID, currentSnapshotID));
    // }

    if (targetOn !== undefined) {
      document.title = targetOn?.display_name
        ? targetOn.display_name
        : targetOn?.title
        ? targetOn.title
        : 'Unknown' + ': Fragalysis';
    }
  }
};

export const reloadPreviewReducer = newState => dispatch => {
  dispatch(reloadSummaryReducer(newState.summary));
  dispatch(reloadCompoundsReducer(newState.compounds));
  dispatch(reloadMoleculeReducer(newState.molecule));
};

export const getProjectsForSelectedTarget = () => (dispatch, getState) => {
  const state = getState();

  const targetOn = state.apiReducers.target_on;
  const allTargets = state.apiReducers.target_id_list;
  const currentTarget = allTargets?.find(t => t.id === targetOn);
  const projects = state.targetReducers.projects;

  return getProjectsForTarget(currentTarget, projects);
};

export const getProjectsForTargetDisp = targetName => (dispatch, getState) => {
  const state = getState();
  const projects = state.targetReducers.projects;
  const targets = state.apiReducers.target_id_list;
  const target = targets?.find(t => t.title === targetName);

  return getProjectsForTarget(target, projects);
};

export const getProjectForProjectName = projectName => (dispatch, getState) => {
  const state = getState();

  const projects = state.targetReducers.projects;

  return projects?.find(p => p.target_access_string === projectName);
};
