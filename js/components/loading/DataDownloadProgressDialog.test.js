import React from 'react';
import { act, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { legacy_createStore } from 'redux';
import { NglContext } from '../nglView/nglProvider';
import { DataDownloadProgressDialog } from './DataDownloadProgressDialog';

jest.mock('../nglView/nglProvider', () => ({ NglContext: require('react').createContext() }));
jest.mock('../../config/viewer', () => ({ VIEWER_ENGINE: 'moorhen' }));

const initial = {
  apiReducers: {},
  datasetsReducers: {},
  selectionReducers: { lhsIsFullyRendered: false },
  nglReducers: { isNGLQueueEmpty: true },
  snapshotReducers: {}
};

function setup(state = initial) {
  const store = legacy_createStore((current = state, action) => action.state || current);
  const ui = (adapter, error) => (
    <Provider store={store}>
      <NglContext.Provider value={{ getViewerAdapter: () => adapter }}>
        <DataDownloadProgressDialog moorhenError={error} />
      </NglContext.Provider>
    </Provider>
  );
  const view = render(ui());
  return {
    update: next => act(() => store.dispatch({ type: 'update', state: next })),
    viewer: (adapter, error) => view.rerender(ui(adapter, error))
  };
}

describe('preview startup dialog', () => {
  it('distinguishes overlapping downloads and viewer startup from UI rendering', () => {
    expect.hasAssertions();
    const view = setup({ ...initial, apiReducers: { dataAreDownloading: true } });
    expect(screen.getByRole('dialog', { name: 'Downloading data' })).toHaveTextContent('starting Moorhen');
    view.update(initial);
    expect(screen.getByRole('dialog', { name: 'Starting Moorhen' })).toBeVisible();
    view.viewer({});
    expect(screen.getByRole('dialog', { name: 'Rendering UI' })).toBeVisible();
  });

  it('puts a native failure ahead of pending downloads and removes the progress bar', () => {
    expect.hasAssertions();
    const view = setup({ ...initial, apiReducers: { dataAreDownloading: true } });
    view.viewer(null, new Error('Could not initialize Coot'));
    expect(screen.getByRole('alert')).toHaveTextContent('Could not initialize Coot');
    expect(screen.getByRole('dialog', { name: 'Moorhen viewer failed' })).toContainElement(
      screen.getByRole('button', { name: 'Reload Preview' })
    );
    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  it('preserves suppression during an in-place snapshot switch', () => {
    expect.hasAssertions();
    setup({ ...initial, snapshotReducers: { switchingSnapshotWithinProject: true } });
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
