import React from 'react';
import { render, waitFor } from '@testing-library/react';

jest.mock('../nglView/nglView', () => ({
  __esModule: true,
  default: props => <div data-testid="ngl-view" id={props.div_id} />
}));
jest.mock('./MoorhenView', () => ({ __esModule: true, default: () => <div data-testid="moorhen-view" /> }));

describe('application viewer selection', () => {
  it('sends a failed Moorhen chunk load to the Preview error dialog', async () => {
    expect.hasAssertions();
    const failure = new Error('Unable to load the Moorhen viewer chunk');
    let ViewerView;
    jest.isolateModules(() => {
      jest.doMock('../../config/viewer', () => ({ VIEWER_ENGINE: 'moorhen' }));
      jest.doMock('./MoorhenView', () => { throw failure; });
      ViewerView = require('./ViewerView').default;
    });
    const onFailure = jest.fn();
    const logError = jest.spyOn(console, 'error').mockImplementation(() => {});
    try {
      render(<ViewerView div_id="major_view" onInitializationFailure={onFailure} />);
      await waitFor(() => expect(onFailure).toHaveBeenCalledWith(failure, 'viewer-render'));
    } finally {
      logError.mockRestore();
      jest.doMock('./MoorhenView', () => ({ __esModule: true, default: () => <div data-testid="moorhen-view" /> }));
    }
  });

  it.each(['ngl', 'moorhen'])('mounts the configured %s host without mounting the other engine', async engine => {
    expect.hasAssertions();
    let ViewerView;
    jest.isolateModules(() => {
      jest.doMock('../../config/viewer', () => ({ VIEWER_ENGINE: engine }));
      ViewerView = require('./ViewerView').default;
    });
    const view = render(<ViewerView div_id="major_view" />);
    expect(await view.findByTestId(`${engine}-view`)).toBeInTheDocument();
    expect(view.queryByTestId(`${engine === 'ngl' ? 'moorhen' : 'ngl'}-view`)).not.toBeInTheDocument();
  });
});
