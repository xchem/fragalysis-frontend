import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { applyMiddleware, legacy_createStore } from 'redux';
import { thunk } from 'redux-thunk';
import { rootReducer } from '../../../../reducers/rootReducer';
import { setTargetOn } from '../../../../reducers/api/actions';
import { setUnifiedFilterItem } from '../../../../reducers/selection/actions';
import { getTheme } from '../../../../theme';
import { ThemeProvider } from '../../../../ui/styles';
import { LoadingContext } from '../../../loading';
import { TagDetailsLHS } from './tagDetailsLHS';
import { TagDetailsRHS } from './tagDetailsRHS';

jest.mock('../../../../utils/djangoContext', () => ({ DJANGO_CONTEXT: {} }));
jest.mock('../../../tooltip/RichTooltip', () => ({ children }) => children);

const categories = [
  { id: 2, category: 'CanonSites', colour: 'ffcc00' },
  { id: 3, category: 'CrystalformSites' },
  { id: 5, category: 'Crystalforms', colour: '#f0d220' },
  { id: 8, category: 'Other', colour: '000000' }
];
const tags = [
  { id: 1, tag: 'A', tag_prefix: '10', category: 2 },
  { id: 2, tag: 'B', tag_prefix: '2', category: 2, meta_category: 'lhs' },
  { id: 3, tag: 'Needle', category: 5 },
  { id: 4, tag: 'Hidden', category: 8, hidden: true },
  { id: 5, tag: 'Download', category: 8, additional_info: { downloadName: 'file' } },
  { id: 6, tag: 'Excluded', category: 3 },
  { id: 7, tag: 'Design', category: 2, meta_category: 'rhs' },
  { id: 8, tag: 'Another design', category: 8, meta_category: 'rhs' }
];

function mount() {
  const initial = rootReducer(undefined, { type: 'init' });
  const store = legacy_createStore(
    rootReducer,
    {
      ...initial,
      apiReducers: {
        ...initial.apiReducers,
        target_on: 9,
        tagList: tags,
        categoryList: categories,
        all_mol_lists: [{ id: 42, tags_set: [7] }]
      },
      selectionReducers: { ...initial.selectionReducers, lhs_selectedTagList: [tags[0]] }
    },
    applyMiddleware(thunk)
  );
  render(
    <Provider store={store}>
      <ThemeProvider theme={getTheme()}>
        <LoadingContext.Provider value={{ moleculesAndTagsAreLoading: false }}>
          <section aria-label="Hits">
            <TagDetailsLHS />
          </section>
          <section aria-label="Designs">
            <TagDetailsRHS />
          </section>
        </LoadingContext.Provider>
      </ThemeProvider>
    </Provider>
  );
  const panel = name => within(screen.getByRole('region', { name }));
  return { store, hits: panel('Hits'), designs: panel('Designs') };
}

const button = (panel, name) => panel.getByRole('button', { name });
const toggle = (panel, name) => fireEvent.click(button(panel, name));

