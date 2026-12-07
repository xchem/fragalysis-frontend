import React from 'react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { legacy_createStore } from 'redux';
import { ThemeProvider } from '../../../ui/styles';
import { getTheme } from '../../../theme';
import { ToastContext } from '../../toast';
import { ReviewInspirations } from './ReviewInspirations';
import { ReviewObservationLink } from './ReviewObservationLink';
import { RhsReviewCard } from './ReviewCardView';
import { selectionReducers } from '../../../reducers/selection/selectionReducers';
import { UPDATE_REVIEW_CARD } from '../../../constants/reviewSettings';

jest.mock('./MoleculeReviewImage', () => ({
  MoleculeReviewImage: ({ label }) => <img alt={`Molecule ${label}`} />
}));

const inspiration = id => ({
  id: String(id),
  label: `x${id}`,
  designId: `CMP-${id}`,
  smiles: 'CC',
  observation: { id, code: `x${id}`, smiles: 'CC', compound_code: `CMP-${id}` }
});
const withViewport = async check => {
  let width = 300;
  const observers = [];
  const previous = global.ResizeObserver;
  global.ResizeObserver = class {
    constructor(notify) {
      this.notify = notify;
      observers.push(this);
    }
    observe(node) {
      this.node = node;
    }
    disconnect() {
      this.node = null;
    }
  };
  const bounds = jest
    .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
    .mockImplementation(() => ({ width, height: 112 }));
  const resize = next => {
    width = next;
    act(() => observers.filter(observer => observer.node).forEach(observer => observer.notify()));
  };
  try {
    await check({ resize, observers });
  } finally {
    cleanup();
    bounds.mockRestore();
    global.ResizeObserver = previous;
  }
};
const view = (children, review = {}) => {
  const initial = {
    apiReducers: {
      target_on: 1,
      target_on_name: 'Target',
      target_on_aliases: ['compound_code', 'vendor', 'compound_code']
    },
    selectionReducers: { review, observationsDialogSide: 'lhs', isObservationDialogOpen: true, toBeDisplayedList: [] },
    nglReducers: { objectsInView: {} }
  };
  const store = legacy_createStore((state = initial, action) => {
    const selection = selectionReducers(state.selectionReducers, action);
    return selection === state.selectionReducers ? state : { ...state, selectionReducers: selection };
  });
  return {
    store,
    ...render(
      <Provider store={store}>
        <ThemeProvider theme={getTheme()}>
          <ToastContext.Provider value={{ toastInfo: jest.fn() }}>{children}</ToastContext.Provider>
        </ThemeProvider>
      </Provider>
    )
  };
};

