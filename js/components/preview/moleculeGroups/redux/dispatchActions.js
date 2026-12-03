import { setMoleculeOrientations } from '../../../../reducers/ngl/actions';
import { setMolGroupOff } from '../../../../reducers/api/actions';

export const clearAfterDeselectingMoleculeGroup = ({ molGroupId }) => dispatch => {
  // remove all molecule orientations
  dispatch(setMoleculeOrientations({}));
  dispatch(setMolGroupOff(molGroupId));
};
