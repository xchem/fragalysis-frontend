import configureStore from 'redux-mock-store';
import { applyMiddleware, legacy_createStore } from 'redux';
import { thunk } from 'redux-thunk';
import {
  changeSnapshot,
  createNewSnapshot,
  createNewSnapshotWithoutStateModification,
  getCleanStateForSnapshot
} from './dispatchActions';
import { bindCardCamera } from '../../preview/review/reviewCardCameras';
import { api, METHOD } from '../../../utils/api';
import ViewerAdapter from '../../../viewer/ViewerAdapter';
import { VIEWS } from '../../../constants/constants';
import { NGL_OBJECTS } from '../../../reducers/ngl/constants';
import { reloadSelectionReducer } from '../../../reducers/selection/actions';
import { setNglStateFromCurrentSnapshot } from '../../../reducers/ngl/actions';
import nglReducer from '../../../reducers/ngl/nglReducers';
import { getPdb } from '../../nglView/renderingFile';
import { setSnapshotLoadingInProgress } from '../../../reducers/api/actions';
import { setDatasetsStateFromSnapshot } from '../../datasets/redux/actions';
import { setCurrentSnapshot } from '../../projects/redux/actions';
import {
  setSwitchingSnapshotWithinProject,
  setIsLoadingSnapshotDialog,
  setSharedSnapshot,
  setListOfSnapshots
} from './actions';
import { setEntireState } from '../../../reducers/actions';
import { rootReducer } from '../../../reducers/rootReducer';
import { normalizeReviewSettings, SET_REVIEW_SETTINGS } from '../../../constants/reviewSettings';
import { createSnapshotStateForSaving } from './utilitySnapshotShapes';

jest.mock('../../../utils/djangoContext', () => ({ DJANGO_CONTEXT: {} }));

jest.mock('../../../utils/api', () => ({ api: jest.fn(), METHOD: { GET: 'get', POST: 'post' } }));

const deferred = () => {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};
const item = id => ({ id, type: NGL_OBJECTS.LIGAND, display: true, center: false, rendered: true });
const orientation = { elements: [0, 0, 0, -1, 10, 20, 30, 0.5] };
const baseState = () => ({
  apiReducers: { all_mol_lists: [{ id: 1 }], snapshotLoadingInProgress: false },
  snapshotReducers: { switchingSnapshotWithinProject: false },
  projectReducers: { currentSnapshot: { id: 1 } },
  selectionReducers: { fragmentDisplayList: [{ id: 1 }, { id: 2 }], toBeDisplayedList: [item(1), item(2)] },
  datasetsReducers: { ligandLists: { 9: [{ id: 91 }] }, toBeDisplayedList: { 9: [{ ...item(91), datasetID: 9 }] } },
  nglReducers: {
    objectsInView: { shared: { id: 1 } },
    objectsInViewStash: {},
    pdbCache: { cached: 'PDB' },
    countOfPendingNglObjects: { [VIEWS.MAJOR_VIEW]: 1 },
    nglOrientations: { [VIEWS.MAJOR_VIEW]: orientation }
  }
});
const destinationState = () => ({
  selectionReducers: { toBeDisplayedList: [item(1), item(3)] },
  datasetsReducers: { toBeDisplayedList: { 9: [] } },
  nglReducers: { nglOrientations: { [VIEWS.MAJOR_VIEW]: orientation } }
});
const responseFor = (id, state = destinationState()) => ({
  data: { id, title: `Snapshot ${id}`, additional_info: { snapshotState: state } }
});
const actionsOf = (store, creator) => store.getActions().filter(action => action.type === creator({}).type);
const flush = async () => {
  for (let i = 0; i < 8; i++) await Promise.resolve();
};

