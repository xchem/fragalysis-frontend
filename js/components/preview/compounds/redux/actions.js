import { constants } from './constants';

export const setCurrentCompounds = loadedCompounds => ({
  type: constants.SET_CURRENT_COMPOUNDS,
  payload: loadedCompounds
});

export const resetCurrentCompoundsSettings = (withCompoundClasses = false) => async dispatch => {
  await dispatch({
    type: constants.RESET_CURRENT_COMPOUNDS_SETTINGS
  });

  if (withCompoundClasses === true) {
    dispatch(resetCompoundClasses());
  }
};

export const resetCurrentCompoundSettingsWithoutSelection = (withCompoundClasses = false) => async dispatch => {
  await dispatch({
    type: constants.RESET_CURRENT_COMPOUNDS_SETTINGS_WITHOUT_SELECTION
  });

  if (withCompoundClasses === true) {
    dispatch(resetCompoundClasses());
  }
}

export const resetCompoundClasses = compoundClasses => ({
  type: constants.RESET_COMPOUND_CLASSES,
  payload: compoundClasses
});

export const reloadCompoundsReducer = newState => ({
  type: constants.RELOAD_REDUCER,
  payload: newState
});
