import {
  setActiveCoordinateFilterSide,
  setCoordinateFilterResults,
  setCoordinateRadius,
  setIsCoordinateFilterApplied,
  setShowDisplayedMolecules,
  setSphereCoordinate
} from '../../../../reducers/selection/actions';

const bindFilterActions = side => ({
  activate: () => setActiveCoordinateFilterSide(side),
  setShowDisplayed: value => setShowDisplayedMolecules(value, side),
  clearCoordinates: () => dispatch => {
    dispatch(setCoordinateFilterResults([], side));
    dispatch(setIsCoordinateFilterApplied(false, side));
    dispatch(setSphereCoordinate(null, side));
    dispatch(setCoordinateRadius('', side));
  }
});

export const defaultFilterActions = bindFilterActions('lhs');
export const designFilterActions = bindFilterActions('rhs');

export const hitFilterSelectors = {
  getObservationFilterKey: () => 'detail',
  getShowDisplayedMolecules: ({ selectionReducers: state }) =>
    state.showDisplayedMoleculesLHS ?? state.showDisplayedMolecules,
  getIsCoordinateFilterApplied: ({ selectionReducers: state }) =>
    state.isCoordinateFilterAppliedLHS ?? state.isCoordinateFilterApplied
};

export const designFilterSelectors = {
  getObservationFilterKey: () => 'detailRHS',
  getShowDisplayedMolecules: ({ selectionReducers: state }) => state.showDisplayedMoleculesRHS ?? true,
  getIsCoordinateFilterApplied: ({ selectionReducers: state }) =>
    state.isCoordinateFilterAppliedRHS ?? state.isCoordinateFilterApplied
};
