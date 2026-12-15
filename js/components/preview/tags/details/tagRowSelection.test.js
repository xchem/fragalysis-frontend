import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { applyMiddleware, combineReducers, legacy_createStore } from 'redux';
import { thunk } from 'redux-thunk';
import { ThemeProvider } from '../../../../ui/styles';
import { getTheme } from '../../../../theme';
import { selectionReducers } from '../../../../reducers/selection/selectionReducers';
import {
  appendLHSSelectedTag,
  appendRHSSelectedTag,
  appendSelectedTagList,
  removeFromSelectedTagList,
  removeLHSSelectedTag,
  removeRHSSelectedTag,
  setUnifiedFilterItem
} from '../../../../reducers/selection/actions';
import TagDetailRow from './tagDetailRow';
import TagDetailRowLHS from './tagDetailRowLHS';
import TagDetailRowRHS from './tagDetailRowRHS';
import TagGridRows from './tagGridRows';
import TagGridRowsLHS from './tagGridRowsLHS';
import TagGridRowsRHS from './tagGridRowsRHS';

jest.mock('../../../../utils/djangoContext', () => ({ DJANGO_CONTEXT: {} }));
jest.mock('../../../tooltip/RichTooltip', () => ({ children }) => children);

const tag = { id: 7, tag: 'Probe', category: 8, colour: '#abcdef' };
const refreshedTag = { ...tag, tag: 'Renamed probe' };
const retained = { id: 3, tag: 'Retained' };
const activeOnly = { activeOnly: true };
const api = { tagList: [tag], categoryList: [{ id: 8, category: 'Other' }], all_mol_lists: [] };

const hit = {
  field: 'lhs_selectedTagList',
  add: appendLHSSelectedTag,
  remove: removeLHSSelectedTag,
  retainsActiveOnly: true
};
const design = {
  field: 'rhs_selectedTagList',
  add: appendRHSSelectedTag,
  remove: removeRHSSelectedTag,
  retainsActiveOnly: false
};
const shared = {
  field: 'selectedTagList',
  add: appendSelectedTagList,
  remove: removeFromSelectedTagList,
  retainsActiveOnly: true
};

describe('tag row selection', () => {
  it.each([
    ['hit list', TagDetailRowLHS, hit],
    ['hit grid', TagGridRowsLHS, hit],
    ['design list', TagDetailRowRHS, design],
    ['design grid', TagGridRowsRHS, design],
    ['default list', TagDetailRow, shared],
    ['default grid', TagGridRows, shared]
  ])('%s selects and clears a refreshed tag by ID', (_, Row, { field, add, remove, retainsActiveOnly }) => {
    expect.hasAssertions();
    // Both other lists already contain the probe, so reading from the wrong list reverses the first click.
    const selections = {
      lhs_selectedTagList: [tag],
      rhs_selectedTagList: [tag],
      selectedTagList: [tag],
      [field]: [retained]
    };
    const actions = [];
    const record = () => next => action => {
      actions.push(action);
      return next(action);
    };
    const store = legacy_createStore(
      combineReducers({ selectionReducers, apiReducers: () => api }),
      {
        selectionReducers: { ...selectionReducers(undefined, {}), ...selections, unifiedFilter: { rhs: activeOnly } },
        apiReducers: api
      },
      applyMiddleware(thunk, record)
    );
    const renderRow = item => (
      <Provider store={store}>
        <ThemeProvider theme={getTheme()}>
          <Row tag={item} moleculesToEditIds={[]} moleculesToEdit={[]} />
        </ThemeProvider>
      </Provider>
    );
    const { rerender } = render(renderRow(tag));
    const chip = screen.getByRole('button', { name: tag.tag });
    expect(chip.className).not.toContain('chipSelected');
    actions.length = 0; // Measure the click after TagView initializes its display preference.
    fireEvent.click(chip);
    expect(actions).toStrictEqual([add(tag)]);
    expect(store.getState().selectionReducers).toMatchObject({
      ...selections,
      [field]: [retained, tag],
      unifiedFilter: { rhs: { activeOnly: retainsActiveOnly } }
    });

    act(() => store.dispatch(setUnifiedFilterItem('rhs', activeOnly)));
    rerender(renderRow(refreshedTag));
    const refreshedChip = screen.getByRole('button', { name: refreshedTag.tag });
    expect(refreshedChip.className).toContain('chipSelected');
    fireEvent.click(refreshedChip);
    expect(actions).toStrictEqual([add(tag), setUnifiedFilterItem('rhs', activeOnly), remove(refreshedTag)]);
    expect(refreshedChip.className).not.toContain('chipSelected');
    expect(store.getState().selectionReducers).toMatchObject({
      ...selections,
      unifiedFilter: { rhs: { activeOnly: retainsActiveOnly } }
    });
  });
});
