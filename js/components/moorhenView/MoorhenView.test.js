import React from 'react';
import { act, fireEvent, render } from '@testing-library/react';
import { Provider } from 'react-redux';
import { legacy_createStore } from 'redux';
import { createHtmlPortalNode, InPortal, OutPortal } from 'react-reverse-portal';
import { NglContext } from '../nglView/nglProvider';
import MoorhenViewerAdapter from '../../viewer/MoorhenViewerAdapter';
import { initializeMoorhenCcp4Module } from '../moorhenProof/moorhenCcp4';
import MoorhenView from './MoorhenView';
import nglReducers from '../../reducers/ngl/nglReducers';
import { setNglViewParams } from '../../reducers/ngl/actions';
import { ReviewWorkspace } from '../preview/review/ReviewWorkspace';
import { ReviewButton } from '../preview/review/ReviewButton';
import { selectionReducers } from '../../reducers/selection/selectionReducers';

jest.mock('../nglView/nglProvider', () => ({ NglContext: require('react').createContext() }));
jest.mock('../nglView/redux/dispatchActions', () => ({ handleNglViewPick: jest.fn() }));
jest.mock('../../reducers/ngl/dispatchActions', () => ({ setOrientationByInteraction: jest.fn() }));
jest.mock('../moorhenProof/moorhenCcp4', () => ({ initializeMoorhenCcp4Module: jest.fn() }));
jest.mock('./moorhenWorkerBridge', () => ({ installMoorhenWorkerBridge: async () => () => {} }));
jest.mock('../../viewer/viewerTelemetry', () => ({
  createViewerInitializationTelemetry: () => ({ started: () => {}, ready: () => {}, failed: () => {} })
}));
jest.mock('../../viewer/MoorhenViewerAdapter', () => ({
  __esModule: true,
  default: jest.fn(() => ({
    addPickHandler: jest.fn(),
    addOrientationChangeHandler: jest.fn(),
    removePickHandler: jest.fn(),
    removeOrientationChangeHandler: jest.fn(),
    prepareInitialView: jest.fn(() => true),
    resize: jest.fn(),
    setParameters: jest.fn(),
    setNglStyleInteractions: jest.fn(async () => {}),
    destroy: jest.fn(async () => {})
  }))
}));
const mockNativeInstance = { startInstance: jest.fn(() => Promise.resolve()) };
const mockCootCommand = jest.fn();
let mockCootInitialized = true;
jest.mock('moorhen/react-lib', () => {
  const { legacy_createStore } = require('redux');
  return {
    useMoorhenInstance: () => mockNativeInstance,
    createMoorhenStore: () => {
      const state = { generalStates: { cootInitialized: mockCootInitialized, userPreferencesMounted: true } };
      return legacy_createStore(() => state);
    },
    MoorhenMenuSystem: class {
      subscribe = callback => { this.changed = callback; return () => { this.changed = null; }; };
      snapshot = () => this.items;
      addToExistingSubmenu(items) { this.items = items; this.changed?.(); }
      deleteItemById() { this.items = undefined; this.changed?.(); }
    },
    MoorhenInstanceProvider: ({ menuSystem, children }) => {
      const items = require('react').useSyncExternalStore(menuSystem.subscribe, menuSystem.snapshot);
      return <>{children}{items?.[0]?.jsx()}</>;
    },
    // The beta positions the WebGL figure and overlay canvases inside the host.
    MoorhenContainer: ({ commandCentre }) => {
      require('react').useEffect(() => {
        commandCentre.current = { cootCommand: mockCootCommand };
        mockNativeInstance.startInstance();
      }, [commandCentre]);
      return (
        <figure style={{ margin: '0px', position: 'absolute' }}>
          <canvas data-testid="webgl-canvas" />
          <canvas style={{ position: 'absolute' }} data-testid="overlay-canvas" />
        </figure>
      );
    }
  };
});

