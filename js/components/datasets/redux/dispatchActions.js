import { setDataset, addMoleculeList } from './actions';
import { base_url } from '../../routes/constants';
import { api } from '../../../utils/api';
import { createObservationLookup } from '../../../utils/observationLookup';

export const loadDataSets = targetId => async dispatch => {
  console.log('loadDataSets');
  return api({ url: `${base_url}/api/compound-sets/?target=${targetId}` }).then(response => {
    console.log('loadDataSets - data received');
    dispatch(
      setDataset(
        response.data.results.map(ds => ({
          id: ds.id,
          title: ds.name, // previously unique_name ($submitter-$method format)
          url: ds.method_url,
          version: ds.spec_version,
          submitted_sdf: ds.submitted_sdf,
          origObject: ds
        }))
      )
    );
    return response?.data?.results;
  });
};

/**
 * TODO rework this
 */
export const loadDatasetCompoundsWithScores = datasetsToLoad => (dispatch, getState) => {
  const datasets = datasetsToLoad;
  const allMoleculeLists = getState().apiReducers.all_mol_lists;
  const getObservations = createObservationLookup(allMoleculeLists);
  return Promise.all(
    datasets.map(dataset => {
      // Hint for develop purposes add param &limit=20
      // -----> add 'site_observation_code' to molecules whereas '/compound-molecules' has more molecule info so far, can be removed later
      const compondMolecules = getObservations(dataset.site_observations);
      dispatch(
        addMoleculeList(
          dataset.id,
          compondMolecules.sort((a, b) => a.id - b.id)
        )
      );
    })
  );
};
