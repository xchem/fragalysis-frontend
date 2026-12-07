import { SET_REVIEW_SETTINGS, normalizeReviewScoreDisplay } from '../../../constants/reviewSettings';

export const setReviewHeaderScore = headerMetric => ({
  type: SET_REVIEW_SETTINGS,
  settings: { scoreDisplay: { headerMetric, overrides: {} } }
});
export const setReviewCardScore = (id, metric) => (dispatch, getState) => {
  const current = normalizeReviewScoreDisplay(getState().selectionReducers.review?.scoreDisplay);
  const overrides = { ...current.overrides };
  if (metric) overrides[String(id)] = metric;
  else delete overrides[String(id)];
  dispatch({ type: SET_REVIEW_SETTINGS, settings: { scoreDisplay: { ...current, overrides } } });
};