describe('embedded Moorhen viewport', () => {
  it.each([true, false])('delivers the native startup rejection only while mounted (%s)', async mounted => {
    expect.hasAssertions();
    const previousIsolation = Object.getOwnPropertyDescriptor(window, 'crossOriginIsolated');
    Object.defineProperty(window, 'crossOriginIsolated', { configurable: true, value: true });
    const startup = Promise.withResolvers();
    mockCootInitialized = false;
    const original = mockNativeInstance.startInstance.mockClear().mockReturnValueOnce(startup.promise);
    const onFailure = jest.fn();
    initializeMoorhenCcp4Module.mockResolvedValue({});
    const appStore = legacy_createStore(() => ({ nglReducers: { viewParams: {} } }));
    let view;
    try {
      view = render(
        <Provider store={appStore}>
          <NglContext.Provider value={{ getViewerAdapter: () => undefined }}>
            <MoorhenView div_id="major_view" onInitializationFailure={onFailure} />
          </NglContext.Provider>
        </Provider>
      );
      await act(async () => {});
      expect(original).toHaveBeenCalledWith();
      if (!mounted) view.unmount();
      const failure = new Error('CootInitialize failed');
      await act(async () => startup.reject(failure));
      if (mounted) {
        expect(onFailure).toHaveBeenCalledWith(failure, 'native-startup');
        expect(view.getByRole('status')).toHaveTextContent(failure.message);
      } else {
        expect(onFailure).not.toHaveBeenCalled();
      }
    } finally {
      view?.unmount();
      expect(mockNativeInstance.startInstance).toBe(original);
      mockCootInitialized = true;
      if (previousIsolation) Object.defineProperty(window, 'crossOriginIsolated', previousIsolation);
      else delete window.crossOriginIsolated;
    }
  });

  it('observes the mounted panel across Designs toggles and portal moves, then cancels pending resize work on teardown', async () => {
    expect.hasAssertions();
    const architecture = Promise.withResolvers();
    mockCootCommand.mockClear().mockReturnValueOnce(architecture.promise);
    const previousObserver = global.ResizeObserver;
    const previousIsolation = Object.getOwnPropertyDescriptor(window, 'crossOriginIsolated');
    Object.defineProperty(window, 'crossOriginIsolated', { configurable: true, value: true });
    const observers = [];
    global.ResizeObserver = class {
      constructor(callback) {
        this.notify = callback;
        Object.assign(this, { observe: jest.fn(), disconnect: jest.fn() });
        observers.push(this);
      }
    };
    const frames = new Map();
    let nextFrame = 1;
    const requestFrame = jest.spyOn(window, 'requestAnimationFrame').mockImplementation(callback => {
      const id = nextFrame++;
      frames.set(id, callback);
      return id;
    });
    const cancelFrame = jest.spyOn(window, 'cancelAnimationFrame').mockImplementation(id => frames.delete(id));
    const flushFrames = () => {
      const pending = [...frames.values()];
      frames.clear();
      pending.forEach(callback => callback());
    };
    let finishInitialization;
    initializeMoorhenCcp4Module.mockReturnValue(
      new Promise(resolve => {
        finishInitialization = resolve;
      })
    );
    const portal = createHtmlPortalNode();
    let registeredAdapter;
    const context = {
      registerNglView: jest.fn((id, adapter) => {
        registeredAdapter = adapter;
      }),
      unregisterNglView: jest.fn(),
      getViewerAdapter: () => registeredAdapter
    };
    const initialState = {
      apiReducers: { lhsDataIsLoaded: false, all_mol_lists: [] },
      selectionReducers: { toBeDisplayedList: [] },
      datasetsReducers: { toBeDisplayedList: {} },
      nglReducers: {
        viewParams: { backgroundColor: 'white', clipNear: 30, clipFar: 80, clipDist: '5', fogNear: 40, fogFar: 85 }
      }
    };
    const appStore = legacy_createStore((state = initialState, action) => {
      const next = action.state || state;
      const selection = selectionReducers(next.selectionReducers, action);
      const ngl = nglReducers(next.nglReducers, action);
      if (selection === next.selectionReducers && ngl === next.nglReducers) return next;
      return { ...next, selectionReducers: selection, nglReducers: ngl };
    });
    const ui = designsOpen => (
      <Provider store={appStore}>
        <NglContext.Provider value={context}>
          <ReviewWorkspace panels={{ rhs: { title: 'Design review', content: null } }}>
            <div data-testid="wide-layout">{!designsOpen && <OutPortal node={portal} />}</div>
            <div data-testid="designs-layout">{designsOpen && <OutPortal node={portal} />}</div>
            <ReviewButton side="rhs" />
          </ReviewWorkspace>
          <InPortal node={portal}>
            <MoorhenView div_id="major_view" deferInitialPresentation />
          </InPortal>
        </NglContext.Provider>
      </Provider>
    );
    let view;
    try {
      view = render(ui(false));
      await act(async () => {});
      expect(view.getByRole('status')).toHaveTextContent('Starting Moorhen runtimes...');
      // ReviewWorkspace observes its dock before Moorhen finishes initializing.
      expect(observers).toHaveLength(1);
      expect(getComputedStyle(document.getElementById('major_view')).backgroundColor).toBe('rgb(255, 255, 255)');
      await act(async () => finishInitialization());
      expect(observers).toHaveLength(2);
      const observer = observers[1];
      const panel = document.getElementById('major_view');
      expect(mockCootCommand).toHaveBeenCalledWith(
        { command: 'is64bit', commandArgs: [], returnType: 'boolean' },
        false
      );
      expect(panel).not.toHaveAttribute('data-coot-runtime-bits');
      expect(view.queryByText(/32-bit Moorhen/)).toBeNull();
      await act(async () => architecture.resolve({ data: { result: { status: 'Completed', result: false } } }));
      expect(panel).toHaveAttribute('data-coot-runtime-bits', '32');
      expect(view.getByText(/32-bit Moorhen/)).toHaveTextContent('2 GiB');
      expect(getComputedStyle(panel).isolation).toBe('isolate');
      const canvas = view.getByTestId('webgl-canvas');
      const adapter = MoorhenViewerAdapter.mock.results[0].value;
      expect(adapter.setParameters).toHaveBeenCalledWith(expect.objectContaining(initialState.nglReducers.viewParams));
      const interactionsSwitch = view.getByRole('switch', { name: 'NGL style interactions' });
      expect(interactionsSwitch).not.toBeChecked();
      await act(async () => fireEvent.click(interactionsSwitch));
      expect(adapter.setNglStyleInteractions).toHaveBeenCalledWith(true);
      expect(getComputedStyle(canvas.closest('.fragalysis-moorhen-host')).opacity).toBe('0');
      expect(view.getByText('Preparing view...')).toBeInTheDocument();
      expect(observer.observe).toHaveBeenCalledWith(panel);
      expect(adapter.resize).not.toHaveBeenCalled();
      await act(async () => flushFrames());
      expect(adapter.resize).toHaveBeenCalledTimes(1);

      await act(async () =>
        appStore.dispatch({
          type: 'INITIAL_LOAD_FINISHED',
          state: { ...initialState, apiReducers: { lhsDataIsLoaded: true, all_mol_lists: [] } }
        })
      );
      await act(async () => flushFrames());
      expect(getComputedStyle(canvas.closest('.fragalysis-moorhen-host')).opacity).toBe('0');
      await act(async () => flushFrames());
      expect(getComputedStyle(canvas.closest('.fragalysis-moorhen-host')).opacity).toBe('1');
      expect(view.getByRole('status')).toHaveTextContent('32-bit Moorhen');
      await act(async () => appStore.dispatch({ type: 'SNAPSHOT_LOAD_STARTED', state: initialState }));

      fireEvent.click(view.getByRole('button', { name: 'Review' }));
      expect(view.getByRole('region', { name: 'Design review' })).toBeInTheDocument();
      observer.notify();
      await act(async () => flushFrames());
      fireEvent.mouseDown(view.getByRole('separator'), { button: 0 });
      fireEvent.mouseMove(canvas, { clientY: -400 });
      fireEvent.mouseUp(canvas);
      observer.notify();
      await act(async () => flushFrames());
      fireEvent.click(view.getByRole('button', { name: 'Close review panel' }));
      observer.notify();
      await act(async () => flushFrames());
      expect(view.queryByRole('region', { name: 'Design review' })).not.toBeInTheDocument();
      expect(view.getByTestId('webgl-canvas')).toBe(canvas);
      expect(adapter.destroy).not.toHaveBeenCalled();

      for (const designsOpen of [true, false, true]) {
        view.rerender(ui(designsOpen));
        observer.notify();
        observer.notify();
        expect(frames.size).toBe(1);
        await act(async () => flushFrames());
        const parent = view.getByTestId(designsOpen ? 'designs-layout' : 'wide-layout');
        expect(parent).toContainElement(canvas);
        expect(document.getElementById('major_view')).toBe(panel);
        expect(getComputedStyle(canvas.closest('.fragalysis-moorhen-host')).opacity).toBe('1');
      }
      expect(adapter.resize).toHaveBeenCalledTimes(7);
      expect(mockCootCommand).toHaveBeenCalledTimes(1);
      expect(view.getByText(/32-bit Moorhen/)).toBeVisible();
      expect(MoorhenViewerAdapter).toHaveBeenCalledTimes(1);
      expect(adapter.destroy).not.toHaveBeenCalled();
      expect(interactionsSwitch).toBeChecked();

      for (const color of ['black', '#ededed']) {
        await act(async () => appStore.dispatch(setNglViewParams('backgroundColor', color)));
        expect(adapter.setParameters).toHaveBeenLastCalledWith({ backgroundColor: color });
      }
      const savedParameters = {
        backgroundColor: 'black',
        clipNear: 45,
        clipFar: 95,
        clipDist: 10,
        fogNear: 47,
        fogFar: 55
      };
      await act(async () =>
        appStore.dispatch({
          type: 'SNAPSHOT_RESTORED',
          state: { ...initialState, nglReducers: { viewParams: savedParameters } }
        })
      );
      expect(adapter.setParameters).toHaveBeenLastCalledWith(expect.objectContaining(savedParameters));
      expect(getComputedStyle(panel).backgroundColor).toBe('rgb(0, 0, 0)');
      expect(MoorhenViewerAdapter).toHaveBeenCalledTimes(1);
      expect(document.getElementById('major_view')).toBe(panel);

      const figure = canvas.parentElement;
      expect(getComputedStyle(figure).margin).toBe('0px');
      expect(getComputedStyle(figure).position).toBe('absolute');
      expect(getComputedStyle(canvas).display).toBe('block');
      expect(getComputedStyle(view.getByTestId('overlay-canvas')).position).toBe('absolute');

      observer.notify();
      expect(frames.size).toBe(1);
      view.unmount();
      expect(observer.disconnect).toHaveBeenCalledTimes(1);
      expect(frames.size).toBe(0);
      observer.notify();
      expect(frames.size).toBe(0);
      expect(adapter.destroy).toHaveBeenCalledTimes(1);
      expect(context.unregisterNglView).toHaveBeenCalledWith('major_view');
    } finally {
      view?.unmount();
      requestFrame.mockRestore();
      cancelFrame.mockRestore();
      global.ResizeObserver = previousObserver;
      if (previousIsolation) Object.defineProperty(window, 'crossOriginIsolated', previousIsolation);
      else delete window.crossOriginIsolated;
    }
  });

  it.each([
    ['64-bit', 'Completed', true, '64'],
    ['unsuccessful', 'Exception', false, null],
    ['missing', 'Completed', undefined, null]
  ])('keeps the viewer ready without a 32-bit warning for a %s reply', async (_, status, result, expectedBits) => {
    const previousIsolation = Object.getOwnPropertyDescriptor(window, 'crossOriginIsolated');
    const previousObserver = global.ResizeObserver;
    Object.defineProperty(window, 'crossOriginIsolated', { configurable: true, value: true });
    global.ResizeObserver = class {
      observe() {}
      disconnect() {}
    };
    initializeMoorhenCcp4Module.mockResolvedValue({});
    mockCootCommand.mockResolvedValueOnce({ data: { result: { status, result } } });
    const appStore = legacy_createStore(() => ({ nglReducers: { viewParams: {} } }));
    const context = { getViewerAdapter: jest.fn(), registerNglView: jest.fn(), unregisterNglView: jest.fn() };
    let view;
    try {
      view = render(
        <Provider store={appStore}>
          <NglContext.Provider value={context}>
            <MoorhenView div_id="major_view" />
          </NglContext.Provider>
        </Provider>
      );
      await act(async () => {});
      expect(document.getElementById('major_view')).toHaveAttribute('data-moorhen-adapter-status', 'ready');
      expect(view.queryByRole('status')).not.toBeInTheDocument();
      expect(document.getElementById('major_view').getAttribute('data-coot-runtime-bits')).toBe(expectedBits);
      expect(view.queryByText(/32-bit Moorhen/)).toBeNull();
    } finally {
      view?.unmount();
      global.ResizeObserver = previousObserver;
      if (previousIsolation) Object.defineProperty(window, 'crossOriginIsolated', previousIsolation);
      else delete window.crossOriginIsolated;
    }
  });
});
