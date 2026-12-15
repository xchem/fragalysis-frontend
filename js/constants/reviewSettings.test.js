import { rootReducer } from '../reducers/rootReducer';
import { selectionReducers } from '../reducers/selection/selectionReducers';
import { setEntireState } from '../reducers/actions';
import { setTargetOn } from '../reducers/api/actions';
import { reloadSelectionReducer, setUnifiedFilterItem } from '../reducers/selection/actions';
import { DEFAULT_REVIEW_HEIGHT, SET_REVIEW_SETTINGS, normalizeReviewSettings } from './reviewSettings';
import { getReviewMetricId } from '../components/preview/review/reviewDataModel';
import { setReviewHeaderScore, setReviewCardScore } from '../components/preview/review/reviewScoreSettings';
import { applyMiddleware, legacy_createStore } from 'redux';
import { thunk } from 'redux-thunk';
import {
  createSnapshotStateForSaving,
  mergeSnapshotStateWithCurrentData
} from '../components/snapshot/redux/utilitySnapshotShapes';

jest.mock('../utils/djangoContext', () => ({ DJANGO_CONTEXT: {} }));

const configure = state =>
  rootReducer(state, {
    type: SET_REVIEW_SETTINGS,
    settings: {
      owner: 'rhs',
      open: true,
      height: 452,
      cardSizePercent: 75,
      orderingBySide: { rhs: { sortOption: 'COMPOUND_CODE', ascending: false } }
    }
  });

