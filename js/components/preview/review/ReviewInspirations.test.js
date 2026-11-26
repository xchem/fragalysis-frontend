import React from 'react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { legacy_createStore } from 'redux';
import { ThemeProvider } from '../../../ui/styles';
import { getTheme } from '../../../theme';
import { ToastContext } from '../../toast';
import { ReviewInspirations } from './ReviewInspirations';
import { ReviewObservationLink } from './ReviewObservationLink';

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
const view = children => {
  const initial = {
    apiReducers: {
      target_on: 1,
      target_on_name: 'Target',
      target_on_aliases: ['compound_code', 'vendor', 'compound_code']
    },
    selectionReducers: { observationsDialogSide: 'lhs', isObservationDialogOpen: true, toBeDisplayedList: [] },
    nglReducers: { objectsInView: {} }
  };
  const store = legacy_createStore((state = initial) => state);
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
