import React, { useState } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Provider, useDispatch, useSelector } from 'react-redux';
import { applyMiddleware, combineReducers, legacy_createStore } from 'redux';
import { thunk } from 'redux-thunk';
import { MemoryRouter } from 'react-router-dom';
import { jsmeSetup } from '@loschmidt/jsme-react';
import { ThemeProvider } from '../../../ui/styles';
import { getTheme } from '../../../theme';
import { selectionReducers } from '../../../reducers/selection/selectionReducers';
import {
  setCoordinateFilterResults,
  setIsCoordinateFilterApplied,
  reloadSelectionReducer,
  setShowDisplayedMolecules,
  setUnifiedFilterItem
} from '../../../reducers/selection/actions';
import nglReducers from '../../../reducers/ngl/nglReducers';
import { loadNglObject, deleteNglObject } from '../../../reducers/ngl/actions';
import { OBJECT_TYPE } from '../../nglView/constants';
import { VIEWS } from '../../../constants/constants';
import { molecule } from '../molecule/redux/reducer';
import { setSearchStringOfHitNavigator } from '../molecule/redux/actions';
import { PoseListRHS } from '../molecule/poseListRHS';
import { NglContext } from '../../nglView/nglProvider';
import { LoadingContext } from '../../loading';
import ObservationUnifiedViewWrapper from '../molecule/observationUnifiedView/observationUnifiedViewWrapper';
import { filterCompoundsByStructure } from '../molecule/observationUnifiedView/api';
import { RhsReviewPanel } from './RhsReviewPanel';
import { ReviewContext } from './ReviewContext';
import { RHS_REVIEW_VIEW_CONFIG, useRhsObservationResult } from './useRhsObservationResult';
import { ToastContext } from '../../toast';
import apiReducers from '../../../reducers/api/apiReducers';
import { constants as apiConstants } from '../../../reducers/api/constants';
import { addQualityStatus, setTargetOn } from '../../../reducers/api/actions';
import { DJANGO_CONTEXT } from '../../../utils/djangoContext';
import { ReviewScoreProvider } from './ReviewScoreProvider';
import { loadReviewScoreData } from './reviewDataApi';
import { getReviewMetricId } from './reviewDataModel';
import { SET_REVIEW_SETTINGS } from '../../../constants/reviewSettings';

jest.mock('../../../utils/djangoContext', () => ({ DJANGO_CONTEXT: { pk: 7 } }));
jest.mock('../../rdkit/RDKitContext', () => ({ useRDKit: () => ({ RDKitModule: null, loading: false }) }));
jest.mock('./reviewDataApi', () => ({ loadReviewScoreData: jest.fn(async () => ({ definitions: [], records: [] })) }));
jest.mock('@loschmidt/jsme-react', () => ({
  jsmeSetup: jest.fn(),
  Jsme: ({ smiles, src }) => (
    <output aria-label="Structure editor" data-src={src}>
      {smiles}
    </output>
  )
}));
jest.mock('../molecule/observationUnifiedView/api', () => ({
  ...jest.requireActual('../molecule/observationUnifiedView/api'),
  filterCompoundsByStructure: jest.fn()
}));
jest.mock('../molecule/observationUnifiedView/observationUnifiedView', () => ({
  __esModule: true,
  default: ({ data, previousPose, nextPose }) => (
    <tr aria-label={data.associatedObs[0].virtual_name}>
      <td>{data.main_site_observation}</td>
      <td>{previousPose?.main_site_observation}</td>
      <td>{nextPose?.main_site_observation}</td>
    </tr>
  )
}));
jest.mock('../molecule/observationUnifiedView/table/filters/filterWrapper', () => ({
  FilterWrapper: ({ title, children, handleReset }) => (
    <section aria-label={title}>
      <button onClick={handleReset}>Reset {title}</button>
      {children}
    </section>
  )
}));

const navigation = jest.fn();
let currentResult;
const Navigator = () => {
  const result = useRhsObservationResult();
  currentResult = result;
  return (
    <ObservationUnifiedViewWrapper
      viewConfig={RHS_REVIEW_VIEW_CONFIG}
      items={result.poses.slice(0, 30)}
      navigationItems={result.poses}
      columnFilterConfig={result.columnFilterConfig}
      onPoseTransferNavigationItemsChange={navigation}
      allSelectedMolecules={[]}
      addMoleculeViewRef={jest.fn()}
      handleSetTagEditorAnchorEl={jest.fn()}
    />
  );
};
const Workspace = ({ realNavigator, persistentOrdering }) => {
  const [orderingBySide, setOrdering] = useState({});
  const savedOrdering = useSelector(state => state.selectionReducers.review.orderingBySide);
  const dispatch = useDispatch();
  const changeOrdering = (_side, value) =>
    persistentOrdering
      ? dispatch({
          type: SET_REVIEW_SETTINGS,
          settings: { orderingBySide: { ...savedOrdering, rhs: { ...savedOrdering.rhs, ...value } } }
        })
      : setOrdering({ rhs: value });
  return (
    <ReviewContext.Provider
      value={{ orderingBySide: persistentOrdering ? savedOrdering : orderingBySide, setOrdering: changeOrdering }}
    >
      <button onClick={() => changeOrdering('rhs', { ascending: false })}>Reverse toolbar</button>
      {realNavigator ? <PoseListRHS /> : <Navigator />}
      <ToastContext.Provider value={{ toastInfo: jest.fn() }}>
        <RhsReviewPanel />
      </ToastContext.Provider>
    </ReviewContext.Provider>
  );
};

