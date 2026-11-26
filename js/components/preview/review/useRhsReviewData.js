import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { createRhsReviewItems } from '../molecule/utils/rhsObservations';
import { createReviewDataSelector } from './reviewDataModel';
import { loadReviewScoreData } from './reviewDataApi';
import { useReviewScores } from './ReviewScoreContext';

const EMPTY_DATA = { definitions: [], records: [] };

export const useReviewDataModel = (data, enabled = true) => {
  const targetId = useSelector(state => state.apiReducers.target_on);
  const selector = useMemo(createReviewDataSelector, []);
  const [response, setResponse] = useState(null);
  const [retry, setRetry] = useState(0);
  const reloadScores = useCallback(() => setRetry(value => value + 1), []);
  // Only request identity matters here. Fresh projection objects, filters and viewer acknowledgements do not refetch.
  const requestKey = useMemo(
    () =>
      JSON.stringify([
        targetId,
        data.observations.map(({ id, cmpd }) => ({ id, cmpd })).sort((a, b) => String(a.id).localeCompare(String(b.id)))
      ]),
    [targetId, data.observations]
  );
  useEffect(() => {
    const [target, observations] = JSON.parse(requestKey);
    if (!enabled || target === null || target === undefined || !observations.length) return undefined;
    let active = true;
    loadReviewScoreData({ targetId: target, observations, active: () => active }).then(
      value => {
        if (active) setResponse({ key: requestKey, retry, data: value, error: null });
      },
      error => {
        if (active) setResponse({ key: requestKey, retry, data: EMPTY_DATA, error: error.message || String(error) });
      }
    );
    return () => {
      active = false;
    };
  }, [requestKey, retry, enabled]);
  const current = response?.key === requestKey && response.retry === retry ? response : null;
  const model = useSelector(state => selector(state, current?.data || EMPTY_DATA));
  return useMemo(
    () => ({
      ...model,
      scoreDataStatus: !data.observations.length ? 'ready' : current ? (current.error ? 'error' : 'ready') : 'loading',
      scoreDataError: current?.error || null,
      reloadScores
    }),
    [model, data.observations.length, current, reloadScores]
  );
};

export const useRhsReviewData = ({ data, reviewPoses }) => {
  const shared = useReviewScores();
  const fallback = useReviewDataModel(data, !shared);
  const model = shared || fallback;
  const items = useMemo(
    () => createRhsReviewItems(reviewPoses, data.datasetIdsByObservation).map(item => model.byId.get(item.id) || item),
    [model.byId, reviewPoses, data.datasetIdsByObservation]
  );
  return { ...model, items };
};