describe('snapshot creation persistence', () => {
  it('samples two card cameras at save time and ignores a retired viewer after restore', () => {
    expect.hasAssertions();
    const store = legacy_createStore(rootReducer, applyMiddleware(thunk));
    const cardViews = { 7: { mode: '3D', enabledMapIds: ['2'] }, 8: { mode: '3D', enabledMapIds: ['9'] } };
    store.dispatch({ type: SET_REVIEW_SETTINGS, settings: { cardViews } });
    const card = (id, zoom) => {
      const position = { origin: [id, 1, 4], quat4: [1, 0, 0, 0], zoom };
      const viewer = {
        getRenderedOrientation: () => position,
        addOrientationChangeHandler: jest.fn(),
        removeOrientationChangeHandler: jest.fn()
      };
      const detach = bindCardCamera(store, id, 0, undefined).attach(viewer);
      return { position, detach, changed: viewer.addOrientationChangeHandler.mock.calls[0][0] };
    };
    const a = card(7, 1);
    const b = card(8, 2);
    try {
      b.detach(); // An offscreen card keeps its camera.
      a.changed();
      a.position.zoom = 3; // Save before the queued gesture-completion callback.
      const saved = store.dispatch(getCleanStateForSnapshot());
      const expected = {
        7: { ...cardViews[7], camera: a.position },
        8: { ...cardViews[8], camera: b.position }
      };
      expect(saved.selectionReducers.review.cardViews).toStrictEqual(expected);
      store.dispatch(setEntireState(saved));
      expect(store.getState().selectionReducers.review.cardViews).toStrictEqual(expected);
      a.position.zoom = 9;
      a.detach();
      expect(store.dispatch(getCleanStateForSnapshot()).selectionReducers.review.cardViews[7].camera.zoom).toBe(3);
    } finally {
      a.detach();
      b.detach();
    }
  });

  it('completes Share after both images and the card state have uploaded together', async () => {
    expect.hasAssertions();
    const uploads = [];
    api.mockImplementation(input => {
      if (input.url.includes('screenshots/') || input.url.includes('snapshot_state/')) {
        const job = deferred();
        uploads.push({ ...input, ...job });
        return job.promise;
      }
      return Promise.resolve({ data: { id: 11, count: 1 } });
    });
    const store = legacy_createStore(rootReducer, applyMiddleware(thunk));
    store.dispatch(setListOfSnapshots([]));
    const state = store.dispatch(getCleanStateForSnapshot());
    try {
      let done = false;
      const pending = store
        .dispatch(
          createNewSnapshotWithoutStateModification({
            session_project: 7,
            state,
            imageFullScreen: 'full',
            imageNgl: 'preview'
          })
        )
        .then(() => {
          done = true;
        });
      await flush();
      expect(uploads.map(call => call.data.screenshot ?? call.data.state)).toStrictEqual(['full', 'preview', state]);
      uploads[2].resolve({});
      uploads[0].resolve({});
      await flush();
      expect(done).toBe(false);
      uploads[1].resolve({});
      await pending;
      expect(done).toBe(true);
    } finally {
      uploads.forEach(job => job.resolve({}));
      api.mockReset();
    }
  });

  it('reports a state upload failure and clears loading without acknowledging a saved snapshot', async () => {
    expect.hasAssertions();
    const state = rootReducer(undefined, {});
    state.snapshotReducers.disableRedirect = true;
    api.mockImplementation(({ url, method }) => {
      if (url.includes('snapshot_state')) return Promise.reject(new Error('state upload failed'));
      return Promise.resolve({ data: method === METHOD.POST ? { id: 11 } : { count: 1 } });
    });
    const store = configureStore([thunk])(state);
    try {
      await expect(store.dispatch(createNewSnapshot({ session_project: 7, title: 'Review snapshot' }))).rejects.toThrow(
        'state upload failed'
      );
      expect(store.getActions()).toContainEqual(setIsLoadingSnapshotDialog(false));
      expect(store.getActions().filter(action => action.type === setSharedSnapshot({}).type)).toStrictEqual([]);
    } finally {
      api.mockReset();
    }
  });

  it.each([false, true])(
    'uploads cleaned Review state before acknowledging Save (overwrite=%s)',
    async overwriteSnapshot => {
      expect.hasAssertions();
      const state = rootReducer(undefined, {
        type: SET_REVIEW_SETTINGS,
        settings: { owner: 'rhs', open: true, height: 452 }
      });
      state.projectReducers.currentSnapshot = { id: 10, children: [] };
      state.snapshotReducers.disableRedirect = true;
      state.selectionReducers.unifiedFilter = { rhs: { mainStatusFilters: ['GOOD', 'MEDIOCRE'], activeOnly: true } };
      state.previewReducers.molecule.imageCache = { 5: '<svg />' };
      const upload = deferred();
      api.mockImplementation(({ url, method }) => {
        if (url.includes('snapshot_state')) return upload.promise;
        if (method === METHOD.POST || method === METHOD.PUT) return Promise.resolve({ data: { id: 11 } });
        return Promise.resolve({ data: { count: 1 } });
      });
      const store = configureStore([thunk])(state);
      try {
        let done = false;
        const pending = store
          .dispatch(
            createNewSnapshot({
              session_project: 7,
              title: 'Review snapshot',
              description: 'test',
              author: 7,
              parent: 10,
              overwriteSnapshot
            })
          )
          .then(value => {
            done = true;
            return value;
          });
        await flush();
        const request = api.mock.calls.map(([input]) => input).find(input => input.url.includes('snapshot_state'));
        expect(new URL(request.url, window.location.origin).pathname).toBe(
          `/api/snapshot_state/${overwriteSnapshot ? 10 : 11}/`
        );
        expect(request.method).toBe(METHOD.PUT);
        expect(request.data.state.selectionReducers.review).toMatchObject({ owner: 'rhs', open: true, height: 452 });
        expect(request.data.state.selectionReducers.unifiedFilter.rhs.mainStatusFilters).toStrictEqual([
          'GOOD',
          'MEDIOCRE'
        ]);
        expect(request.data.state.previewReducers.molecule.imageCache).toStrictEqual({});
        expect(request.data.state.selectionReducers).not.toHaveProperty('reviewRevision');
        expect(done).toBe(false);
        upload.resolve({ data: {} });
        expect(await pending).toBe(overwriteSnapshot ? 10 : 11);
      } finally {
        upload.resolve({ data: {} });
        api.mockReset();
      }
    }
  );
});

