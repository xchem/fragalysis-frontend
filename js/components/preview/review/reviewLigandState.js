import { VIEWS } from '../../../constants/constants';
import { OBJECT_TYPE } from '../../nglView/constants';
import { NGL_OBJECTS } from '../../../reducers/ngl/constants';

export const getReviewLigandIntent = (queue, id) =>
  [...(queue || [])].reverse().find(item => String(item.id) === String(id) && item.type === NGL_OBJECTS.LIGAND);

export const getReviewLigandName = (state, item, globalOnly = false, requireReady = true) => {
  const globalName = `${item.observation.code || item.observation.virtual_name}_${OBJECT_TYPE.LIGAND}`;
  const matches = Object.entries(state.nglReducers?.objectsInView || {}).filter(([name, object]) => {
    if (
      !object ||
      String(object.moleculeId) !== String(item.id) ||
      (object.display_div && object.display_div !== VIEWS.MAJOR_VIEW) ||
      (object.OBJECT_TYPE ? object.OBJECT_TYPE !== OBJECT_TYPE.LIGAND : !name.includes('_LIGAND')) ||
      (globalOnly && name !== globalName) ||
      !object.representations?.some(
        representation => representation && representation.visible !== false && representation.params?.visible !== false
      )
    )
      return false;
    const datasetId = Object.keys(state.datasetsReducers?.toBeDisplayedList || {}).find(
      id => name === `${globalName}_${id}`
    );
    const queue =
      datasetId === undefined
        ? state.selectionReducers.toBeDisplayedList
        : state.datasetsReducers.toBeDisplayedList[datasetId];
    const intent = getReviewLigandIntent(queue, item.id);
    return !requireReady || !intent || (intent.display !== false && intent.rendered === true);
  });
  return (matches.find(([name]) => name === globalName) || matches[0])?.[0];
};
