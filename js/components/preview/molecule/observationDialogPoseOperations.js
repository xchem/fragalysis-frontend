import {
  setRHSCompoundsList,
  updateLHSCompound,
  updateMoleculeInMolLists,
  updateRHSCompound
} from '../../../reducers/api/actions';
import { updateMoleculeInLHSObservations } from '../../../reducers/selection/actions';
import {
  addObservationsToPose,
  copyPoseToPoseDTO,
  createNewPose,
  removeObservationsFromPose,
  updatePose
} from './redux/dispatchActions';

const findObservationPose = (poses, observation) => poses.find(pose => pose.id === observation.pose);

const getCompatiblePoses = (poses, source) =>
  source
    ? poses.filter(
        pose => pose.id !== source.id && pose.compound === source.compound && pose.canon_site === source.canon_site
      )
    : [];

const setMainObservation = updateCompound => (pose, observation) => async dispatch => {
  const updated = { ...pose, main_site_observation: observation.id };
  await dispatch(updatePose(copyPoseToPoseDTO(updated)));
  dispatch(updateCompound(updated));
  return updated;
};

export const persistedObservationPoseOperations = {
  selectPoses: state => state.apiReducers.lhs_compounds_list,
  findObservationPose,
  getCompatiblePoses,
  setMainObservation: setMainObservation(updateLHSCompound),

  createFromSelection: (source, observations) => dispatch => {
    const observationIds = observations.map(obs => obs.id);
    const remainingPose = dispatch(removeObservationsFromPose(source, observationIds));
    return dispatch(createNewPose(remainingPose.canon_site, observations));
  },

  moveToPose: (poses, source, destinationId, observations) => dispatch => {
    const observationIds = observations.map(obs => obs.id);
    const destination = poses.find(pose => pose.id === destinationId);
    dispatch(removeObservationsFromPose(source, observationIds));
    return dispatch(addObservationsToPose(destination, observations));
  },

  updateTaggedObservation: (poses, observation) => dispatch => {
    const memberPose = poses.find(pose => pose.site_observations.includes(observation.id));
    const updatedPose = { ...memberPose };
    const index = updatedPose.associatedObs.findIndex(obs => obs.id === observation.id);
    if (index >= 0) {
      updatedPose.associatedObs[index] = observation;
      dispatch(updateLHSCompound(updatedPose));
    }
    dispatch(updateMoleculeInMolLists(observation));
    dispatch(updateMoleculeInLHSObservations(observation));
  }
};

const removeDesignObservations = (source, observations) => (dispatch, getState) => {
  const poses = getState().apiReducers.rhs_compounds_list;
  const current = poses.find(pose => pose.id === source.id);
  if (current) {
    const removeEmptyPose = () => setRHSCompoundsList(poses.filter(pose => pose.id !== source.id));
    dispatch(
      removeObservationsFromPose(
        current,
        observations.map(obs => obs.id),
        updateRHSCompound,
        removeEmptyPose
      )
    );
  }
};

export const designObservationPoseOperations = {
  selectPoses: state => state.apiReducers.rhs_compounds_list,
  findObservationPose: (poses, observation) =>
    poses.find(pose => pose.id === observation.pose && pose.site_observations?.includes(observation.id)),
  getCompatiblePoses,
  setMainObservation: setMainObservation(updateRHSCompound),

  createFromSelection: (source, observations) => async dispatch => {
    const created = await dispatch(createNewPose(source.canon_site, observations, updateRHSCompound));
    dispatch(removeDesignObservations(source, observations));
    return created;
  },

  moveToPose: (poses, source, destinationId, observations) => async dispatch => {
    const destination = poses.find(pose => pose.id === destinationId);
    const updated = await dispatch(addObservationsToPose(destination, observations, updateRHSCompound));
    dispatch(removeDesignObservations(source, observations));
    return updated;
  }
};