const setup = (realNavigator = false, statuses = [], scoreData = null) => {
  const observations = Array.from({ length: 80 }, (_, i) => ({
    id: i + 1,
    cmpd: i + 1,
    code: `uploaded-observation-${i + 1}`,
    virtual_name: `v${i + 1}a`,
    smiles: 'CC',
    molecular_weight: scoreData ? 100 + (80 - i) : undefined,
    tags_set: [1]
  }));
  const api = {
    target_on: 1,
    target_id_list: [{ id: 1, title: 'Test' }],
    rhsDataIsLoaded: true,
    all_mol_lists: observations,
    tagList: [{ id: 1, meta_category: 'rhs' }],
    categoryList: [],
    rhs_compounds_list: observations.map(o => ({
      id: o.id,
      compound: o.cmpd,
      code: o.code,
      main_site_observation: o.id,
      site_observations: [o.id],
      associatedObs: [o],
      activityData: [
        { property_name: 'score', raw_value: o.id },
        { property_name: 'series', text_value: o.id % 2 ? 'alpha' : 'beta' }
      ]
    })),
    quality_statuses: statuses,
    lhs_extra_columns: [
      { result_property: 'score', data_type: 'float', visible: true },
      { result_property: 'series', data_type: 'text', visible: true }
    ]
  };
  const reducer = combineReducers({
    selectionReducers,
    previewReducers: combineReducers({ molecule }),
    apiReducers: (state = api, action) =>
      [apiConstants.ADD_QUALITY_STATUS, apiConstants.SET_TARGET_ON].includes(action.type)
        ? apiReducers(state, action)
        : state,
    targetReducers: (state = { currentProject: {} }) => state,
    nglReducers,
    datasetsReducers: (state = { moleculeLists: { 10: observations } }) => state
  });
  const initial = reducer(undefined, {});
  initial.selectionReducers = {
    ...initial.selectionReducers,
    rhs_selectedTagList: [{ id: 1 }],
    unifiedFilter: { detail: { value: 'LHS untouched' }, molecule: { smiles: 'N' } }
  };
  const store = legacy_createStore(reducer, initial, applyMiddleware(thunk));
  if (scoreData) loadReviewScoreData.mockResolvedValueOnce(scoreData);
  render(
    <Provider store={store}>
      <ThemeProvider theme={getTheme()}>
        <MemoryRouter>
          <NglContext.Provider value={{ getNglView: () => null }}>
            <LoadingContext.Provider value={{ moleculesAndTagsAreLoading: false }}>
              {scoreData ? (
                <ReviewScoreProvider>
                  <Workspace realNavigator={realNavigator} persistentOrdering />
                </ReviewScoreProvider>
              ) : (
                <Workspace realNavigator={realNavigator} />
              )}
            </LoadingContext.Provider>
          </NglContext.Provider>
        </MemoryRouter>
      </ThemeProvider>
    </Provider>
  );
  return store;
};

const withLayout = async check => {
  const observer = global.ResizeObserver;
  global.ResizeObserver = class {
    observe() {}
    disconnect() {}
  };
  const bounds = jest
    .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
    .mockReturnValue({ width: 1000, height: 420 });
  navigation.mockClear();
  try {
    await check();
  } finally {
    cleanup();
    bounds.mockRestore();
    global.ResizeObserver = observer;
  }
};

const gradeFixtures = () => [
  { id: 1, site_observation: 1, main_status: true, status: 'GOOD', user: 7 },
  { id: 2, site_observation: 2, main_status: true, status: 'MEDIOCRE', user: 7 },
  { id: 3, site_observation: 3, main_status: true, status: 'BAD', user: 7 },
  { id: 4, site_observation: 4, main_status: true, status: 'NONE', user: 7 },
  { id: 5, site_observation: 5, main_status: false, status: 'GOOD', user: 7 },
  { id: 6, site_observation: 6, main_status: true, status: 'GOOD', user: 7, comment: 'Created on load' }
];
const cardLabels = () => screen.getAllByRole('listitem').map(node => node.getAttribute('aria-label'));
const navigatorLabels = () =>
  screen
    .getAllByRole('row')
    .map(node => node.getAttribute('aria-label'))
    .filter(Boolean);
const gradeButton = colour => screen.getByRole('button', { name: `Filter ${colour} main status` });

