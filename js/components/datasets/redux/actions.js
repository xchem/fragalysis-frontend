import { constants } from './constants';

// datasetList has to contain following structure
//[{ id: 0, title: 'First dataset' },...]
export const setDataset = datasetList => ({
  type: constants.SET_DATASET,
  payload: datasetList.map(ds => ({
    id: ds.id,
    title: ds.title,
    url: ds.url,
    version: ds.version,
    submitted_sdf: ds.submitted_sdf
  }))
});

export const addMoleculeList = (datasetID, moleculeList) => ({
  type: constants.ADD_MOLECULELIST,
  payload: { datasetID, moleculeList }
});
export const setMoleculeListIsLoading = isLoading => ({
  type: constants.SET_IS_LOADING_MOLECULE_LIST,
  payload: isLoading
});

export const setSelectedDatasetIndex = (oldValue, tabValue, tabName, oldName, skipTracking = false) => ({
  type: constants.SET_SELECTED_DATASET_INDEX,
  payload: { oldValue: oldValue, value: tabValue, name: tabName, oldName: oldName },
  skipTracking: skipTracking
});

export const appendLigandList = function(datsetID, item, skipTracking = false) {
  return {
    type: constants.APPEND_LIGAND_LIST,
    payload: {
      datasetID: datsetID,
      item: item
    },
    skipTracking: skipTracking
  };
};
export const removeFromLigandList = function(datsetID, item, skipTracking = false) {
  return {
    type: constants.REMOVE_FROM_LIGAND_LIST,
    payload: {
      datasetID: datsetID,
      item: item
    },
    skipTracking: skipTracking
  };
};

export const appendProteinList = function(datsetID, item, skipTracking = false) {
  return {
    type: constants.APPEND_PROTEIN_LIST,
    payload: {
      datasetID: datsetID,
      item: item
    },
    skipTracking: skipTracking
  };
};
export const removeFromProteinList = function(datsetID, item, skipTracking = false) {
  return {
    type: constants.REMOVE_FROM_PROTEIN_LIST,
    payload: {
      datasetID: datsetID,
      item: item
    },
    skipTracking: skipTracking
  };
};

export const appendComplexList = function(datsetID, item, skipTracking = false) {
  return {
    type: constants.APPEND_COMPLEX_LIST,
    payload: {
      datasetID: datsetID,
      item: item
    },
    skipTracking: skipTracking
  };
};
export const removeFromComplexList = function(datsetID, item, skipTracking = false) {
  return {
    type: constants.REMOVE_FROM_COMPLEX_LIST,
    payload: {
      datasetID: datsetID,
      item: item
    },
    skipTracking: skipTracking
  };
};

export const appendSurfaceList = function(datsetID, item) {
  return {
    type: constants.APPEND_SURFACE_LIST,
    payload: {
      datasetID: datsetID,
      item: item
    }
  };
};
export const removeFromSurfaceList = function(datsetID, item) {
  return {
    type: constants.REMOVE_FROM_SURFACE_LIST,
    payload: {
      datasetID: datsetID,
      item: item
    }
  };
};

export const updateFilterShowedScoreProperties = ({ datasetID, scoreList = [] }) => ({
  type: constants.UPDATE_FILTER_SHOWED_SCORE_PROPERTIES,
  payload: { datasetID, scoreList }
});

export const setAllInspirations = allInspirationsMap => ({
  type: constants.SET_ALL_INSPIRATIONS,
  payload: allInspirationsMap
});

export const setIsOpenCrossReferenceDialog = isOpen => ({
  type: constants.SET_IS_OPEN_CROSS_REFERENCE_DIALOG,
  payload: isOpen
});

export const setDatasetsStateFromSnapshot = datasetsReducers => ({
  type: constants.SET_DATASETS_STATE_FROM_SNAPSHOT,
  payload: datasetsReducers
});

export const resetDatasetsState = () => {
  return {
    type: constants.RESET_DATASETS_STATE
  };
};

export const appendToBeDisplayedListForDataset = (datasetID, item) => {
  return {
    type: constants.APPEND_TO_BE_DISPLAYED_LIST_DATASET,
    item: item,
    datasetID: datasetID
  };
};

export const removeFromToBeDisplayedListForDataset = (datasetID, item) => {
  return {
    type: constants.REMOVE_FROM_TO_BE_DISPLAYED_LIST_DATASET,
    item: item,
    datasetID: datasetID
  };
};

export const updateInToBeDisplayedListForDataset = (datasetID, item) => {
  return {
    type: constants.UPDATE_IN_TO_BE_DISPLAYED_LIST_DATASET,
    item: item,
    datasetID: datasetID
  };
};
