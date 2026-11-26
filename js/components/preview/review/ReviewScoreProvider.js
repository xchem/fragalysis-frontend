import React, { useMemo } from 'react';
import { useSelector } from 'react-redux';
import { selectRhsObservationData } from '../molecule/utils/rhsObservations';
import { useRDKit } from '../../rdkit/RDKitContext';
import { useReviewDataModel } from './useRhsReviewData';
import { useReviewMolecularWeights } from './useReviewMolecularWeights';
import { ReviewScoreContext } from './ReviewScoreContext';

export const ReviewScoreProvider = ({ children }) => {
  const data = useSelector(selectRhsObservationData);
  const target = useSelector(state => state.apiReducers.target_on);
  const loaded = useSelector(state => state.apiReducers.rhsDataIsLoaded);
  const molecularWeightSort = useSelector(
    state => state.selectionReducers.review?.orderingBySide?.rhs?.sortOption === 'MOLECULAR_WEIGHT'
  );
  const model = useReviewDataModel(data, Boolean(loaded));
  const { RDKitModule } = useRDKit() || {};
  const weights = useReviewMolecularWeights(model.items, target, molecularWeightSort, RDKitModule);
  const value = useMemo(
    () => ({ ...model, molecularWeights: weights.values, molecularWeightsPending: weights.pending }),
    [model, weights.values, weights.pending]
  );
  return <ReviewScoreContext.Provider value={value}>{children}</ReviewScoreContext.Provider>;
};
