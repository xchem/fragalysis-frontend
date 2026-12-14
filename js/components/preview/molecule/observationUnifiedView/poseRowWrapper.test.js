import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { Provider, useSelector } from 'react-redux';
import { combineReducers, legacy_createStore } from 'redux';
import { ThemeProvider } from '../../../../ui/styles';
import { getTheme } from '../../../../theme';
import { selectionReducers } from '../../../../reducers/selection/selectionReducers';
import apiReducers from '../../../../reducers/api/apiReducers';
import { appendFragmentDisplayList } from '../../../../reducers/selection/actions';
import ObservationUnifiedViewWrapper from './observationUnifiedViewWrapper';
import { COLUMN_TYPES } from './table';
import { LHS_OBSERVATION_VIEW_CONFIG, RHS_OBSERVATION_VIEW_CONFIG } from './viewConfigs';

const mockRowRender = jest.fn();
jest.mock('@loschmidt/jsme-react', () => ({ jsmeSetup: () => {} }));
jest.mock('../../../tooltip/RichTooltip', () => ({ children }) => children);
jest.mock('./hooks', () => ({
  useFilters: items => ({ filteredItems: items, getColumnFilter: () => null, applyFiltersAndSort: values => values })
}));
jest.mock('./observationUnifiedView', () => {
  const React = require('react');
  return React.memo(props => {
    mockRowRender(props.data.id);
    return (
      <tr>
        <td data-testid={`row-${props.data.id}`} data-image-height={props.displayImageHeight}>
          {String(props.L)}
          <button onClick={() => props.onDetailHeightChange(props.data.id, 80.5)}>Wrap {props.data.id}</button>
          <button onClick={() => props.onDetailHeightChange(props.data.id, 54)}>Fit {props.data.id}</button>
          <button onClick={() => props.onPoseTransfer?.(props.data)}>Transfer {props.data.id}</button>
        </td>
      </tr>
    );
  });
});

const columns = [
  {
    name: 'detail',
    displayName: 'Observation',
    type: COLUMN_TYPES.OBSERVATION,
    visible: true,
    width: 230,
    minWidth: 60
  }
];
const detailColumns = { getBaseColumns: () => columns, getColumnsWithoutExtras: () => columns };
const viewConfig = { ...LHS_OBSERVATION_VIEW_CONFIG, ...detailColumns };
const items = [
  { id: 100, associatedObs: [{ id: 1 }] },
  { id: 200, associatedObs: [{ id: 2 }] }
];
const empty = [];
const ConnectedTable = () => {
  const selection = useSelector(state => state.selectionReducers);
  return (
    <ObservationUnifiedViewWrapper
      viewConfig={viewConfig}
      items={items}
      navigationItems={[...items]}
      onPoseTransfer={() => {}}
      allSelectedMolecules={empty}
      fragmentDisplayList={selection.fragmentDisplayList}
      proteinList={selection.proteinList}
      complexList={selection.complexList}
      surfaceList={selection.surfaceList}
      densityList={selection.densityList}
      qualityList={selection.qualityList}
      vectorOnList={selection.vectorOnList}
      informationList={selection.informationList}
    />
  );
};

describe('pose table row props', () => {
  it('sizes each molecule to its own observation when a long name wraps and shrinks again', () => {
    expect.hasAssertions();
    const store = legacy_createStore(combineReducers({ selectionReducers, apiReducers }));
    render(
      <Provider store={store}>
        <ThemeProvider theme={getTheme()}>
          <ConnectedTable />
        </ThemeProvider>
      </Provider>
    );
    fireEvent.click(screen.getByText('Fit 100'));
    fireEvent.click(screen.getByText('Fit 200'));
    mockRowRender.mockClear();
    fireEvent.click(screen.getByText('Wrap 200'));
    expect(screen.getByTestId('row-100')).toHaveAttribute('data-image-height', '54');
    expect(screen.getByTestId('row-200')).toHaveAttribute('data-image-height', '81');
    expect(mockRowRender).not.toHaveBeenCalledWith(100);
    mockRowRender.mockClear();
    fireEvent.click(screen.getByText('Wrap 200'));
    expect(mockRowRender).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Fit 200'));
    expect(screen.getByTestId('row-200')).toHaveAttribute('data-image-height', '54');
  });

  it.each([
    ['hit', viewConfig, undefined, 150],
    ['design', { ...RHS_OBSERVATION_VIEW_CONFIG, ...detailColumns }, { controlsWidth: 38 }, 172]
  ])('uses the %s control width when fitting the detail column', (_, config, transfer, width) => {
    expect.hasAssertions();
    const store = legacy_createStore(combineReducers({ selectionReducers, apiReducers }));
    const table = availableWidth => (
      <Provider store={store}>
        <ThemeProvider theme={getTheme()}>
          <ObservationUnifiedViewWrapper
            viewConfig={config}
            poseTransferConfig={transfer}
            items={items}
            allSelectedMolecules={empty}
            availableWidth={availableWidth}
          />
        </ThemeProvider>
      </Provider>
    );
    const { rerender } = render(table(400));
    expect(screen.getByRole('columnheader').style.width).toBe(`${width}px`);
    rerender(table(100));
    expect(screen.getByRole('columnheader').style.width).toBe('90px');
  });

  it('keeps unchanged row props stable while the parent receives updated global selection lists', () => {
    expect.hasAssertions();
    const store = legacy_createStore(combineReducers({ selectionReducers, apiReducers }));
    render(
      <Provider store={store}>
        <ThemeProvider theme={getTheme()}>
          <ConnectedTable />
        </ThemeProvider>
      </Provider>
    );
    mockRowRender.mockClear();
    act(() => {
      store.dispatch(appendFragmentDisplayList({ id: 900 }));
    });
    expect(mockRowRender).not.toHaveBeenCalled();
    act(() => {
      store.dispatch(appendFragmentDisplayList({ id: 1 }));
    });
    expect(mockRowRender).toHaveBeenCalledTimes(1);
    expect(mockRowRender).toHaveBeenCalledWith(100);
    expect(screen.getByTestId('row-100')).toHaveTextContent('true');
    expect(screen.getByTestId('row-200')).toHaveTextContent('false');
  });

  it('forwards transfers when navigation controls are configured', () => {
    expect.hasAssertions();
    const store = legacy_createStore(combineReducers({ selectionReducers, apiReducers }));
    const onTransfer = jest.fn();
    render(
      <Provider store={store}>
        <ThemeProvider theme={getTheme()}>
          <ObservationUnifiedViewWrapper
            viewConfig={viewConfig}
            items={items}
            allSelectedMolecules={empty}
            poseTransferConfig={{ controlsWidth: 0 }}
            onPoseTransfer={onTransfer}
          />
        </ThemeProvider>
      </Provider>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Transfer 100' }));
    expect(onTransfer).toHaveBeenCalledWith(items[0]);
  });
});
