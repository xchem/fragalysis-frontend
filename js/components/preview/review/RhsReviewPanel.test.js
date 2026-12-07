import { designPose } from '../molecule/utils/fixtures/designPose';
import React, { useState } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { applyMiddleware, combineReducers, legacy_createStore } from 'redux';
import { thunk } from 'redux-thunk';
import { ThemeProvider } from '../../../ui/styles';
import { getTheme } from '../../../theme';
import { selectionReducers } from '../../../reducers/selection/selectionReducers';
import { setRHSDisplayAllMolecules, setRHSSelectedTags } from '../../../reducers/selection/actions';
import { molecule } from '../molecule/redux/reducer';
import { setSearchStringOfHitNavigator } from '../molecule/redux/actions';
import { RhsReviewPanel } from './RhsReviewPanel';
import { savePersonalReview } from './reviewCommentApi';
import { ReviewContext } from './ReviewContext';
import { ToastContext } from '../../toast';

jest.mock('../../rdkit/RDKitContext', () => ({ useRDKit: () => ({ RDKitModule: null, loading: false }) }));
jest.mock('./reviewDataApi', () => ({ loadReviewScoreData: jest.fn(async () => ({ definitions: [], records: [] })) }));
jest.mock('./reviewCommentApi', () => ({ ...jest.requireActual('./reviewCommentApi'), savePersonalReview: jest.fn() }));
jest.mock('../../../utils/djangoContext', () => ({ DJANGO_CONTEXT: { pk: 7 } }));

const observations = [1, 2, 3].map(id => ({ id, code: `v${id}a`, cmpd: id, tags_set: id < 3 ? [id] : [] }));
const tags = [1, 2].map(id => ({ id, meta_category: 'rhs', category: 1, site_observations: [id] }));
const OrderingControls = () => {
  const [orderingBySide, setOrdering] = useState({});
  return (
    <ReviewContext.Provider value={{ orderingBySide, setOrdering: (_side, value) => setOrdering({ rhs: value }) }}>
      <button onClick={() => setOrdering({ rhs: { ascending: false } })}>Reverse toolbar order</button>
      <RhsReviewPanel />
    </ReviewContext.Provider>
  );
};

describe('rhs review observation cards', () => {
  it('shows both datasets, follows tag/search/ordering state, and leaves images inactive', async () => {
    expect.hasAssertions();
    const originalObserver = global.ResizeObserver;
    global.ResizeObserver = class {
      observe() {}
      disconnect() {}
    };
    const bounds = jest
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockReturnValue({ width: 1000, height: 420 });
    const api = {
      target_on: 1,
      all_mol_lists: observations,
      rhs_compounds_list: observations.map(designPose),
      tagList: tags,
      categoryList: [],
      noTagsReceived: false,
      rhsDataIsLoaded: true
    };
    const datasets = { moleculeLists: { 10: [observations[0]], 20: [observations[1], observations[2]] } };
    const reducer = combineReducers({
      apiReducers: (state = api) => state,
      datasetsReducers: (state = datasets) => state,
      selectionReducers,
      previewReducers: combineReducers({ molecule })
    });
    const initial = reducer(undefined, {});
    const cached = {
      ...initial,
      selectionReducers: selectionReducers(initial.selectionReducers, setRHSSelectedTags(tags)),
      previewReducers: {
        molecule: {
          ...initial.previewReducers.molecule,
          imageCache: { 1: '<svg xmlns="http://www.w3.org/2000/svg" />' }
        }
      }
    };
    const viewStore = legacy_createStore(reducer, cached, applyMiddleware(thunk));
    const view = render(
      <Provider store={viewStore}>
        <ThemeProvider theme={getTheme()}>
          <ToastContext.Provider value={{ toastInfo: jest.fn() }}>
            <OrderingControls />
          </ToastContext.Provider>
        </ThemeProvider>
      </Provider>
    );
    try {
      expect(screen.getAllByRole('listitem').map(item => item.getAttribute('aria-label'))).toStrictEqual([
        'v1a',
        'v2a'
      ]);
      expect(screen.getByText('Molecule image unavailable')).toBeInTheDocument();
      expect(screen.getAllByRole('button', { name: '2D', pressed: true })).toHaveLength(2);
      expect(screen.getAllByRole('button', { name: '3D', pressed: false })).toHaveLength(2);
      expect(screen.queryByTitle(/^3D ligands for /)).not.toBeInTheDocument();
      const beforeClick = viewStore.getState();
      fireEvent.click(screen.getByRole('img', { name: 'Molecule v1a' }));
      expect(viewStore.getState()).toBe(beforeClick);
      expect(screen.getByRole('checkbox', { name: 'Ascending Review order' })).toBeChecked();
      const slider = screen.getByRole('slider', { name: 'Card size' });
      expect(slider).toHaveValue('100');
      fireEvent.change(slider, { target: { value: '75' } });
      expect(slider).toHaveAttribute('aria-valuetext', '75%');
      expect(viewStore.getState().selectionReducers.review.cardSizePercent).toBe(75);
      expect(screen.getByRole('presentation').style.gridTemplateColumns).toBe('repeat(3, minmax(0, 360px))');
      act(() => viewStore.dispatch(setRHSDisplayAllMolecules(true)));
      expect(screen.getAllByRole('listitem')).toHaveLength(3);
      fireEvent.click(screen.getByRole('button', { name: 'Reverse toolbar order' }));
      expect(screen.getAllByRole('listitem').map(item => item.getAttribute('aria-label'))).toStrictEqual([
        'v3a',
        'v2a',
        'v1a'
      ]);
      fireEvent.change(screen.getByRole('textbox', { name: 'Comments for v1a' }), { target: { value: 'Look again' } });
      savePersonalReview.mockResolvedValueOnce({
        id: 101,
        site_observation: 1,
        status: 'BAD',
        comment: 'None',
        user: 7
      });
      await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Select red personal grade for v1a' })));
      expect(savePersonalReview).toHaveBeenCalledWith(1, 'BAD', 'None', 7);
      act(() => viewStore.dispatch(setSearchStringOfHitNavigator('v2', 'rhs')));
      expect(screen.getAllByRole('listitem')).toHaveLength(1);
      expect(screen.getByRole('listitem')).toHaveAttribute('aria-label', 'v2a');
      expect(screen.getByRole('textbox', { name: 'Comments for v2a' })).toHaveValue('');
      expect(screen.getByRole('button', { name: 'Select red personal grade for v2a' })).toHaveAttribute(
        'aria-pressed',
        'false'
      );
      act(() => viewStore.dispatch(setSearchStringOfHitNavigator('', 'rhs')));
      expect(screen.getByRole('textbox', { name: 'Comments for v1a' })).toHaveValue('Look again');
      expect(screen.getByRole('button', { name: 'Select red personal grade for v1a' })).toHaveAttribute(
        'aria-pressed',
        'true'
      );
      expect(viewStore.getState().selectionReducers.lhs_selectedTagList).toBe(
        initial.selectionReducers.lhs_selectedTagList
      );
    } finally {
      view.unmount();
      global.ResizeObserver = originalObserver;
      bounds.mockRestore();
    }
  });
});
