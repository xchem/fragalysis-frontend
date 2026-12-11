import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { ThemeProvider } from '../../../ui/styles';
import { getTheme } from '../../../theme';
import { ReviewWorkspace } from './ReviewWorkspace';
import { ReviewButton } from './ReviewButton';
import { Provider } from 'react-redux';
import { legacy_createStore, combineReducers } from 'redux';
import { selectionReducers } from '../../../reducers/selection/selectionReducers';
import { reloadSelectionReducer } from '../../../reducers/selection/actions';
import { normalizeReviewSettings } from '../../../constants/reviewSettings';
import { ReviewExportAction } from './ReviewExportAction';
import { ReviewGrid } from './ReviewGrid';

jest.mock('../../../utils/djangoContext', () => ({ DJANGO_CONTEXT: { pk: 7 } }));

const panels = {
  rhs: {
    title: 'Design review',
    notice: '** BEWARE: INTERACTIONS AND EVENT MAPS ARE EXPERIMENTAL FEATURES **',
    content: (
      <>
        <p>RHS content</p>
        <ReviewExportAction targetId={1} />
      </>
    )
  },
  lhs: { title: 'Hit review', content: <p>LHS content</p> }
};

const setup = (disabled = false, includeLhs = false, withGrid = false) => {
  const previousObserver = global.ResizeObserver;
  const observers = [];
  class TestResizeObserver {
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
  }
  const observe = jest.spyOn(TestResizeObserver.prototype, 'observe');
  const disconnect = jest.spyOn(TestResizeObserver.prototype, 'disconnect');
  global.ResizeObserver = TestResizeObserver;
  const store = legacy_createStore(
    combineReducers({
      selectionReducers,
      projectReducers: (state = { currentSnapshot: { id: null } }, action) =>
        action.type === 'TEST_SNAPSHOT_ID' ? { currentSnapshot: { id: action.id } } : state
    })
  );
  const view = render(
    <Provider store={store}>
      <ThemeProvider theme={getTheme()}>
        <ReviewWorkspace
          panels={
            withGrid
              ? {
                  rhs: {
                    title: 'Design review',
                    content: <ReviewGrid items={[{ id: '1', label: 'v1' }]} renderImage={() => <span>Molecule</span>} />
                  }
                }
              : panels
          }
        >
          <div data-testid="navigator">
            <ReviewButton side="rhs" disabled={disabled} />
          </div>
          {includeLhs && <ReviewButton side="lhs" />}
        </ReviewWorkspace>
      </ThemeProvider>
    </Provider>
  );
  const root = observe.mock.calls[0][0];
  let height = 800;
  root.getBoundingClientRect = () => ({ height, bottom: height });
  act(() => observers[0].notify());
  return {
    ...view,
    store,
    observer: observers[0],
    measureGrid: () =>
      act(() =>
        observers
          .filter(observer => observer.node?.getAttribute('aria-label') === 'Review thumbnails')
          .forEach(observer => observer.notify())
      ),
    disconnect,
    cleanup: () => {
      view.unmount();
      global.ResizeObserver = previousObserver;
      observe.mockRestore();
      disconnect.mockRestore();
    },
    setAvailableHeight: next => {
      height = next;
      act(() => observers[0].notify());
    }
  };
};