describe('in-place snapshot switching', () => {
  let frames;
  let viewer;
  let animation;
  const mockStore = configureStore([thunk]);
  const frame = async () => {
    const pending = frames.splice(0);
    pending.forEach(callback => callback());
    await flush();
  };

  // Isolate RAF scheduling and restore globals after each test.
  // eslint-disable-next-line jest/no-hooks
  beforeEach(() => {
    frames = [];
    jest.spyOn(global, 'requestAnimationFrame').mockImplementation(callback => {
      frames.push(callback);
      return frames.length;
    });
    api.mockImplementation(({ url }) =>
      Promise.resolve(
        url.includes('/snapshot_state/')
          ? { data: { state: destinationState() } }
          : responseFor(Number(url.split('/').pop()))
      )
    );
    animation = deferred();
    viewer = new ViewerAdapter();
    jest.spyOn(viewer, 'animateOrientation').mockImplementation((value, duration, { signal }) => {
      signal.addEventListener('abort', () => animation.resolve({ status: 'cancelled' }), { once: true });
      return animation.promise;
    });
    jest.spyOn(viewer, 'getOrientation').mockReturnValue(orientation);
    jest.spyOn(viewer, 'setOrientation').mockImplementation(() => {});
  });

  // Restore the globals installed for each test.
  // eslint-disable-next-line jest/no-hooks
  afterEach(() => {
    jest.restoreAllMocks();
    api.mockReset();
  });

  it('keeps the live scene until motion finishes, then applies incremental additions/removals and fresh acknowledgements', async () => {
    expect.hasAssertions();
    let state = baseState();
    const original = JSON.stringify(state);
    const store = mockStore(() => state);
    const pending = store.dispatch(changeSnapshot(7, 2, viewer));
    await flush();
    expect(viewer.animateOrientation).toHaveBeenCalledWith(
      orientation.elements,
      400,
      expect.objectContaining({ signal: expect.anything() })
    );
    expect(actionsOf(store, reloadSelectionReducer)).toHaveLength(0);
    expect(JSON.stringify(state)).toBe(original);

    // A prior coordinate load completes while the camera moves.
    const pdb = new Blob(['ATOM'], { type: 'text/plain' });
    state = {
      ...state,
      selectionReducers: { ...state.selectionReducers, fragmentDisplayList: [{ id: 1 }, { id: 2 }, { id: 3 }] },
      nglReducers: {
        ...state.nglReducers,
        pdbCache: { ...state.nglReducers.pdbCache, 'cached.pdb': pdb },
        objectsInView: { shared: { id: 1 }, justLoaded: { id: 3 } },
        countOfPendingNglObjects: { [VIEWS.MAJOR_VIEW]: 0 }
      }
    };
    animation.resolve({ status: 'completed' });
    await flush();
    expect(actionsOf(store, reloadSelectionReducer)).toHaveLength(0);
    await frame();
    await pending;
    const selection = actionsOf(store, reloadSelectionReducer)[0].payload;
    expect(selection.toBeDisplayedList).toStrictEqual([item(1), item(3), { ...item(2), display: false }]);
    expect(selection.fragmentDisplayList).toStrictEqual(state.selectionReducers.fragmentDisplayList);
    expect(actionsOf(store, setDatasetsStateFromSnapshot)[0].payload.toBeDisplayedList[9]).toStrictEqual([
      { ...item(91), datasetID: 9, display: false }
    ]);
    const ngl = actionsOf(store, setNglStateFromCurrentSnapshot)[0].payload;
    expect(ngl).toMatchObject({
      objectsInView: state.nglReducers.objectsInView,
      pdbCache: { cached: 'PDB' },
      snapshotOrientationApplied: true,
      isSnapshotRendering: false,
      objectsInSnapshotToBeRendered: 0
    });
    // Exercise the real reducer, including a binary file downloaded while
    // the camera was moving. The snapshot clone cannot supply this Blob.
    const restored = nglReducer(state.nglReducers, setNglStateFromCurrentSnapshot(ngl));
    expect(restored.pdbCache).toBe(state.nglReducers.pdbCache);
    expect(await getPdb('/media/cached.pdb')(jest.fn(), () => ({ nglReducers: restored }))).toBe(pdb);
    expect(actionsOf(store, setEntireState)).toHaveLength(0);
    await frame();
    expect(store.getActions()).toContainEqual(setSwitchingSnapshotWithinProject(false));
    expect(store.getActions()).toContainEqual(setSnapshotLoadingInProgress(false));
  });

  it('ignores late fetch responses after a newer snapshot selection', async () => {
    expect.hasAssertions();
    const firstFetch = deferred();
    api.mockImplementationOnce(() => firstFetch.promise);
    const store = mockStore(baseState());
    const first = store.dispatch(changeSnapshot(7, 2, viewer));
    const latest = store.dispatch(changeSnapshot(7, 3, viewer));
    await flush();
    firstFetch.resolve(responseFor(2));
    expect(await first).toBe(false);
    expect(viewer.animateOrientation).toHaveBeenCalledTimes(1);
    expect(store.getActions()).not.toContainEqual(setSnapshotLoadingInProgress(false));
    animation.resolve({ status: 'completed' });
    await flush();
    await frame();
    await latest;
    expect(actionsOf(store, setCurrentSnapshot).map(action => action.payload.currentSnapshot.id)).toStrictEqual([3]);
    expect(window.location.pathname).toBe('/viewer/react/projects/7/3');
    await frame();
  });

  it('aborts the moving camera as soon as a newer request starts, before its fetch completes', async () => {
    expect.hasAssertions();
    const store = mockStore(baseState());
    const first = store.dispatch(changeSnapshot(7, 2, viewer));
    await flush();
    const nextFetch = deferred();
    api.mockImplementationOnce(() => nextFetch.promise);
    const next = store.dispatch(changeSnapshot(7, 3, viewer));
    expect(await first).toBe(false);
    expect(viewer.animateOrientation.mock.calls[0][2].signal.aborted).toBe(true);
    expect(actionsOf(store, reloadSelectionReducer)).toHaveLength(0);
    nextFetch.reject(new Error('Fetch failed'));
    await expect(next).rejects.toThrow('Fetch failed');
    expect(store.getActions()).toContainEqual(setSwitchingSnapshotWithinProject(false));
  });

  it('keeps the manually interrupted camera while applying destination structures', async () => {
    expect.hasAssertions();
    const store = mockStore(baseState());
    const actual = { elements: [0, 0, 0, -1, 5, 10, 15, 0.5] };
    viewer.getOrientation.mockReturnValue(actual);
    const pending = store.dispatch(changeSnapshot(7, 2, viewer));
    await flush();
    animation.resolve({ status: 'interrupted' });
    await flush();
    await frame();
    await pending;
    expect(actionsOf(store, setNglStateFromCurrentSnapshot)[0].payload).toMatchObject({
      snapshotOrientationApplied: true,
      reapplyOrientation: false,
      nglOrientations: { [VIEWS.MAJOR_VIEW]: actual }
    });
    expect(viewer.setOrientation).not.toHaveBeenCalled();
    await frame();
  });

  it('clears loading state on animation failure without applying destination state', async () => {
    expect.hasAssertions();
    const store = mockStore(baseState());
    const pending = store.dispatch(changeSnapshot(7, 2, viewer));
    await flush();
    animation.reject(new Error('Draw failed'));
    await expect(pending).rejects.toThrow('Draw failed');
    expect(actionsOf(store, reloadSelectionReducer)).toHaveLength(0);
    expect(store.getActions()).toContainEqual(setSnapshotLoadingInProgress(false));
    expect(store.getActions()).toContainEqual(setSwitchingSnapshotWithinProject(false));
  });

  it("does not allow a previous completion frame to clear a newer request's flags", async () => {
    expect.hasAssertions();
    const store = mockStore(baseState());
    viewer.animateOrientation.mockResolvedValue({ status: 'completed' });
    const first = store.dispatch(changeSnapshot(7, 2, viewer));
    await flush();
    await frame();
    await first;
    const fetch = deferred();
    api.mockImplementationOnce(() => fetch.promise);
    const next = store.dispatch(changeSnapshot(7, 3, viewer));
    await frame();
    expect(store.getActions()).not.toContainEqual(setSnapshotLoadingInProgress(false));
    fetch.reject(new Error('Fetch failed'));
    await expect(next).rejects.toThrow('Fetch failed');
  });

  it('switches between distinct Review configurations and an inline legacy snapshot in the same live store', async () => {
    expect.hasAssertions();
    const store = legacy_createStore(rootReducer, applyMiddleware(thunk));
    const metric = '["dataset","7","Energy","float",null]';
    const other = '["dataset","8","Energy","float",null]';
    const a = normalizeReviewSettings({
      owner: 'rhs',
      open: true,
      height: 470,
      cardSizePercent: 65,
      orderingBySide: { rhs: { sortOption: `SCORE:${metric}`, ascending: false } },
      scoreDisplay: { headerMetric: metric, overrides: { 7: other } },
      diagramMembers: { 7: '9' },
      cardViews: {
        7: { mode: '3D', enabledMapIds: ['9'], camera: { origin: [1, 2, 3], quat4: [0, 0, 0, 1], zoom: 2 } },
        8: { mode: '2D', camera: { origin: [3, 5, 6], quat4: [0, 0, 1, 0], zoom: 1 } }
      },
      ligandGroups: {
        groups: [
          { id: '7', members: ['9'] },
          { id: '8', members: ['9'] }
        ],
        members: [{ id: '9', code: 'shared', owned: ['2'], held: [] }]
      }
    });
    const b = normalizeReviewSettings({
      owner: 'rhs',
      open: true,
      height: 580,
      cardSizePercent: 90,
      orderingBySide: { rhs: { sortOption: 'MOLECULAR_WEIGHT', ascending: true } },
      scoreDisplay: { headerMetric: other, overrides: { 91: metric } },
      diagramMembers: { 91: 91 },
      cardViews: { 7: { mode: 'Interactions' }, 91: { mode: '3D', enabledMapIds: ['17'] } }
    });
    const saves = [a, b].map(review =>
      createSnapshotStateForSaving({
        ...store.getState(),
        selectionReducers: { ...store.getState().selectionReducers, review }
      })
    );
    const legacy = destinationState();
    legacy.selectionReducers.review = { diagramMembers: { 8: '22' } };
    api.mockImplementation(({ url }) => {
      const id = Number(url.match(/\/(\d+)\/?$/)[1]);
      if (!url.includes('/snapshot_state/')) return Promise.resolve(responseFor(id, legacy));
      return id === 3
        ? Promise.reject({ response: { status: 404 } })
        : Promise.resolve({ data: { state: saves[id - 1] } });
    });
    for (const [id, expected] of [
      [1, a],
      [2, b],
      [3, normalizeReviewSettings(legacy.selectionReducers.review)],
      [1, a]
    ]) {
      await store.dispatch(changeSnapshot(7, id, null));
      await frame();
      expect(store.getState().selectionReducers.review).toStrictEqual(expected);
      expect(store.getState().projectReducers.currentSnapshot.id).toBe(id);
    }
  });

  it('propagates a state-service failure without applying stale inline settings', async () => {
    expect.hasAssertions();
    const failure = { response: { status: 500 } };
    api.mockResolvedValueOnce(responseFor(2)).mockRejectedValueOnce(failure);
    const store = mockStore(baseState());
    await expect(store.dispatch(changeSnapshot(7, 2, viewer))).rejects.toBe(failure);
    expect(actionsOf(store, reloadSelectionReducer)).toHaveLength(0);
    expect(store.getActions()).toContainEqual(setSnapshotLoadingInProgress(false));
  });

  it('hydrates a direct snapshot link from legacy inline state without switching the live viewer', async () => {
    expect.hasAssertions();
    api.mockResolvedValueOnce(responseFor(2)).mockResolvedValueOnce({ data: { state: null } });
    const store = mockStore(baseState());
    await store.dispatch(changeSnapshot(7, 2, viewer, { initialLoad: true }));
    expect(viewer.animateOrientation).not.toHaveBeenCalled();
    expect(viewer.setOrientation).not.toHaveBeenCalled();
    expect(actionsOf(store, setEntireState)).toHaveLength(1);
    expect(actionsOf(store, reloadSelectionReducer)).toHaveLength(0);
    expect(actionsOf(store, setEntireState)[0].newState.nglReducers.snapshotOrientationApplied).toBe(false);
    expect(store.getActions()).toContainEqual(setSnapshotLoadingInProgress(false));
  });
});
