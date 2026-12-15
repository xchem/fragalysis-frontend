import { constants } from './constants';

export const turnSide = (side, open, skipTracking = false) => ({
  type: constants.TURN_SIDE,
  payload: { side, open },
  skipTracking
});
