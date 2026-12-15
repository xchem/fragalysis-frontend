import { normalizeCardCamera, UPDATE_REVIEW_CARD } from '../../../constants/reviewSettings';

// Only ready scenes register. Native objects never enter Fragalysis Redux or a snapshot.
const camerasByStore = new WeakMap();

export function bindCardCamera(store, id, revision, target) {
  const { getState, dispatch } = store;
  const current = () =>
    (getState().selectionReducers.reviewRevision || 0) === revision && getState().apiReducers?.target_on === target;
  return {
    saved: () => current() && getState().selectionReducers.review?.cardViews?.[id]?.camera,
    attach(viewer, slot) {
      const entries = camerasByStore.get(getState) || new Map();
      camerasByStore.set(getState, entries);
      let timer;
      const entry = {
        slot,
        captureImage: () => viewer.captureImage(),
        current,
        sample() {
          if (!current() || entries.get(id) !== entry) return;
          const camera = normalizeCardCamera(viewer.getRenderedOrientation());
          if (camera) dispatch({ type: UPDATE_REVIEW_CARD, id, revision, settings: { camera } });
        }
      };
      // Moorhen's wheel/origin events can arrive throughout a gesture. Read the
      // displayed frame when it settles; Save and teardown sample synchronously.
      const changed = () => {
        clearTimeout(timer);
        timer = setTimeout(entry.sample, 100);
      };
      entries.set(id, entry);
      viewer.addOrientationChangeHandler(changed);
      return () => {
        viewer.removeOrientationChangeHandler(changed);
        clearTimeout(timer);
        entry.sample();
        if (entries.get(id) === entry) entries.delete(id);
      };
    }
  };
}

export function flushCardCameras(getState) {
  camerasByStore.get(getState)?.forEach(entry => entry.sample());
}

export async function captureCardFrames(getState) {
  const frames = [];
  for (const entry of camerasByStore.get(getState)?.values() || []) {
    if (entry.current() && entry.slot.isConnected) {
      frames.push(entry.captureImage().then(image => [entry.slot, image]));
    }
  }
  return new Map(await Promise.all(frames));
}
