import { updateLHSCompound, updateMoleculeInMolLists } from '../../../reducers/api/actions';
import { updateMoleculeInLHSObservations } from '../../../reducers/selection/actions';
import {
  addObservationsToPose,
  copyPoseToPoseDTO,
  createNewPose,
  getAllCompatiblePoses,
  removeObservationsFromPose,
  updateObservationsInPose,
  updatePose
} from './redux/dispatchActions';

const findObservationPose = (poses, observation) => poses.find(pose => pose.id === observation.pose);

// Both navigators edit persisted poses here. A projected row ID only identifies the dialog's anchor.
export const persistedObservationPoseOperations = {
  selectPoses: state => state.apiReducers.lhs_compounds_list,
  findObservationPose,

  getCompatiblePoses: (poses, observation) => dispatch => {
    if (!observation) return [];
    const source = findObservationPose(poses, observation);
    if (source) return dispatch(getAllCompatiblePoses(source.compound, source.canon_site, source.id));
  },

  setMainObservation: (pose, observation) => dispatch => {
    pose.main_site_observation = observation.id;
    return dispatch(updatePose(copyPoseToPoseDTO(pose))).then(() => {
      dispatch(updateLHSCompound(pose));
      return pose;
    });
  },

  createFromSelection: (source, observationIds) => dispatch => {
    const remainingPose = dispatch(removeObservationsFromPose(source, observationIds));
    return dispatch(createNewPose(remainingPose.canon_site, observationIds));
  },

  moveToPose: (poses, source, destinationId, observationIds) => async dispatch => {
    const destination = poses.find(pose => pose.id === destinationId);
    dispatch(removeObservationsFromPose(source, observationIds));
    const updatedPose = await dispatch(addObservationsToPose(destination, observationIds));
    dispatch(updateObservationsInPose(updatedPose, observationIds));
    return updatedPose;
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