describe('review snapshot settings', () => {
  it('restores original filename ordering for designs', () => {
    expect.hasAssertions();
    const ordering = { sortOption: 'ORIGINAL_FILENAME', ascending: false };
    const state = rootReducer(undefined, {
      type: SET_REVIEW_SETTINGS,
      settings: { orderingBySide: { lhs: ordering, rhs: ordering } }
    });
    const restored = rootReducer(undefined, setEntireState(createSnapshotStateForSaving(state)));
    expect(restored.selectionReducers.review.orderingBySide).toStrictEqual({
      lhs: { sortOption: 'POSE_NAME', ascending: false },
      rhs: ordering
    });
  });

  it('whitelists card settings before cloning, deduplicates map IDs and drops unusable cameras', () => {
    expect.hasAssertions();
    const native = {};
    native.self = native;
    const camera = { origin: [3, 2, 1], quat4: [0, 0, 0, -1], zoom: 1.5 };
    const state = rootReducer(undefined, {});
    state.selectionReducers = {
      ...state.selectionReducers,
      review: {
        ...state.selectionReducers.review,
        cardViews: {
          7: {
            mode: '3D',
            enabledMapIds: [2, '2', null, 3, native],
            hiddenInspirationIds: [2, '2', native],
            camera: { ...camera, native },
            native
          },
          8: { mode: '2D', camera: { ...camera, origin: [0, NaN, 3] } },
          9: { mode: 'unknown', camera: { ...camera, zoom: 0 } },
          10: { camera: { ...camera, quat4: [0, 0, 0, 0] } }
        }
      }
    };
    const saved = createSnapshotStateForSaving(state);
    expect(saved.selectionReducers.review.cardViews).toStrictEqual({
      7: { mode: '3D', enabledMapIds: ['2', '3'], hiddenInspirationIds: ['2'], camera },
      8: { mode: '2D' }
    });
    expect(rootReducer(undefined, setEntireState(saved)).selectionReducers.review.cardViews).toStrictEqual(
      saved.selectionReducers.review.cardViews
    );
  });

  it('saves only card and member IDs and drops previous interaction mode when loading an old snapshot', () => {
    expect.hasAssertions();
    const base = rootReducer(undefined, { type: 'init' });
    const changed = rootReducer(base, {
      type: SET_REVIEW_SETTINGS,
      settings: { diagramMembers: { '7': 12, '8': { svg: 'bad' } } }
    });
    expect(changed.selectionReducers.review.diagramMembers).toStrictEqual({ '7': '12' });
    const saved = createSnapshotStateForSaving(changed);
    expect(saved.selectionReducers.review.diagramMembers).toStrictEqual({ '7': '12' });
    expect(
      mergeSnapshotStateWithCurrentData(changed, { selectionReducers: {} }).selectionReducers.review.diagramMembers
    ).toStrictEqual({});
  });

  it('clears all overrides on header selection and restores subsequent card choices from a snapshot', () => {
    expect.hasAssertions();
    const first = getReviewMetricId({
      source: { kind: 'computed-set', id: '7' },
      property: 'Energy',
      dataType: 'float',
      unit: null
    });
    const second = getReviewMetricId({
      source: { kind: 'computed-set', id: '8' },
      property: 'Energy',
      dataType: 'float',
      unit: null
    });
    const store = legacy_createStore(rootReducer, applyMiddleware(thunk));
    store.dispatch(setTargetOn(7));
    store.dispatch(setReviewHeaderScore(first));
    store.dispatch(setReviewCardScore(10, second));
    store.dispatch(setReviewCardScore(11, first));
    store.dispatch(setReviewHeaderScore(second));
    expect(store.getState().selectionReducers.review.scoreDisplay).toStrictEqual({
      headerMetric: second,
      overrides: {}
    });
    store.dispatch(setReviewCardScore(10, first));
    store.dispatch({
      type: SET_REVIEW_SETTINGS,
      settings: { orderingBySide: { rhs: { sortOption: `SCORE:${first}`, ascending: false } } }
    });
    const saved = createSnapshotStateForSaving(store.getState());
    const restored = rootReducer(undefined, setEntireState(saved));
    expect(restored.selectionReducers.review.scoreDisplay).toStrictEqual({
      headerMetric: second,
      overrides: { 10: first }
    });
    expect(restored.selectionReducers.review.orderingBySide.rhs.sortOption).toBe(`SCORE:${first}`);
    store.dispatch(setReviewCardScore(10, ''));
    expect(store.getState().selectionReducers.review.scoreDisplay.overrides).toStrictEqual({});
    store.dispatch(setTargetOn(8));
    expect(store.getState().selectionReducers.review.scoreDisplay).toStrictEqual({ headerMetric: null, overrides: {} });
    expect(
      normalizeReviewSettings({
        scoreDisplay: { headerMetric: 'arbitrary', overrides: { 1: {}, 2: first } },
        orderingBySide: { rhs: { sortOption: 'SCORE:bad' }, lhs: { sortOption: `SCORE:${first}` } }
      })
    ).toMatchObject({
      scoreDisplay: { headerMetric: null, overrides: { 2: first } },
      orderingBySide: { rhs: { sortOption: 'POSE_NAME' }, lhs: { sortOption: 'POSE_NAME' } }
    });
  });

  it('saves settings and canonical RHS filters without runtime data, and restores full state without target-reset races', () => {
    expect.hasAssertions();
    let state = configure(rootReducer(undefined, setTargetOn(7)));
    state = rootReducer(
      state,
      setUnifiedFilterItem('rhs', {
        mainStatusFilters: ['GOOD', 'BAD'],
        activeOnly: true,
        filters: { detail: { value: 'v1' } },
        sortings: { observation: 'desc' },
        resetVersion: 9
      })
    );
    const native = { buffers: new Uint8Array(10) };
    native.self = native;
    state.selectionReducers.review = {
      ...state.selectionReducers.review,
      pending: Promise.resolve(),
      native,
      dialogOpen: true
    };
    state.previewReducers.molecule.imageCache = { 1: '<svg />' };
    const saved = createSnapshotStateForSaving(state);
    expect(saved.selectionReducers.review).toStrictEqual(normalizeReviewSettings(state.selectionReducers.review));
    expect(saved.selectionReducers.review.cardSizePercent).toBe(75);
    expect(saved.selectionReducers).not.toHaveProperty('reviewRevision');
    expect(saved.selectionReducers.unifiedFilter.rhs).not.toHaveProperty('resetVersion');
    expect(saved.previewReducers.molecule.imageCache).toStrictEqual({});
    expect(() => JSON.stringify(saved)).not.toThrow();
    const restored = rootReducer(undefined, setEntireState(saved));
    expect(restored.selectionReducers.review.open).toBe(true);
    expect(restored.selectionReducers.review.height).toBe(452);
    expect(restored.selectionReducers.review.cardSizePercent).toBe(75);
    expect(restored.selectionReducers.unifiedFilter.rhs.mainStatusFilters).toStrictEqual(['GOOD', 'BAD']);
    expect(restored.selectionReducers.unifiedFilter.rhs.activeOnly).toBe(true);
    expect(rootReducer(restored, setTargetOn(7)).selectionReducers.review).toBe(restored.selectionReducers.review);
  });

  it('defaults old and partially populated snapshots on full and incremental restore without leaking previous RHS predicates', () => {
    expect.hasAssertions();
    const current = configure(rootReducer(undefined, setTargetOn(7)));
    current.selectionReducers.unifiedFilter = {
      rhs: {
        mainStatusFilters: ['BAD'],
        activeOnly: true,
        filters: { molecule: { smiles: 'N' }, detail: { value: 'old' } }
      }
    };
    current.apiReducers.quality_statuses = [{ id: 4, status: 'GOOD' }];
    current.selectionReducers.filter = { active: true, value: 'previous LHS setting' };
    current.previewReducers.molecule.imageCache = { 1: '<svg />' };
    current.previewReducers.molecule.searchStringRHS = 'previous design';
    const older = { selectionReducers: { toBeDisplayedList: [], unifiedFilter: { detailRHS: { value: 'legacy' } } } };
    const merged = mergeSnapshotStateWithCurrentData(current, older);
    const incremental = selectionReducers(current.selectionReducers, reloadSelectionReducer(merged.selectionReducers));
    const full = rootReducer(current, setEntireState(older));
    [incremental, full.selectionReducers].forEach(selection => {
      expect(selection.review).toStrictEqual(normalizeReviewSettings());
      expect(selection.unifiedFilter.rhs).toMatchObject({
        mainStatusFilters: [],
        activeOnly: false,
        filters: { detail: { value: 'legacy' } },
        sortings: {}
      });
      expect(selection.unifiedFilter.rhs.filters).not.toHaveProperty('molecule');
      expect(selection.unifiedFilter.rhs.generalFilter).toStrictEqual({ active: false });
      expect(selection.reviewRevision).toBeGreaterThan(current.selectionReducers.reviewRevision);
    });
    expect(merged.apiReducers.quality_statuses).toStrictEqual(current.apiReducers.quality_statuses);
    expect(merged.selectionReducers.filter).toStrictEqual(current.selectionReducers.filter);
    expect(merged.previewReducers.molecule.imageCache).toStrictEqual({ 1: '<svg />' });
    expect(merged.previewReducers.molecule.searchStringRHS).toBe('');
    const partial = mergeSnapshotStateWithCurrentData(current, {
      selectionReducers: { review: { owner: 'rhs' }, unifiedFilter: { rhs: { filters: { detail: { value: 'new' } } } } }
    });
    expect(partial.selectionReducers.review.height).toBe(DEFAULT_REVIEW_HEIGHT);
    expect(partial.selectionReducers.review.cardSizePercent).toBe(100);
    expect(partial.selectionReducers.review.open).toBe(false);
    expect(partial.selectionReducers.unifiedFilter.rhs.filters).toStrictEqual({ detail: { value: 'new' } });
  });

  it('resets Review and image inputs when the target changes, preserving unrelated LHS and runtime contracts', () => {
    expect.hasAssertions();
    const current = configure(rootReducer(undefined, setTargetOn(7)));
    current.selectionReducers.unifiedFilter = { detail: { value: 'lhs' }, rhs: { mainStatusFilters: ['BAD'] } };
    current.previewReducers.molecule.imageCache = { 1: '<svg />' };
    const next = rootReducer(current, setTargetOn(8));
    expect(next.selectionReducers.review).toStrictEqual(normalizeReviewSettings());
    expect(next.selectionReducers.unifiedFilter.rhs).toStrictEqual({
      resetVersion: 1,
      generalFilter: { active: false }
    });
    expect(next.selectionReducers.unifiedFilter.detail).toBe(current.selectionReducers.unifiedFilter.detail);
    expect(next.previewReducers.molecule.imageCache).toStrictEqual({});
    expect(next.selectionReducers.fragmentDisplayList).toBe(current.selectionReducers.fragmentDisplayList);
    expect(next.nglReducers).toBe(current.nglReducers);
  });

  it('uses live quality history on full hydration and canonicalizes the score ID for every Review control', () => {
    expect.hasAssertions();
    const live = rootReducer(undefined, setTargetOn(7));
    const history = [{ id: 2, site_observation: 7, comment: 'Saved after the snapshot' }];
    const metric = '[ "dataset", "2", "Energy", "float", null ]';
    const saved = {
      apiReducers: { ...live.apiReducers, quality_statuses: [{ id: 1 }] },
      selectionReducers: {
        review: {
          scoreDisplay: { headerMetric: metric, overrides: { 7: metric } },
          orderingBySide: { rhs: { sortOption: `SCORE:${metric}` } }
        }
      }
    };
    const restored = rootReducer(
      { ...live, apiReducers: { ...live.apiReducers, quality_statuses: history } },
      setEntireState(saved)
    );
    const { scoreDisplay, orderingBySide } = restored.selectionReducers.review;
    expect(orderingBySide.rhs.sortOption).toBe(`SCORE:${scoreDisplay.headerMetric}`);
    expect(scoreDisplay.overrides[7]).toBe(scoreDisplay.headerMetric);
    expect(restored.apiReducers.quality_statuses).toBe(history);
    expect(rootReducer(undefined, setEntireState(saved)).apiReducers.quality_statuses).toStrictEqual([]);
    expect(rootReducer(live, setEntireState({ selectionReducers: null })).selectionReducers.review).toStrictEqual(
      normalizeReviewSettings()
    );
  });

  it('preserves configuration identity for repeated callbacks and normalizes malformed settings', () => {
    expect.hasAssertions();
    const state = configure(rootReducer(undefined, {}));
    expect(configure(state)).toBe(state);
    const changed = rootReducer(state, { type: SET_REVIEW_SETTINGS, settings: { height: 500 } });
    expect(changed.selectionReducers.review.orderingBySide).toBe(state.selectionReducers.review.orderingBySide);
    expect(changed.selectionReducers.review.ligandGroups).toBe(state.selectionReducers.review.ligandGroups);
    expect(
      normalizeReviewSettings({ owner: 'invalid', open: true, height: NaN, orderingBySide: { rhs: {} } })
    ).toMatchObject({
      owner: null,
      open: false,
      height: DEFAULT_REVIEW_HEIGHT,
      orderingBySide: { rhs: { sortOption: 'POSE_NAME', ascending: true } }
    });
  });

  it.each([
    [25, 50],
    [74, 75],
    [130, 100],
    [NaN, 100],
    [null, 100]
  ])('normalizes a saved card size of %p to %p percent', (input, expected) => {
    expect.hasAssertions();
    expect(normalizeReviewSettings({ cardSizePercent: input }).cardSizePercent).toBe(expected);
  });
});