describe('grouped Tag Details', () => {
  it('starts collapsed, groups eligible tags on each side and keeps selection as categories close', () => {
    expect.hasAssertions();
    const { store, hits, designs } = mount();
    expect(hits.getAllByRole('button', { expanded: false }).map(b => b.getAttribute('aria-label'))).toStrictEqual([
      'Site',
      'Crystal form'
    ]);
    expect(designs.getAllByRole('button', { expanded: false }).map(b => b.getAttribute('aria-label'))).toStrictEqual([
      'Site',
      'Other'
    ]);
    expect(button(hits, 'Site')).toHaveTextContent('1 / 2');
    expect(button(hits, 'Site')).toHaveAccessibleDescription('1 of 2 selected');
    expect(hits.queryByText('10 - A')).toBeNull();
    toggle(hits, 'Site');
    expect(button(designs, 'Site')).toHaveAttribute('aria-expanded', 'false');
    expect(button(hits, '10 - A')).toHaveAttribute('aria-pressed', 'true');
    expect(hits.getAllByRole('button', { name: 'Select hits' })).toHaveLength(2);
    expect(screen.queryByText(/^(Category|Creator|Date)$/)).toBeNull();
    toggle(hits, '2 - B');
    toggle(hits, 'Site');
    expect(button(hits, 'Site')).toHaveTextContent('2 / 2');
    expect(store.getState().selectionReducers.lhs_selectedTagList).toStrictEqual([tags[0], tags[1]]);
    toggle(designs, 'Site');
    toggle(designs, 'Select designs');
    expect(store.getState().selectionReducers.moleculesToEdit).toStrictEqual([42]);
    toggle(designs, 'Unselect designs');
    toggle(designs, 'Design');
    fireEvent.click(designs.getByRole('switch', { name: 'List' }));
    expect(button(designs, 'Design')).toHaveAttribute('aria-pressed', 'true');
    expect(designs.queryByText('Select designs')).toBeNull();
    expect(button(hits, 'Site')).toHaveAttribute('aria-expanded', 'false');
    toggle(hits, 'Select all tags');
    expect(store.getState().selectionReducers.lhs_selectedTagList).toStrictEqual([tags[1], tags[0], tags[2]]);
    expect(store.getState().selectionReducers.rhs_selectedTagList).toStrictEqual([tags[6]]);
  });

  it('sorts inside each group and resets expansion when the target changes', () => {
    expect.hasAssertions();
    const { store, hits } = mount();
    toggle(hits, 'Site');
    toggle(hits, 'Crystal form');
    const names = () => hits.getAllByRole('button', { name: /^(10 - A|2 - B|Needle)$/ }).map(b => b.textContent);
    expect(names()).toStrictEqual(['2 - B', '10 - A', 'Needle']);
    toggle(hits, 'Sort by tag name');
    expect(names()).toStrictEqual(['10 - A', '2 - B', 'Needle']);
    fireEvent.click(hits.getByRole('switch', { name: 'List' }));
    toggle(hits, 'Sort by tag name');
    expect(names()).toStrictEqual(['2 - B', '10 - A', 'Needle']);
    act(() => store.dispatch(setTargetOn(10)));
    expect(button(hits, 'Site')).toHaveAttribute('aria-expanded', 'false');
    expect(button(hits, 'Crystal form')).toHaveAttribute('aria-expanded', 'false');
  });

  it('reveals only matching groups during search and restores expansion on clear and RHS reset', () => {
    expect.hasAssertions();
    jest.useFakeTimers();
    try {
      const { store, hits, designs } = mount();
      const search = (panel, value) => {
        fireEvent.change(panel.getByPlaceholderText('Search tags'), { target: { value } });
        act(() => jest.advanceTimersByTime(1000));
      };
      toggle(hits, 'Site');
      search(hits, 'NEED');
      expect(button(hits, 'Needle')).toBeInTheDocument();
      expect(hits.queryByRole('button', { name: 'Site' })).toBeNull();
      toggle(hits, 'Crystal form');
      expect(hits.queryByText('Needle')).toBeNull();
      search(hits, 'Hidden');
      expect(hits.getByText('No matching tags')).toBeInTheDocument();
      search(hits, '');
      expect(button(hits, 'Site')).toHaveAttribute('aria-expanded', 'true');
      expect(button(hits, 'Crystal form')).toHaveAttribute('aria-expanded', 'false');
      search(designs, 'another');
      expect(button(designs, 'Another design')).toBeInTheDocument();
      act(() => store.dispatch(setUnifiedFilterItem('rhs', { resetVersion: 1 })));
      expect(designs.getByPlaceholderText('Search tags')).toHaveValue('');
      expect(button(designs, 'Other')).toHaveAttribute('aria-expanded', 'false');
      expect(button(hits, 'Site')).toHaveAttribute('aria-expanded', 'true');
    } finally {
      jest.useRealTimers();
    }
  });
});
