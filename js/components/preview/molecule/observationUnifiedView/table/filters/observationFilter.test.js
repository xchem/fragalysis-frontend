import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { applyMiddleware, combineReducers, legacy_createStore } from 'redux';
import { thunk } from 'redux-thunk';
import { selectionReducers } from '../../../../../../reducers/selection/selectionReducers';
import {
  setActiveCoordinateFilterSide,
  setCoordinateFilterResults,
  setCoordinateRadius,
  setIsCoordinateFilterApplied,
  setShowDisplayedMolecules,
  setSphereCoordinate,
  setUnifiedFilterItem
} from '../../../../../../reducers/selection/actions';
import {
  buildObservationViewConfig,
  LHS_OBSERVATION_VIEW_CONFIG,
  RHS_OBSERVATION_VIEW_CONFIG
} from '../../viewConfigs';
import { ObservationFilter } from './observationFilter';

jest.mock('../../../../../../utils/djangoContext', () => ({ DJANGO_CONTEXT: {} }));

const hit = buildObservationViewConfig(LHS_OBSERVATION_VIEW_CONFIG);
const design = buildObservationViewConfig(RHS_OBSERVATION_VIEW_CONFIG);
const clickIcon = name => fireEvent.click(screen.getByTestId(name).closest('button'));
const displayed = (items = 'hits') => screen.getByRole('checkbox', { name: 'Always show displayed ' + items });
const coordinates = () => screen.getByRole('checkbox', { name: /Coordinate search/ });

const setup = (viewConfig, selection, props = {}) => {
  const actions = [];
  const record = () => next => action => {
    actions.push(action);
    return next(action);
  };
  const store = legacy_createStore(
    combineReducers({ selectionReducers }),
    { selectionReducers: { ...selectionReducers(undefined, {}), ...selection } },
    applyMiddleware(thunk, record)
  );
  const onFilterChange = jest.fn();
  const onSortingChange = jest.fn();
  render(
    <Provider store={store}>
      <ObservationFilter
        {...props}
        viewConfig={viewConfig}
        onFilterChange={onFilterChange}
        onSortingChange={onSortingChange}
      />
    </Provider>
  );
  return { store, actions, onFilterChange, onSortingChange };
};