describe('rhs navigator/review controlled filters', () => {
  it.each(['http://localhost:3030/bundles/', 'https://example.org/static/bundles/'])(
    'preloads and opens the same molecule editor from %s',
    async base => {
      expect.hasAssertions();
      const previous = window.__FRAGALYSIS_BUNDLE_BASE_URL__;
      window.__FRAGALYSIS_BUNDLE_BASE_URL__ = base;
      try {
        await withLayout(async () => {
          jsmeSetup.mockClear();
          setup();
          const script = base + 'jsme/jsme.nocache.js';
          expect(jsmeSetup).toHaveBeenCalledWith(script);
          expect(screen.getByLabelText('Structure editor')).toHaveAttribute('data-src', script);
        });
      } finally {
        window.__FRAGALYSIS_BUNDLE_BASE_URL__ = previous;
      }
    }
  );

  it('shares score and molecular-weight ordering across pagination while keeping card display overrides independent', async () => {
    expect.hasAssertions();
    await withLayout(async () => {
      const definitions = [
        { id: 1, result_property: 'Energy', data_type: 'float', unit: 'kcal/mol' },
        { id: 2, result_property: 'Outcome', data_type: 'text' },
        { id: 3, result_property: 'RMSD', data_type: 'float' }
      ];
      const records = Array.from({ length: 80 }, (_, index) => ({
        id: index + 1,
        computed_set: 10,
        site_observation: index + 1,
        result_property: 1,
        float_value: index === 79 ? null : -((index + 1) % 7)
      }));
      records.push({ id: 100, computed_set: 10, site_observation: 1, result_property: 2, text_value: 'accepted' });
      records.push({ id: 101, computed_set: 10, site_observation: 1, result_property: 3, float_value: 0.75 });
      const store = setup(true, [], { definitions, records });
      const metric = getReviewMetricId({ property: 1 });
      const rmsd = getReviewMetricId({ property: 3 });
      const legacyMetric = getReviewMetricId({
        source: { kind: 'computed-set', id: '10' },
        property: '1',
        dataType: 'float',
        unit: 'kcal/mol'
      });
      const first = () => within(screen.getByRole('listitem', { name: 'v1a', exact: true }));
      await waitFor(() => expect(screen.getByRole('combobox', { name: 'Header score' })).toHaveValue(metric));
      const header = screen.getByRole('combobox', { name: 'Header score' });
      expect(within(header).queryByRole('option', { name: /Outcome/ })).not.toBeInTheDocument();
      const scoreReads = loadReviewScoreData.mock.calls.length;
      expect(first().getByLabelText('Score value for v1a')).toHaveTextContent('-1');
      act(() =>
        store.dispatch({
          type: SET_REVIEW_SETTINGS,
          settings: { scoreDisplay: { headerMetric: legacyMetric, overrides: { 1: legacyMetric } } }
        })
      );
      expect(header).toHaveValue(metric);
      expect(first().getByRole('combobox', { name: 'Score for v1a' })).toHaveValue(metric);
      const scene = store.getState().nglReducers;
      act(() =>
        store.dispatch({
          type: SET_REVIEW_SETTINGS,
          settings: { orderingBySide: { rhs: { sortOption: `SCORE:${legacyMetric}`, ascending: true } } }
        })
      );
      expect(screen.getByRole('combobox', { name: 'Sort Review by' })).toHaveValue(`SCORE:${metric}`);
      const ascendingIds = Array.from({ length: 79 }, (_, index) => index + 1)
        .sort((a, b) => -(a % 7) + (b % 7) || a - b)
        .concat(80);
      expect(navigatorLabels()).toStrictEqual(ascendingIds.slice(0, 30).map(id => `v${id}a`));
      const mountedCards = cardLabels();
      expect(mountedCards).toStrictEqual(ascendingIds.slice(0, mountedCards.length).map(id => `v${id}a`));
      expect(screen.queryByLabelText('Score for v1a')).not.toBeInTheDocument();
      const visibleScore = screen.getByRole('combobox', { name: 'Score for v6a' });
      fireEvent.change(visibleScore, { target: { value: metric } });
      fireEvent.change(header, { target: { value: rmsd } });
      expect(visibleScore).toHaveValue('');
      expect(screen.getByLabelText('Score value for v6a')).toHaveTextContent('Unavailable');
      expect(screen.getByRole('combobox', { name: 'Sort designs by' })).toHaveTextContent('Energy');
      fireEvent.click(screen.getByRole('button', { name: 'Load next 30', exact: true }));
      expect(navigatorLabels()).toStrictEqual(ascendingIds.slice(0, 60).map(id => `v${id}a`));
      fireEvent.click(screen.getByRole('checkbox', { name: 'Ascending Review order' }));
      const descendingIds = Array.from({ length: 79 }, (_, index) => index + 1)
        .sort((a, b) => (a % 7) - (b % 7) || a - b)
        .concat(80);
      expect(navigatorLabels()).toStrictEqual(descendingIds.slice(0, 60).map(id => `v${id}a`));
      fireEvent.change(screen.getByRole('combobox', { name: 'Sort Review by' }), {
        target: { value: 'MOLECULAR_WEIGHT' }
      });
      await waitFor(() => expect(screen.queryByText('Calculating molecular weights…')).not.toBeInTheDocument());
      expect(navigatorLabels()[0]).toBe('v1a');
      fireEvent.click(screen.getByRole('checkbox', { name: 'Ascending Review order' }));
      expect(navigatorLabels()[0]).toBe('v80a');
      fireEvent.click(screen.getByRole('checkbox', { name: 'Ascending Review order' }));
      expect(first().getByRole('combobox', { name: 'Score for v1a' })).toHaveValue('');
      expect(first().getByLabelText('Score value for v1a')).toHaveTextContent('0.75');
      fireEvent.change(first().getByRole('combobox', { name: 'Score for v1a' }), { target: { value: metric } });
      expect(first().getByLabelText('Score value for v1a')).toHaveTextContent('-1');
      fireEvent.change(first().getByRole('combobox', { name: 'Score for v1a' }), { target: { value: '' } });
      expect(first().getByLabelText('Score value for v1a')).toHaveTextContent('0.75');
      expect(store.getState().nglReducers).toBe(scene);
      expect(store.getState().selectionReducers.unifiedFilter.detail).toStrictEqual({ value: 'LHS untouched' });
      expect(store.getState().selectionReducers.review.scoreDisplay.overrides).toStrictEqual({});
      expect(loadReviewScoreData.mock.calls).toHaveLength(scoreReads);
    });
  }, 60000);

  it('ignores a structure-search response from before snapshot restore even when the restored query is identical', async () => {
    expect.hasAssertions();
    await withLayout(async () => {
      const store = setup();
      const structure = within(screen.getByRole('region', { name: 'Filter (Molecule)' }));
      let resolve;
      filterCompoundsByStructure.mockReturnValueOnce(
        new Promise(accept => {
          resolve = accept;
        })
      );
      fireEvent.change(structure.getByRole('textbox'), { target: { value: 'CC' } });
      fireEvent.click(structure.getByRole('button', { name: 'Apply filter' }));
      const restored = store.getState().selectionReducers;
      act(() => store.dispatch(reloadSelectionReducer(restored)));
      await act(async () => resolve([1]));
      expect(store.getState().selectionReducers.unifiedFilter.rhs.filters.molecule).toStrictEqual(
        restored.unifiedFilter.rhs.filters.molecule
      );
      expect(currentResult.poses).toHaveLength(80);
    });
  });

  it('previews the whole target with a single visible design and leaves the store untouched', async () => {
    expect.hasAssertions();
    await withLayout(async () => {
      const store = setup(false, gradeFixtures());
      fireEvent.click(gradeButton('green'));
      const before = store.getState();
      fireEvent.click(screen.getByRole('button', { name: 'Export' }));
      const dialog = screen.getByRole('dialog', { name: 'WARNING!' });
      expect(dialog).toHaveAccessibleDescription(/all designs in this target.*80 designs loaded/);
      fireEvent.click(within(dialog).getByRole('button', { name: 'Export' }));
      expect(store.getState()).toBe(before);
      fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(store.getState()).toBe(before);
      expect(gradeButton('green')).toHaveAttribute('aria-pressed', 'true');
      expect(cardLabels()).toStrictEqual(['v1a']);
      expect(navigatorLabels()).toStrictEqual(['v1a']);
    });
  });

  it('includes all designs with no matching cards and dismisses the preview when the target changes', async () => {
    expect.hasAssertions();
    await withLayout(async () => {
      const store = setup();
      act(() => store.dispatch(setSearchStringOfHitNavigator('missing', 'rhs')));
      expect(screen.getByText('No designs to review.')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Export' }));
      expect(screen.getByRole('dialog', { name: 'WARNING!' })).toHaveAccessibleDescription(
        /all designs in this target.*80 designs loaded/
      );
      act(() => store.dispatch(setTargetOn(2)));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Export' })).toBeEnabled();
    });
  });

  it('combines independent header colours in both views and returns to unrestricted results when all are cleared', async () => {
    expect.hasAssertions();
    await withLayout(async () => {
      const store = setup(true, gradeFixtures());
      const before = store.getState();
      fireEvent.click(gradeButton('green'));
      expect(cardLabels()).toStrictEqual(['v1a']);
      expect(navigatorLabels()).toStrictEqual(['v1a']);
      fireEvent.click(gradeButton('yellow'));
      expect(cardLabels()).toStrictEqual(['v1a', 'v2a']);
      expect(navigatorLabels()).toStrictEqual(['v1a', 'v2a']);
      fireEvent.click(gradeButton('green'));
      expect(cardLabels()).toStrictEqual(['v2a']);
      fireEvent.click(gradeButton('ungraded'));
      expect(navigatorLabels()).toContain('v2a');
      expect(navigatorLabels()).toContain('v5a');
      expect(navigatorLabels()).toContain('v6a');
      expect(navigatorLabels()).not.toContain('v1a');
      expect(navigatorLabels()).not.toContain('v3a');
      fireEvent.click(gradeButton('yellow'));
      expect(cardLabels()[0]).toBe('v4a');
      fireEvent.click(gradeButton('ungraded'));
      expect(cardLabels()[0]).toBe('v1a');
      expect(navigatorLabels()).toHaveLength(30);
      expect(store.getState().selectionReducers.unifiedFilter.detail).toStrictEqual(
        before.selectionReducers.unifiedFilter.detail
      );
      expect(store.getState().selectionReducers.unifiedFilter.molecule).toStrictEqual(
        before.selectionReducers.unifiedFilter.molecule
      );
      expect(store.getState().selectionReducers.moleculeAllSelection).toBe(
        before.selectionReducers.moleculeAllSelection
      );
      expect(store.getState().nglReducers).toBe(before.nglReducers);
    });
  });

  it('reacts to confirmed grade changes under a selected colour and keeps empty Review reopenable for recovery', async () => {
    expect.hasAssertions();
    await withLayout(async () => {
      const store = setup(true, gradeFixtures());
      fireEvent.click(gradeButton('green'));
      act(() =>
        store.dispatch(
          addQualityStatus({ id: 10, site_observation: 1, main_status: true, status: 'MEDIOCRE', user: 7 })
        )
      );
      expect(screen.getByText('No designs to review.')).toBeInTheDocument();
      expect(navigatorLabels()).toStrictEqual([]);
      expect(screen.getByRole('button', { name: 'Review', exact: true })).toBeEnabled();
      expect(gradeButton('green')).toHaveAttribute('aria-pressed', 'true');
      fireEvent.click(gradeButton('yellow'));
      expect(cardLabels()).toStrictEqual(['v1a', 'v2a']);
      expect(navigatorLabels()).toStrictEqual(['v1a', 'v2a']);
      expect(screen.getByRole('button', { name: 'Quality status for v1a: MEDIOCRE' })).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Show all', exact: true }));
      ['green', 'yellow', 'red', 'ungraded'].forEach(colour =>
        expect(gradeButton(colour)).toHaveAttribute('aria-pressed', 'false')
      );
      expect(navigatorLabels()).toHaveLength(30);
      expect(store.getState().apiReducers.quality_statuses[0].status).toBe('MEDIOCRE');
    });
  });

  it('combines header colours with advanced peer-review and observation filters, then resets them together', async () => {
    expect.hasAssertions();
    await withLayout(async () => {
      const store = setup(false, [
        ...gradeFixtures(),
        { id: 7, site_observation: 2, main_status: false, status: 'BAD', user: 9 }
      ]);
      fireEvent.click(gradeButton('yellow'));
      const peer = within(screen.getByRole('region', { name: 'Sort / Filter (Peer Review)' }));
      fireEvent.click(peer.getAllByRole('checkbox', { name: 'Bad', exact: true })[1]);
      expect(cardLabels()).toStrictEqual(['v2a']);
      const observation = within(screen.getByRole('region', { name: 'Advanced Search' }));
      fireEvent.click(observation.getByRole('checkbox', { name: 'Observation code', exact: true }));
      fireEvent.change(observation.getByRole('textbox'), { target: { value: 'v1a' } });
      expect(screen.getByText('No designs to review.')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Show all', exact: true }));
      expect(gradeButton('yellow')).toHaveAttribute('aria-pressed', 'false');
      expect(peer.getAllByRole('checkbox', { name: 'Bad', exact: true })[1]).not.toBeChecked();
      expect(observation.getByRole('textbox')).toHaveValue('');
      expect(currentResult.poses).toHaveLength(80);
      expect(store.getState().selectionReducers.unifiedFilter.detail).toStrictEqual({ value: 'LHS untouched' });
    });
  });

  it('retains displayed grade non-matches only where the established displayed-item rules allow them', async () => {
    expect.hasAssertions();
    await withLayout(async () => {
      const store = setup(true, gradeFixtures());
      act(() => store.dispatch(setShowDisplayedMolecules(false, 'rhs')));
      const target = {
        name: 'uploaded-observation-3_PROTEIN_10',
        moleculeId: 3,
        OBJECT_TYPE: OBJECT_TYPE.HIT_PROTEIN,
        display_div: VIEWS.MAJOR_VIEW
      };
      act(() => store.dispatch(loadNglObject(target, [{ uuid: 'ack', type: 'cartoon', params: {}, visible: true }])));
      fireEvent.click(gradeButton('green'));
      expect(cardLabels()).toStrictEqual(['v3a', 'v1a']);
      expect(navigatorLabels()).toStrictEqual(['v1a']);
      act(() => store.dispatch(deleteNglObject(target)));
      expect(cardLabels()).toStrictEqual(['v1a']);
    });
  });

  it('allows logged-out users to filter without enabling grading or changing backend statuses', async () => {
    expect.hasAssertions();
    await withLayout(async () => {
      const saved = { ...DJANGO_CONTEXT };
      Object.assign(DJANGO_CONTEXT, { pk: undefined, authenticated: false, username: 'NOT_LOGGED_IN' });
      try {
        const store = setup(true, gradeFixtures());
        const statuses = store.getState().apiReducers.quality_statuses;
        expect(gradeButton('green')).toBeEnabled();
        fireEvent.click(gradeButton('green'));
        expect(cardLabels()).toStrictEqual(['v1a']);
        expect(navigatorLabels()).toStrictEqual(['v1a']);
        expect(screen.getByRole('button', { name: 'Select green personal grade for v1a' })).toBeDisabled();
        expect(screen.getByRole('button', { name: 'Export' })).toBeDisabled();
        expect(store.getState().apiReducers.quality_statuses).toBe(statuses);
      } finally {
        Object.keys(DJANGO_CONTEXT).forEach(key => delete DJANGO_CONTEXT[key]);
        Object.assign(DJANGO_CONTEXT, saved);
      }
    });
  });

  it('hides all inactive cards and navigator rows, follows ligand acknowledgements, and recovers with Show all', async () => {
    expect.hasAssertions();
    await withLayout(async () => {
      const store = setup(true);
      const ligand = {
        name: 'uploaded-observation-80_LIGAND_10',
        moleculeId: 80,
        OBJECT_TYPE: OBJECT_TYPE.LIGAND,
        display_div: VIEWS.MAJOR_VIEW
      };
      const protein = {
        ...ligand,
        name: 'uploaded-observation-79_PROTEIN_10',
        moleculeId: 79,
        OBJECT_TYPE: OBJECT_TYPE.HIT_PROTEIN
      };
      const representations = [{ uuid: 'ack', type: 'ball+stick', params: {}, visible: true }];
      act(() => {
        store.dispatch(loadNglObject(ligand, representations));
        store.dispatch(loadNglObject(protein, representations));
        store.dispatch(setShowDisplayedMolecules(false, 'rhs'));
      });
      fireEvent.click(screen.getByRole('button', { name: 'Hide all inactive', exact: true }));
      expect(store.getState().selectionReducers.rhs_selectedTagList).toStrictEqual([]);
      expect(screen.getAllByRole('listitem').map(item => item.getAttribute('aria-label'))).toStrictEqual(['v80a']);
      expect(screen.getByRole('row', { name: 'v80a' })).toBeInTheDocument();
      expect(screen.queryByRole('row', { name: 'v79a' })).not.toBeInTheDocument();
      const added = { ...ligand, name: 'uploaded-observation-79_LIGAND_10', moleculeId: 79 };
      act(() => store.dispatch(loadNglObject(added, representations)));
      expect(screen.getByRole('listitem', { name: 'v79a' })).toBeInTheDocument();
      act(() => store.dispatch(deleteNglObject(added)));
      expect(screen.queryByRole('listitem', { name: 'v79a' })).not.toBeInTheDocument();
      act(() => store.dispatch(deleteNglObject(ligand)));
      expect(screen.getByText('No designs to review.')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Review', exact: true })).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Export' })).toBeEnabled();
      expect(screen.getByRole('button', { name: 'Show all', exact: true })).toBeEnabled();
      expect(store.getState().nglReducers.objectsInView[protein.name]).toBeDefined();
      fireEvent.click(screen.getByRole('button', { name: 'Show all', exact: true }));
      expect(screen.getByRole('row', { name: 'v1a' })).toBeInTheDocument();
      expect(screen.getByRole('listitem', { name: 'v1a' })).toBeInTheDocument();
      expect(store.getState().selectionReducers.showDisplayedMoleculesRHS).toBe(false);
      expect(store.getState().nglReducers.objectsInView[protein.name]).toBeDefined();
    });
  });

  it('updates both views before pagination, preserves full arrow order, and reflects external reset in the widgets', async () => {
    expect.hasAssertions();
    await withLayout(async () => {
      const store = setup();
      expect(currentResult.poses).toHaveLength(80);
      expect(screen.getAllByRole('row')).toHaveLength(31);
      expect(navigation.mock.calls.at(-1)[0]).toHaveLength(80);
      const score = within(screen.getByRole('region', { name: 'Sort / Filter (score)' }));
      // An observation outside the initial 30 rows becomes visible through the shared column predicate.
      fireEvent.change(score.getByRole('textbox'), { target: { value: '80' } });
      expect(currentResult.poses.map(p => p.main_site_observation)).toStrictEqual([80]);
      expect(screen.getByRole('row', { name: 'v80a' })).toBeInTheDocument();
      expect(screen.getByRole('listitem', { name: 'v80a' })).toBeInTheDocument();
      act(() => store.dispatch(setUnifiedFilterItem('rhs', { filters: {}, sortings: {} })));
      expect(score.getByRole('textbox')).toHaveValue('');
      expect(currentResult.poses).toHaveLength(80);
      fireEvent.click(screen.getByRole('button', { name: 'Reverse toolbar' }));
      expect(currentResult.poses[0].main_site_observation).toBe(80);
      expect(screen.getAllByRole('listitem')[0]).toHaveAttribute('aria-label', 'v80a');
      fireEvent.click(score.getByRole('checkbox', { name: 'Enabled' }));
      fireEvent.click(score.getByRole('checkbox', { name: 'Ascending' }));
      expect(currentResult.poses[0].main_site_observation).toBe(1);
      expect(navigation.mock.calls.at(-1)[0][30].main_site_observation).toBe(31);
      const observation = within(screen.getByRole('region', { name: 'Advanced Search' }));
      fireEvent.click(observation.getByRole('checkbox', { name: 'Observation code', exact: true }));
      fireEvent.change(observation.getByRole('textbox'), { target: { value: 'v79a' } });
      expect(currentResult.poses.map(p => p.main_site_observation)).toStrictEqual([79]);
      expect(screen.getByRole('listitem', { name: 'v79a' })).toBeInTheDocument();
      act(() => store.dispatch(setUnifiedFilterItem('rhs', { filters: {}, sortings: {} })));
      expect(observation.getByRole('textbox')).toHaveValue('');
      expect(observation.getByRole('checkbox', { name: 'Observation code', exact: true })).not.toBeChecked();
      expect(score.getByRole('checkbox', { name: 'Enabled' })).not.toBeChecked();
      expect(currentResult.poses).toHaveLength(80);
      expect(store.getState().selectionReducers.unifiedFilter.detail).toStrictEqual({ value: 'LHS untouched' });
      expect(store.getState().selectionReducers.unifiedFilter.molecule).toStrictEqual({ smiles: 'N' });
      const before = currentResult.poses;
      act(() => store.dispatch({ type: 'unrelated action' }));
      expect(currentResult.poses).toBe(before);
      act(() => store.dispatch(setUnifiedFilterItem('unrelatedLHS', { value: 'changed' })));
      expect(currentResult.poses).toBe(before);
    });
  });

  it('controls text, review and structure values independently of the legacy LHS filters', async () => {
    expect.hasAssertions();
    await withLayout(async () => {
      const store = setup();
      const series = within(screen.getByRole('region', { name: 'Sort / Filter (series)' }));
      fireEvent.change(series.getByRole('textbox'), { target: { value: 'beta' } });
      expect(currentResult.poses).toHaveLength(40);
      const peer = within(screen.getByRole('region', { name: 'Sort / Filter (Peer Review)' }));
      fireEvent.click(peer.getAllByRole('checkbox', { name: 'Good', exact: true })[0]);
      expect(currentResult.poses).toHaveLength(0);
      expect(screen.getByText('No designs to review.')).toBeInTheDocument();
      act(() => store.dispatch(setUnifiedFilterItem('rhs', { filters: {}, sortings: {} })));
      expect(series.getByRole('textbox')).toHaveValue('');
      expect(peer.getAllByRole('checkbox', { name: 'Good', exact: true })[0]).not.toBeChecked();
      const structure = within(screen.getByRole('region', { name: 'Filter (Molecule)' }));
      fireEvent.change(structure.getByRole('textbox'), { target: { value: 'CO' } });
      expect(structure.getByLabelText('Structure editor')).toHaveTextContent('CO');
      act(() => store.dispatch(setUnifiedFilterItem('rhs', { filters: {}, sortings: {} })));
      expect(structure.getByRole('textbox')).toHaveValue('');
      expect(structure.getByLabelText('Structure editor')).toHaveTextContent('');
      expect(currentResult.poses).toHaveLength(80);
    });
  });

  it('ignores a structure reply after reset and applies an empty successful match to both views', async () => {
    expect.hasAssertions();
    await withLayout(async () => {
      const store = setup();
      const structure = within(screen.getByRole('region', { name: 'Filter (Molecule)' }));
      let complete;
      filterCompoundsByStructure.mockImplementationOnce(
        () =>
          new Promise(resolve => {
            complete = resolve;
          })
      );
      fireEvent.change(structure.getByRole('textbox'), { target: { value: 'CO' } });
      fireEvent.click(structure.getByRole('button', { name: 'Apply filter' }));
      fireEvent.click(screen.getByRole('button', { name: 'Show all', exact: true }));
      await act(async () => complete([80]));
      expect(currentResult.poses).toHaveLength(80);
      expect(structure.getByRole('textbox')).toHaveValue('');
      filterCompoundsByStructure.mockResolvedValueOnce([]);
      fireEvent.change(structure.getByRole('textbox'), { target: { value: 'NN' } });
      await act(async () => fireEvent.click(structure.getByRole('button', { name: 'Apply filter' })));
      expect(currentResult.poses).toHaveLength(0);
      expect(screen.getByText('No designs to review.')).toBeInTheDocument();
      expect(store.getState().selectionReducers.unifiedFilter.molecule).toStrictEqual({ smiles: 'N' });
    });
  });

  it('resets controlled RHS widgets and complete results with Show all while preserving column sorts and the scene', async () => {
    expect.hasAssertions();
    await withLayout(async () => {
      const store = setup();
      const score = within(screen.getByRole('region', { name: 'Sort / Filter (score)' }));
      const series = within(screen.getByRole('region', { name: 'Sort / Filter (series)' }));
      const peer = within(screen.getByRole('region', { name: 'Sort / Filter (Peer Review)' }));
      const structure = within(screen.getByRole('region', { name: 'Filter (Molecule)' }));
      const observation = within(screen.getByRole('region', { name: 'Advanced Search' }));
      fireEvent.change(score.getByRole('textbox'), { target: { value: '80' } });
      fireEvent.click(score.getByRole('checkbox', { name: 'Enabled' }));
      fireEvent.click(score.getByRole('checkbox', { name: 'Ascending' }));
      fireEvent.change(series.getByRole('textbox'), { target: { value: 'beta' } });
      fireEvent.click(peer.getAllByRole('checkbox', { name: 'Good', exact: true })[0]);
      fireEvent.change(structure.getByRole('textbox'), { target: { value: 'CO' } });
      fireEvent.click(observation.getByRole('checkbox', { name: 'Observation code', exact: true }));
      fireEvent.change(observation.getByRole('textbox'), { target: { value: 'v79a' } });
      act(() => {
        store.dispatch(setSearchStringOfHitNavigator('missing', 'rhs'));
        store.dispatch(setCoordinateFilterResults([80], 'rhs'));
        store.dispatch(setIsCoordinateFilterApplied(true, 'rhs'));
      });
      expect(currentResult.poses).toHaveLength(0);
      const before = store.getState();
      fireEvent.click(screen.getByRole('button', { name: 'Show all', exact: true }));
      expect(score.getByRole('textbox')).toHaveValue('');
      expect(score.getByRole('checkbox', { name: 'Enabled' })).toBeChecked();
      expect(score.getByRole('checkbox', { name: 'Ascending' })).toBeChecked();
      expect(series.getByRole('textbox')).toHaveValue('');
      expect(structure.getByRole('textbox')).toHaveValue('');
      expect(structure.getByLabelText('Structure editor')).toHaveTextContent('');
      expect(peer.getAllByRole('checkbox', { name: 'Good', exact: true })[0]).not.toBeChecked();
      expect(observation.getByRole('textbox')).toHaveValue('');
      expect(observation.getByRole('checkbox', { name: 'Observation code', exact: true })).not.toBeChecked();
      expect(currentResult.poses).toHaveLength(80);
      expect(currentResult.reviewPoses).toHaveLength(80);
      expect(currentResult.poses[0].main_site_observation).toBe(1);
      expect(navigation.mock.calls.at(-1)[0]).toHaveLength(80);
      expect(store.getState().previewReducers.molecule.searchStringRHS).toBe('');
      expect(store.getState().nglReducers).toBe(before.nglReducers);
      expect(store.getState().selectionReducers.toBeDisplayedList).toBe(before.selectionReducers.toBeDisplayedList);
      expect(store.getState().selectionReducers.unifiedFilter.detail).toBe(
        before.selectionReducers.unifiedFilter.detail
      );
      expect(store.getState().selectionReducers.isCoordinateFilterApplied).toBe(true);
      expect(store.getState().selectionReducers.isCoordinateFilterAppliedRHS).toBe(false);
    });
  });

  it('clears the actual navigator search with Show all and cancels a pending debounce before its first update', async () => {
    expect.hasAssertions();
    jest.useFakeTimers();
    try {
      await withLayout(async () => {
        const store = setup(true);
        const search = screen.getByPlaceholderText('Search');
        fireEvent.change(search, { target: { value: 'v79a' } });
        expect(search).toHaveValue('v79a');
        expect(store.getState().previewReducers.molecule.searchStringRHS).toBe('');
        fireEvent.click(screen.getByRole('button', { name: 'Show all', exact: true }));
        expect(screen.getByPlaceholderText('Search')).toHaveValue('');
        act(() => jest.advanceTimersByTime(1000));
        expect(store.getState().previewReducers.molecule.searchStringRHS).toBe('');
        expect(screen.getByRole('row', { name: 'v1a' })).toBeInTheDocument();
        fireEvent.change(screen.getByPlaceholderText('Search'), { target: { value: 'v79a' } });
        const focusedSearch = screen.getByPlaceholderText('Search');
        focusedSearch.focus();
        act(() => jest.advanceTimersByTime(1000));
        expect(screen.getByRole('row', { name: 'v79a' })).toBeInTheDocument();
        expect(screen.getByPlaceholderText('Search')).toBe(focusedSearch);
        expect(focusedSearch).toHaveFocus();
        fireEvent.click(screen.getByRole('button', { name: 'Show all', exact: true }));
        expect(screen.getByPlaceholderText('Search')).toHaveValue('');
        expect(screen.getByRole('row', { name: 'v1a' })).toBeInTheDocument();
      });
    } finally {
      jest.useRealTimers();
    }
  });

  it('keeps real navigator filter controls mounted through an empty result and recovers rows after reset', async () => {
    expect.hasAssertions();
    await withLayout(async () => {
      setup(true);
      const observation = within(screen.getByRole('region', { name: 'Advanced Search' }));
      const checkbox = observation.getByRole('checkbox', { name: 'Observation code', exact: true });
      fireEvent.click(checkbox);
      expect(screen.getByText('No designs to review.')).toBeInTheDocument();
      expect(observation.getByRole('textbox')).toBeInTheDocument();
      fireEvent.change(observation.getByRole('textbox'), { target: { value: 'v79a' } });
      expect(screen.getByRole('listitem', { name: 'v79a' })).toBeInTheDocument();
      expect(screen.getByRole('row', { name: 'v79a' })).toBeInTheDocument();
      fireEvent.change(observation.getByRole('textbox'), { target: { value: 'uploaded-observation-79' } });
      expect(screen.getByRole('listitem', { name: 'v79a' })).toBeInTheDocument();
      fireEvent.change(observation.getByRole('textbox'), { target: { value: 'no matching design' } });
      expect(screen.queryByRole('row', { name: 'v79a' })).not.toBeInTheDocument();
      fireEvent.click(observation.getByRole('button', { name: 'Reset Advanced Search' }));
      expect(checkbox).not.toBeChecked();
      expect(observation.getByRole('textbox')).toHaveValue('');
      expect(screen.getByRole('row', { name: 'v1a' })).toBeInTheDocument();
      expect(screen.getByRole('listitem', { name: 'v1a' })).toBeInTheDocument();
      expect(screen.getAllByRole('row')).toHaveLength(31);
      fireEvent.click(screen.getByRole('button', { name: 'Load next 30' }));
      expect(screen.getAllByRole('row')).toHaveLength(61);
    });
  });

  it('retains an acknowledged protein card with navigator bypass off and keeps Review available until its last object is removed', async () => {
    expect.hasAssertions();
    await withLayout(async () => {
      const store = setup(true);
      act(() => store.dispatch(setShowDisplayedMolecules(false, 'rhs')));
      const observation = within(screen.getByRole('region', { name: 'Advanced Search' }));
      fireEvent.click(observation.getByRole('checkbox', { name: 'Observation code', exact: true }));
      fireEvent.change(observation.getByRole('textbox'), { target: { value: 'v3a' } });
      const target = {
        name: 'uploaded-observation-80_PROTEIN_10',
        moleculeId: 80,
        OBJECT_TYPE: OBJECT_TYPE.HIT_PROTEIN,
        display_div: VIEWS.MAJOR_VIEW
      };
      act(() => store.dispatch(loadNglObject(target, [{ uuid: 'ack', type: 'cartoon', params: {}, visible: true }])));
      expect(screen.getAllByRole('listitem').map(item => item.getAttribute('aria-label'))).toStrictEqual([
        'v80a',
        'v3a'
      ]);
      expect(screen.queryByRole('row', { name: 'v80a' })).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Review', exact: true })).toBeEnabled();
      fireEvent.click(observation.getByRole('button', { name: 'Reset Advanced Search' }));
      expect(screen.getAllByRole('listitem')[0]).toHaveAttribute('aria-label', 'v1a');
      expect(screen.queryByRole('listitem', { name: 'v80a' })).not.toBeInTheDocument();
      fireEvent.click(observation.getByRole('checkbox', { name: 'Observation code', exact: true }));
      fireEvent.change(observation.getByRole('textbox'), { target: { value: 'no matching observation' } });
      expect(screen.getAllByRole('listitem')).toHaveLength(1);
      expect(screen.getByRole('button', { name: 'Review', exact: true })).toBeEnabled();
      act(() => store.dispatch(deleteNglObject(target)));
      expect(screen.getByText('No designs to review.')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Review', exact: true })).toBeDisabled();
      expect(observation.getByRole('textbox')).toBeInTheDocument();
    });
  });
});
