import { NGL_OBJECTS } from '../../../reducers/ngl/constants';
import { observeStructureOperation } from '../../../reducers/ngl/structureOperationCompletion';
import { appendToBeDisplayedList } from '../../../reducers/selection/actions';
import { addLigand, removeLigand } from '../molecule/redux/dispatchActions';
import { getReviewLigandIntent, getReviewLigandName } from './reviewLigandState';

// Independent navigator-style intents remain external to the group controller, so it preserves their holds.
// Keep request/error ownership above virtualized cards and the closable panel, without retaining native handles.
export const createReviewInspirationController = ({ store, getViewer }) => {
  const jobs = new Map();
  const listeners = new Set();
  let snapshot = {};
  const update = (id, value) => {
    snapshot = { ...snapshot, [id]: value };
    listeners.forEach(listener => listener());
  };
  const reset = () => {
    const previous = [...jobs.values()];
    jobs.clear();
    previous.forEach(job => job.receipt.cancel());
    snapshot = {};
    listeners.forEach(listener => listener());
  };
  return {
    start: () => {
      const owner = () =>
        JSON.stringify([
          store.getState().apiReducers.target_on,
          store.getState().selectionReducers.reviewRevision || 0
        ]);
      let previous = owner();
      const unsubscribe = store.subscribe(() => {
        const next = owner();
        if (next !== previous) {
          previous = next;
          reset();
        }
      });
      return () => {
        unsubscribe();
        reset();
      };
    },
    toggle: item => {
      const id = String(item.id);
      if (jobs.has(id)) return jobs.get(id).promise;
      const stage = getViewer();
      if (!stage) return Promise.resolve();
      const display = !getReviewLigandName(store.getState(), item, true, false);
      const receipt = observeStructureOperation(store, { id: item.observation.id, type: NGL_OBJECTS.LIGAND, display });
      const job = { receipt };
      jobs.set(id, job);
      update(id, { pending: true, error: null });
      job.promise = (async () => {
        try {
          if (display) await store.dispatch(addLigand(stage, item.observation, undefined, false, false, true));
          else if (getReviewLigandIntent(store.getState().selectionReducers.toBeDisplayedList, id))
            store.dispatch(removeLigand(stage, item.observation, true, false));
          else
            store.dispatch(
              appendToBeDisplayedList({
                id: item.observation.id,
                type: NGL_OBJECTS.LIGAND,
                display: false,
                withVector: false
              })
            );
          await receipt.promise;
          if (jobs.get(id) === job) update(id, { pending: false, error: null });
        } catch (error) {
          if (jobs.get(id) === job) update(id, { pending: false, error: error.message || String(error) });
        } finally {
          if (jobs.get(id) === job) jobs.delete(id);
          receipt.cancel();
        }
      })();
      return job.promise;
    },
    subscribe: listener => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot: () => snapshot
  };
};
