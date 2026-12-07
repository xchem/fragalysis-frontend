import { addQualityStatus, setQualityStatuses } from "../../../../../../reducers/api/actions";
import { DJANGO_CONTEXT } from "../../../../../../utils/djangoContext";
import { getQualityStatusPages, postQualityStatuse } from "./api";

/**
 * Set quality statuses sorted by timestamp descending
 * @param {Array} statuses
 */
export const setQualityStatusesAction = statuses => (dispatch, getState) => {
  // Match review history and export when two saves have the same timestamp.
  statuses.sort((a, b) => {
    if (a.timestamp === b.timestamp) return b.id - a.id;
    return a.timestamp < b.timestamp ? 1 : -1;
  });
  dispatch(setQualityStatuses(statuses));
};

// An export can finish while the periodic status read is still in flight.
const latestReads = new WeakMap();
export const refreshQualityStatuses = () => async (dispatch, getState) => {
  const request = {};
  latestReads.set(getState, request);
  const current = () => latestReads.get(getState) === request;
  try {
    while (current()) {
      const before = getState().apiReducers.quality_statuses;
      const statuses = await getQualityStatusPages(undefined, current);
      if (!current()) return;
      // A review may have been saved while these pages were being read.
      if (before !== getState().apiReducers.quality_statuses) continue;
      dispatch(setQualityStatusesAction(statuses));
      return;
    }
  } catch (error) {
    console.warn('Unable to refresh quality statuses', error);
  } finally {
    if (current()) latestReads.delete(getState);
  }
};

export const addQualityStatusAction = status => (dispatch, getState) => {
  dispatch(addQualityStatus(status));
};

export const addMainStatus = data => async (dispatch, getState) => {
  const dataWithMainStatus = { ...data, user: DJANGO_CONTEXT.pk, main_status: true, comment: 'Main status change' };
  const status = await postQualityStatuse(dataWithMainStatus);
  dispatch(addQualityStatusAction(status));
  return status;
};

export const addPeerReviewStatus = data => async (dispatch, getState) => {
  const dataWithPeerReviewStatus = { ...data, user: DJANGO_CONTEXT.pk, main_status: false };
  const status = await postQualityStatuse(dataWithPeerReviewStatus);
  dispatch(addQualityStatusAction(status));
  return status;
}