describe('observation filter', () => {
  it.each([
    ['hit navigator', hit, 'lhs', 'detail', false],
    ['design navigator', design, 'rhs', 'detailRHS', false],
    ['raw hit table', LHS_OBSERVATION_VIEW_CONFIG, 'lhs', 'detail', true],
    ['raw design table', RHS_OBSERVATION_VIEW_CONFIG, 'rhs', 'detail', true],
    ['default table', undefined, 'lhs', 'detail', true]
  ])('preserves selection and action order for the %s', (_, viewConfig, side, key, usesSharedReads) => {
    expect.hasAssertions();
    const otherSide = side === 'rhs' ? 'LHS' : 'RHS';
    const siblingSettings = { value: 'keep me' };
    const siblingKey = key === 'detail' ? 'detailRHS' : 'detail';
    const { actions, store, onFilterChange, onSortingChange } = setup(viewConfig, {
      unifiedFilter: { [siblingKey]: siblingSettings },
      showDisplayedMolecules: true,
      showDisplayedMoleculesLHS: false,
      showDisplayedMoleculesRHS: false,
      isCoordinateFilterApplied: true,
      isCoordinateFilterAppliedLHS: false,
      isCoordinateFilterAppliedRHS: false,
      [`coordinateFilterResults${otherSide}`]: [91],
      [`sphereCoordinates${otherSide}`]: [1, 2, 3],
      [`coordinateRadius${otherSide}`]: '8'
    });
    const initial = store.getState().selectionReducers.unifiedFilter[key];
    expect(initial.alwaysShowDisplayedHits).toBe(usesSharedReads);
    expect(actions.splice(0)).toStrictEqual([setUnifiedFilterItem(key, initial)]);
    expect(!!screen.queryByTestId('CircleIcon')).toBe(usesSharedReads);
    clickIcon('FilterAltIcon');
    expect(actions.splice(0)).toStrictEqual([setActiveCoordinateFilterSide(side)]);

    fireEvent.click(displayed(side === 'rhs' ? 'designs' : 'hits'));
    const toggled = { ...initial, alwaysShowDisplayedHits: !usesSharedReads };
    expect(actions.splice(0)).toStrictEqual([
      setShowDisplayedMolecules(!usesSharedReads, side),
      setUnifiedFilterItem(key, toggled)
    ]);
    expect(onFilterChange).toHaveBeenLastCalledWith(toggled);
    expect(store.getState().selectionReducers.showDisplayedMolecules).toBe(side === 'rhs' || !usesSharedReads);
    const clearCoordinates = [
      setCoordinateFilterResults([], side),
      setIsCoordinateFilterApplied(false, side),
      setSphereCoordinate(null, side),
      setCoordinateRadius('', side)
    ];
    fireEvent.click(coordinates());
    expect(actions.splice(0)).toStrictEqual([
      setActiveCoordinateFilterSide(side),
      ...clearCoordinates,
      setUnifiedFilterItem(key, { ...toggled, coordinateSearch: true })
    ]);
    expect(coordinates()).toBeChecked();
    clickIcon('RestartAltIcon');
    // Reset snapshots the current displayed preference before the reducer sets it to true.
    const reset = { ...initial, alwaysShowDisplayedHits: side === 'rhs' && usesSharedReads ? true : !usesSharedReads };
    expect(actions).toStrictEqual([
      setUnifiedFilterItem(key, reset),
      setShowDisplayedMolecules(true, side),
      ...clearCoordinates
    ]);
    expect(onFilterChange).toHaveBeenLastCalledWith(reset);
    expect(onSortingChange).toHaveBeenCalledWith(expect.objectContaining({ enabled: 0 }));
    expect(coordinates()).not.toBeChecked();
    expect(store.getState().selectionReducers).toMatchObject({
      activeCoordinateFilterSide: side,
      coordinateFilterResults: [],
      isCoordinateFilterApplied: false,
      sphereCoordinates: null,
      coordinateRadius: '',
      [`coordinateFilterResults${otherSide}`]: [91],
      [`sphereCoordinates${otherSide}`]: [1, 2, 3],
      [`coordinateRadius${otherSide}`]: '8',
      [`showDisplayedMolecules${otherSide}`]: false,
      unifiedFilter: { [siblingKey]: siblingSettings }
    });
  });

  it.each([
    ['hit', hit, false],
    ['design', design, true]
  ])('reads legacy snapshot fields when the %s fields are absent', (_, config, expectedDisplayed) => {
    expect.hasAssertions();
    const state = { selectionReducers: { showDisplayedMolecules: false, isCoordinateFilterApplied: true } };
    expect(config.getShowDisplayedMolecules(state)).toBe(expectedDisplayed);
    expect(config.getIsCoordinateFilterApplied(state)).toBe(true);
  });

  it('uses controlled values and callbacks without initializing or writing over a restored detail entry', () => {
    expect.hasAssertions();
    const restored = { value: 'saved' };
    const value = { value: 'controlled', alwaysShowDisplayedHits: true, coordinateSearch: false };
    const { store, actions, onFilterChange } = setup(
      design,
      { unifiedFilter: { detailRHS: restored } },
      { controlled: true, value }
    );
    expect(actions).toHaveLength(0);
    clickIcon('FilterAltIcon');
    expect(screen.getByRole('textbox')).toHaveValue('controlled');
    fireEvent.click(coordinates());
    expect(onFilterChange).toHaveBeenCalledWith({ ...value, coordinateSearch: true });
    expect(store.getState().selectionReducers.unifiedFilter.detailRHS).toStrictEqual(restored);
    expect(coordinates()).not.toBeChecked();
  });

  it('uses the supplied selectors and actions with a custom filter key', () => {
    expect.hasAssertions();
    const bindings = {
      activate: () => ({ type: 'custom/activate' }),
      setShowDisplayed: checked => ({ type: 'custom/displayed', checked }),
      clearCoordinates: () => ({ type: 'custom/clear' })
    };
    const config = buildObservationViewConfig(
      { getObservationFilterKey: () => 'base', getIsCoordinateFilterApplied: () => true },
      {
        getObservationFilterKey: () => 'custom',
        getShowDisplayedMolecules: () => false,
        observationFilterActions: bindings
      }
    );
    const { store, actions } = setup(config, {});
    const initial = store.getState().selectionReducers.unifiedFilter.custom;
    expect(initial.alwaysShowDisplayedHits).toBe(false);
    expect(screen.getByTestId('CircleIcon')).toBeInTheDocument();
    expect(actions.splice(0)).toStrictEqual([setUnifiedFilterItem('custom', initial)]);
    clickIcon('FilterAltIcon');
    fireEvent.click(displayed());
    const toggled = { ...initial, alwaysShowDisplayedHits: true };
    expect(actions.splice(0)).toStrictEqual([
      bindings.activate(),
      bindings.setShowDisplayed(true),
      setUnifiedFilterItem('custom', toggled)
    ]);
    fireEvent.click(coordinates());
    expect(actions.splice(0)).toStrictEqual([
      bindings.activate(),
      bindings.clearCoordinates(),
      setUnifiedFilterItem('custom', { ...toggled, coordinateSearch: true })
    ]);
    clickIcon('RestartAltIcon');
    expect(actions).toStrictEqual([
      setUnifiedFilterItem('custom', initial),
      bindings.setShowDisplayed(true),
      bindings.clearCoordinates()
    ]);
  });

  it('ignores identity churn in unrelated unified filters', async () => {
    expect.hasAssertions();
    const store = legacy_createStore(combineReducers({ selectionReducers }));
    const getObservationFilterKey = jest.fn(() => 'detail');
    const viewConfig = { getObservationFilterKey };

    render(
      <Provider store={store}>
        <ObservationFilter viewConfig={viewConfig} onFilterChange={jest.fn()} onSortingChange={jest.fn()} />
      </Provider>
    );

    await waitFor(() => expect(store.getState().selectionReducers.unifiedFilter.detail).toBeDefined());
    const renderCountAfterInitialization = getObservationFilterKey.mock.calls.length;

    act(() => {
      store.dispatch(setUnifiedFilterItem('unrelated', { value: 'first' }));
      store.dispatch(setUnifiedFilterItem('unrelated', { value: 'second' }));
    });

    expect(getObservationFilterKey).toHaveBeenCalledTimes(renderCountAfterInitialization);
  });
});