describe('review workspace', () => {
  it('fits measured controls around one row while leaving manual and snapshot heights authoritative', () => {
    expect.hasAssertions();
    let chrome = 130;
    const bounds = jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function() {
      if (this.getAttribute('aria-label') === 'Review thumbnails') {
        const panel = this.closest('section').parentElement;
        return { width: 640, height: Number.parseFloat(panel.style.height) - chrome };
      }
      return { width: 640, height: Number.parseFloat(this.style.height) || 0 };
    });
    const view = setup(false, false, true);
    const height = () => screen.getByRole('region', { name: 'Design review' }).parentElement.style.height;
    try {
      view.setAvailableHeight(1100);
      fireEvent.click(screen.getByRole('button', { name: 'Review' }));
      expect(height()).toBe('670px');
      chrome = 162;
      view.measureGrid();
      expect(height()).toBe('702px');
      expect(view.store.getState().selectionReducers.review.height).toBe(702);
      // Even a manual resize to the exact default number must stop automatic sizing.
      fireEvent.mouseDown(screen.getByRole('separator'), { button: 0 });
      fireEvent.mouseMove(window, { clientY: 420 });
      fireEvent.mouseUp(window);
      chrome = 180;
      view.measureGrid();
      expect(height()).toBe('670px');
      act(() => view.store.dispatch({ type: 'TEST_SNAPSHOT_ID', id: 5 }));
      act(() => view.store.dispatch(reloadSelectionReducer({ review: { owner: 'rhs', open: true, height: 430 } })));
      view.measureGrid();
      expect(height()).toBe('430px');
      act(() => view.store.dispatch(reloadSelectionReducer({ review: { owner: 'rhs', open: true, height: 670 } })));
      view.measureGrid();
      expect(height()).toBe('670px');
    } finally {
      view.cleanup();
      bounds.mockRestore();
    }
  });

  it('restores ownership, snapshot height and ordering without remounting the upper workspace', () => {
    expect.hasAssertions();
    const view = setup(false, true);
    try {
      const navigator = screen.getByTestId('navigator');
      act(() =>
        view.store.dispatch(
          reloadSelectionReducer({
            review: {
              owner: 'rhs',
              open: true,
              height: 430,
              orderingBySide: { rhs: { sortOption: 'COMPOUND_CODE', ascending: false } }
            }
          })
        )
      );
      expect(screen.getByRole('region', { name: 'Design review' }).parentElement.style.height).toBe('430px');
      expect(view.store.getState().selectionReducers.review.orderingBySide.rhs.ascending).toBe(false);
      fireEvent.click(screen.getByRole('button', { name: 'Export' }));
      expect(screen.getByRole('dialog', { name: 'WARNING!' })).toBeInTheDocument();
      act(() => view.store.dispatch(reloadSelectionReducer(view.store.getState().selectionReducers)));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Close review panel' }));
      expect(view.store.getState().selectionReducers.review).toMatchObject({ owner: 'rhs', open: false, height: 430 });
      act(() => view.store.dispatch(reloadSelectionReducer({ review: { owner: 'lhs', open: true, height: 400 } })));
      expect(screen.getByRole('region', { name: 'Hit review' })).toBeVisible();
      expect(screen.getByTestId('navigator')).toBe(navigator);
      act(() => view.store.dispatch(reloadSelectionReducer({})));
      expect(screen.queryByRole('region')).not.toBeInTheDocument();
      expect(view.store.getState().selectionReducers.review).toStrictEqual(normalizeReviewSettings());
      fireEvent.click(screen.getAllByRole('button', { name: 'Review', exact: true })[0]);
      expect(screen.getByRole('region', { name: 'Design review' }).parentElement.style.height).toBe('540px');
      expect(screen.getByTestId('navigator')).toBe(navigator);
    } finally {
      view.cleanup();
    }
  });

  it('retains the resized height across both closing actions and clamps temporary smaller workspaces', () => {
    expect.hasAssertions();
    const view = setup();
    try {
      const button = screen.getByRole('button', { name: 'Review' });
      const navigator = screen.getByTestId('navigator');
      const panelHeight = () => screen.getByRole('region', { name: 'Design review' }).parentElement.style.height;
      expect(button).toHaveAttribute('aria-expanded', 'false');
      fireEvent.click(button);
      expect(button).toHaveAttribute('aria-expanded', 'true');
      expect(panelHeight()).toBe('540px');
      const divider = screen.getByRole('separator');
      fireEvent.mouseDown(divider, { button: 0 });
      fireEvent.mouseMove(window, { clientY: 450 });
      fireEvent.mouseUp(window);
      expect(panelHeight()).toBe('340px');
      fireEvent.click(screen.getByRole('button', { name: 'Close review panel' }));
      expect(screen.queryByRole('region')).not.toBeInTheDocument();
      fireEvent.click(button);
      expect(panelHeight()).toBe('340px');
      // A snapshot restores its own size; later close/reopen operations keep that restored height.
      act(() => view.store.dispatch(reloadSelectionReducer({ review: { owner: 'rhs', open: true, height: 430 } })));
      expect(panelHeight()).toBe('430px');
      expect(view.store.getState().selectionReducers.review.height).toBe(430);
      fireEvent.click(button);
      expect(screen.queryByRole('region')).not.toBeInTheDocument();
      fireEvent.click(button);
      view.setAvailableHeight(400);
      expect(panelHeight()).toBe('180px');
      view.setAvailableHeight(800);
      expect(panelHeight()).toBe('430px');
      expect(screen.getByTestId('navigator')).toBe(navigator);

      fireEvent.mouseDown(screen.getByRole('separator'), { button: 0 });
      fireEvent.mouseMove(window, { clientY: -1000 });
      fireEvent.mouseUp(window);
      expect(panelHeight()).toBe('540px');
      fireEvent.mouseDown(screen.getByRole('separator'), { button: 0 });
      fireEvent.mouseMove(window, { clientY: 1000 });
      fireEvent.mouseUp(window);
      expect(panelHeight()).toBe('160px');
      view.unmount();
      expect(view.disconnect).toHaveBeenCalledTimes(1);
      act(() => view.observer.notify());
    } finally {
      view.cleanup();
    }
  });

  it('shows a disabled Review button for an empty result without enabling a panel', () => {
    expect.hasAssertions();
    const view = setup(true);
    try {
      const button = screen.getByRole('button', { name: 'Review' });
      expect(button).toBeDisabled();
      fireEvent.click(button);
      expect(screen.queryByRole('region')).not.toBeInTheDocument();
    } finally {
      view.cleanup();
    }
  });

  it('resets a fresh page to the default and restores snapshot heights when a snapshot is loaded', () => {
    expect.hasAssertions();
    const first = setup();
    try {
      first.setAvailableHeight(1100);
      fireEvent.click(screen.getByRole('button', { name: 'Review' }));
      expect(screen.getByRole('region', { name: 'Design review' }).parentElement.style.height).toBe('670px');
      fireEvent.mouseDown(screen.getByRole('separator'), { button: 0 });
      fireEvent.mouseMove(window, { clientY: 700 });
      fireEvent.mouseUp(window);
      expect(screen.getByRole('region', { name: 'Design review' }).parentElement.style.height).toBe('390px');
      expect(first.store.getState().selectionReducers.review.height).toBe(390);
    } finally {
      first.cleanup();
    }
    const reloaded = setup();
    try {
      reloaded.setAvailableHeight(1100);
      fireEvent.click(screen.getByRole('button', { name: 'Review' }));
      expect(screen.getByRole('region', { name: 'Design review' }).parentElement.style.height).toBe('670px');
      act(() => reloaded.store.dispatch(reloadSelectionReducer({ review: { owner: 'rhs', open: true, height: 390 } })));
      expect(screen.getByRole('region', { name: 'Design review' }).parentElement.style.height).toBe('390px');
      expect(reloaded.store.getState().selectionReducers.review.height).toBe(390);
    } finally {
      reloaded.cleanup();
    }
  });

  it('replaces the active side through injected controls without enabling production LHS UI', () => {
    expect.hasAssertions();
    const view = setup(false, true);
    try {
      const buttons = screen.getAllByRole('button', { name: 'Review' });
      fireEvent.click(buttons[0]);
      expect(screen.getByRole('region', { name: 'Design review' })).toHaveTextContent('RHS content');
      expect(screen.getByRole('strong')).toHaveTextContent(panels.rhs.notice);
      fireEvent.click(buttons[1]);
      expect(screen.queryByRole('region', { name: 'Design review' })).not.toBeInTheDocument();
      expect(screen.queryByText(panels.rhs.notice)).not.toBeInTheDocument();
      expect(within(screen.getByRole('region', { name: 'Hit review' })).getByText('LHS content')).toBeInTheDocument();
      expect(buttons[0]).toHaveAttribute('aria-expanded', 'false');
      expect(buttons[1]).toHaveAttribute('aria-expanded', 'true');
    } finally {
      view.cleanup();
    }
  });
});
