import { constants } from './constants';

export const reloadSummaryReducer = newState => ({ type: constants.RELOAD_REDUCER, payload: newState });
