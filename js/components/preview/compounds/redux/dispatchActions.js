import { AUX_VECTOR_SELECTOR_DATASET_ID } from './constants';
import { updateFilterShowedScoreProperties } from '../../../datasets/redux/actions';

export const prepareFakeFilterData = () => (dispatch, getState) => {
  dispatch(
    updateFilterShowedScoreProperties({
      datasetID: AUX_VECTOR_SELECTOR_DATASET_ID,
      scoreList: [
        { id: 1, name: 'smiles', description: 'smiles', computed_set: AUX_VECTOR_SELECTOR_DATASET_ID },
        { id: 2, name: 'mol', description: 'mol', computed_set: AUX_VECTOR_SELECTOR_DATASET_ID },
        { id: 3, name: 'vector', description: 'vector', computed_set: AUX_VECTOR_SELECTOR_DATASET_ID },
        { id: 4, name: 'class', description: 'class', computed_set: AUX_VECTOR_SELECTOR_DATASET_ID },
        { id: 5, name: 'compoundClass', description: 'compoundClass', computed_set: AUX_VECTOR_SELECTOR_DATASET_ID }
      ]
    })
  );
};

export const isCompoundFromVectorSelector = data => {
  if (data && data['index'] !== undefined) {
    return true;
  } else {
    return false;
  }
};
