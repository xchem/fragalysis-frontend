import { createSelector } from 'reselect';
import { isString, create } from 'lodash';
import { hasIdMembership } from '../../../reducers/selection/selectionMembership';

const fragmentDisplayList = state => state.selectionReducers.fragmentDisplayList;
const proteinList = state => state.selectionReducers.proteinList;
const complexList = state => state.selectionReducers.complexList;
const surfaceList = state => state.selectionReducers.surfaceList;
const densityList = state => state.selectionReducers.densityList;
const vectorOnList = state => state.selectionReducers.vectorOnList;
// const compoundsToBuyDatasetMap = createSelector(listOfCompoundColors, listOfCompoundColorsPerDataset => {
//   const result = {};
//   Object.keys(listOfCompoundColorsPerDataset).forEach(datasetID => {
//     const dataset = listOfCompoundColorsPerDataset[datasetID];
//     const listOfCompounds = [];
//     Object.keys(dataset).forEach(c => {
//       listOfCompounds.push(Number(c));
//     });
//     if (listOfCompounds && listOfCompounds.length > 0) {
//       result[datasetID] = listOfCompounds;
//     }
//   });

//   return result;
// });

export const isAnyInspirationTurnedOn = createSelector(
  (_, computed_inspirations = []) => computed_inspirations,
  fragmentDisplayList,
  proteinList,
  complexList,
  surfaceList,
  densityList,
  vectorOnList,
  (inspirations, ligands, proteins, complexis, surfaces, densities, vectors) => {
    if (inspirations.length === 0) return false;
    return [ligands, proteins, complexis, surfaces, vectors].some(list => hasIdMembership(list, inspirations)) ||
      hasIdMembership(densities, inspirations, true);
  }
);