describe('review inspiration strip and linked identifiers', () => {
  it('retains a checked map across horizontal virtualization and labels missing map files', async () => {
    expect.hasAssertions();
    await withViewport(async ({ resize }) => {
      const item = { id: '1', label: 'v1', inspirations: Array.from({ length: 10 }, (_, i) => inspiration(i + 10)) };
      item.inspirations[0].observation.event_file = '/hit.ccp4';
      const result = view(
        <RhsReviewCard id={item.id} label={item.label} details={<ReviewInspirations item={item} />} />,
        { cardViews: { [item.id]: { mode: '3D' } } }
      );
      resize(144);
      const initialState = result.store.getState();
      const strip = screen.getByRole('region', { name: 'Scroll inspirations for v1' });
      const checkbox = () => screen.queryByRole('checkbox', { name: 'Event map for x10' });
      expect(screen.queryByRole('img')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Center on ligand for x10' })).toBeVisible();
      expect(screen.getByRole('button', { name: 'Show x10 in this 3D card' })).toBeDisabled();
      expect(screen.queryByRole('button', { name: 'Show ligand for x10' })).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Details for x10' })).toBeVisible();
      expect(screen.getByRole('checkbox', { name: 'Event map for x11' })).toBeDisabled();
      fireEvent.click(checkbox());
      fireEvent.scroll(strip, { target: { scrollLeft: 1200 } });
      expect(checkbox()).not.toBeInTheDocument();
      fireEvent.scroll(strip, { target: { scrollLeft: 0 } });
      expect(checkbox()).toBeChecked();
      expect(result.store.getState().selectionReducers.review.cardViews[item.id].enabledMapIds).toStrictEqual(['10']);
      expect(result.store.getState().nglReducers).toBe(initialState.nglReducers);
      expect(result.store.getState().selectionReducers.toBeDisplayedList).toBe(
        initialState.selectionReducers.toBeDisplayedList
      );
      const chooseMode = mode =>
        act(() => result.store.dispatch({ type: UPDATE_REVIEW_CARD, id: item.id, revision: 0, settings: { mode } }));
      chooseMode('Interactions');
      expect(screen.getByRole('button', { name: 'Center on ligand for x10' })).toBeVisible();
      expect(screen.getByRole('img', { name: 'Molecule x10' })).toBeVisible();
      expect(checkbox()).not.toBeInTheDocument();
      chooseMode('3D');
      expect(screen.queryByRole('img')).not.toBeInTheDocument();
      expect(checkbox()).toBeChecked();
      chooseMode('2D');
      expect(screen.getByRole('button', { name: 'Center on ligand for x10' })).toBeVisible();
      expect(screen.getByRole('img', { name: 'Molecule x10' })).toBeVisible();
      expect(checkbox()).not.toBeInTheDocument();
    });
  });

  it('bounds mounted molecule work, reaches the last inspiration and remeasures without losing unchanged scroll', async () => {
    expect.hasAssertions();
    await withViewport(async ({ resize, observers }) => {
      const item = { label: 'v1', inspirations: Array.from({ length: 10000 }, (_, index) => inspiration(index + 10)) };
      const result = view(<ReviewInspirations item={item} />);
      const strip = screen.getByRole('region', { name: 'Scroll inspirations for v1' });
      expect(screen.getAllByRole('img')).toHaveLength(3);
      expect(screen.queryByRole('img', { name: 'Molecule x9999' })).not.toBeInTheDocument();
      fireEvent.scroll(strip, { target: { scrollLeft: 152 * 500 } });
      expect(screen.getAllByRole('img')).toHaveLength(4);
      expect(screen.queryByRole('img', { name: 'Molecule x10' })).not.toBeInTheDocument();
      const before = strip.scrollLeft;
      resize(144);
      expect(strip.scrollLeft).toBe(before);
      expect(screen.getAllByRole('img').length).toBeLessThanOrEqual(3);
      fireEvent.scroll(strip, { target: { scrollLeft: 1520000 } });
      expect(screen.getByRole('button', { name: 'Details for x10009' })).toBeInTheDocument();
      expect(screen.getAllByRole('img').length).toBeLessThanOrEqual(3);
      expect(strip).toHaveAttribute('tabindex', '0');
      result.unmount();
      expect(observers.every(observer => !observer.node)).toBe(true);
    });
  });

  it('exposes missing inspiration IDs, empty input and independently labelled viewer controls', async () => {
    expect.hasAssertions();
    await withViewport(async ({ resize }) => {
      const first = view(
        <ReviewInspirations item={{ label: 'v1', inspirations: [inspiration(10)], missingInspirationIds: ['999'] }} />
      );
      resize(600);
      expect(screen.getByText('Inspirations (2)')).toBeInTheDocument();
      expect(screen.getByText('Inspiration 999 unavailable')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Show ligand for x10' })).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Center on ligand for x10' })).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Details for x10' })).toHaveTextContent('CMP-10');
      first.unmount();
      view(<ReviewInspirations item={{ label: 'v2' }} />);
      expect(screen.getByText('No inspirations available.')).toBeInTheDocument();
      expect(screen.queryByRole('img')).not.toBeInTheDocument();
    });
  });

  it('reuses the correct properties view and leaves navigator ownership, selection and scene state untouched', () => {
    expect.hasAssertions();
    const design = inspiration(1);
    design.label = 'v1a';
    design.designId = 'P810';
    const result = view(
      <>
        <ReviewObservationLink item={design} />
        <ReviewObservationLink item={inspiration(10)} />
      </>
    );
    const before = result.store.getState();
    fireEvent.click(screen.getByRole('button', { name: 'Details for v1a' }));
    const dialog = screen.getByRole('dialog', { name: 'P810 — v1a' });
    expect(within(dialog).getByText('P810 — v1a')).toBeInTheDocument();
    expect(within(dialog).getByText('CMP-1')).toBeInTheDocument();
    expect(within(dialog).getByText('x1')).toBeInTheDocument();
    expect(result.store.getState()).toBe(before);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close details' }));
    fireEvent.click(screen.getByRole('button', { name: 'Details for x10' }));
    expect(screen.getByRole('dialog', { name: 'CMP-10 — x10' })).toHaveTextContent('CMP-10');
    expect(result.store.getState()).toBe(before);
    result.unmount();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('uses a virtual observation name when its code is absent and normalizes optional aliases for the existing table', () => {
    expect.hasAssertions();
    view(
      <ReviewObservationLink
        item={{
          id: '2',
          label: 'v2a',
          designId: 'P944',
          smiles: 'CC',
          observation: { id: 2, code: null, virtual_name: 'v2a', compound_code: null }
        }}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Details for v2a' }));
    const dialog = within(screen.getByRole('dialog', { name: 'P944 — v2a' }));
    expect(dialog.getByRole('cell', { name: 'v2a' })).toBeInTheDocument();
    expect(dialog.getAllByText('copy compound_code')).toHaveLength(1);
    expect(dialog.queryByText('null')).not.toBeInTheDocument();
  });
});
