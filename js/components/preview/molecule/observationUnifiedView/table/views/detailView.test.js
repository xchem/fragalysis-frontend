import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider, useSelector } from 'react-redux';
import { applyMiddleware, legacy_createStore } from 'redux';
import { thunk } from 'redux-thunk';
import { rootReducer } from '../../../../../../reducers/rootReducer';
import {
  appendDensityList,
  appendFragmentDisplayList,
  appendVectorOnList,
  setIsLHSCmpTagEdit,
  setTagEditorOpen
} from '../../../../../../reducers/selection/actions';
import { ThemeProvider } from '../../../../../../ui/styles';
import { getTheme } from '../../../../../../theme';
import { NglContext } from '../../../../../nglView/nglProvider';
import { LHS_OBSERVATION_VIEW_CONFIG, RHS_OBSERVATION_VIEW_CONFIG } from '../../viewConfigs';
import { DetailView } from './detailView';
import { TagEditor } from '../../../../tags/modal/tagEditor';
import * as moleculeActions from '../../../redux/dispatchActions';

jest.mock('../../../../../../utils/djangoContext', () => ({ DJANGO_CONTEXT: { username: 'editor' } }));
jest.mock('@loschmidt/jsme-react', () => ({ jsmeSetup: jest.fn() }));
jest.mock('../../../../../tooltip/RichTooltip', () => ({ children }) => children);

const tags = [
  { id: 1, tag: 'Legacy', colour: '#aaa' },
  { id: 2, tag: 'Design', meta_category: 'rhs', colour: '#aaa' },
  ...Array.from({ length: 10 }, (_, index) => ({
    id: index + 3,
    tag: `Extra ${index}`,
    colour: '#aaa',
    meta_category: 'rhs'
  }))
].map(tag => ({ ...tag, category: 8 }));

const RowTagEditor = ({ anchorEl }) => {
  const open = useSelector(state => state.selectionReducers.tagEditorOpened);
  return open && <TagEditor open={open} anchorEl={anchorEl} setOpenDialog={setTagEditorOpen} />;
};

const setup = (viewConfig, props = {}, tagIds = [1, 2]) => {
  const initial = rootReducer(undefined, { type: '@@init' });
  const observation = { id: 1, tags_set: tagIds, computed_inspirations: [50] };
  const store = legacy_createStore(
    rootReducer,
    {
      ...initial,
      apiReducers: { ...initial.apiReducers, tagList: tags, all_mol_lists: [observation] }
    },
    applyMiddleware(thunk)
  );
  const data = { id: 42, main_site_observation: 1 };
  const handleRef = jest.fn();
  const detailProps = { data, observations: [observation], viewConfig, handleRef, detailWidth: 300, ...props };
  const wrap = children => (
    <Provider store={store}>
      <ThemeProvider theme={getTheme()}>
        <NglContext.Provider value={{ getNglView: () => null }}>{children}</NglContext.Provider>
      </ThemeProvider>
    </Provider>
  );
  const view = render(wrap(<DetailView {...detailProps} />));
  return {
    ...view,
    store,
    handleRef,
    mountEditor: () => render(wrap(<RowTagEditor anchorEl={view.container.firstElementChild} />)),
    update: changes => view.rerender(wrap(<DetailView {...detailProps} {...changes} />)),
    controls: () => view.container.querySelector('[data-lhs-observation-code]').lastElementChild
  };
};

const transferConfig = { controlsWidth: 38, getPoseItems: () => [], getInspirationItems: () => [] };

describe('navigator detail rows', () => {
  it('leaves room for the visible design name and properties button at the first-open width', () => {
    expect.hasAssertions();
    const measurement = jest.spyOn(CanvasRenderingContext2D.prototype, 'measureText').mockReturnValue({ width: 20 });
    try {
      const { controls } = setup(RHS_OBSERVATION_VIEW_CONFIG, {
        detailWidth: 172,
        poseTransferConfig: transferConfig,
        observations: [{ id: 1, virtual_name: 'v1a', tags_set: [] }]
      });
      const textColumn = controls().previousElementSibling;
      expect(textColumn).toHaveTextContent('v1a');
      // The properties button and text padding occupy 24 px before the first character.
      const textWidth = parseFloat(textColumn.style.flexBasis);
      expect(textWidth - 24).toBeGreaterThanOrEqual(20);
      expect(parseFloat(controls().style.width) + textWidth).toBeLessThanOrEqual(172);
    } finally {
      measurement.mockRestore();
    }
  });

  it('renders and measures an injected control without a side identifier', () => {
    expect.hasAssertions();
    const onClick = jest.fn();
    const config = {
      getDetailTags: () => [],
      baseDetailControlsWidth: 150,
      trailingControls: [
        { key: 'custom', width: 33, Component: ({ onActivate }) => <button onClick={onActivate}>Custom</button> }
      ]
    };
    const { controls } = setup(config, { detailWidth: 154, detailControlProps: { onActivate: onClick } });
    fireEvent.click(screen.getByRole('button', { name: 'Custom' }));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(controls().style.width).toBe('120px');
    expect(screen.queryByRole('button', { name: 'D' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'F' })).toBeNull();
  });

  it.each([
    ['hit', LHS_OBSERVATION_VIEW_CONFIG, undefined, '116px', ['D', 'V'], 'F'],
    ['design', RHS_OBSERVATION_VIEW_CONFIG, transferConfig, '138px', ['F'], 'V']
  ])('keeps the %s controls and wraps them at narrow widths', (_, config, transfer, width, present, absent) => {
    expect.hasAssertions();
    const { controls, update } = setup(config, { poseTransferConfig: transfer });
    expect(controls().style.width).toBe(width);
    present.forEach(name => expect(screen.getByRole('button', { name })).toBeInTheDocument());
    expect(screen.queryByRole('button', { name: absent })).toBeNull();
    update({ detailWidth: 90 });
    expect(controls().style.width).toBe('61px');
    update({ detailWidth: 300 });
    expect(controls().style.width).toBe(width);
  });

  it('highlights F for a displayed inspiration and disables it for vector-selector compounds', () => {
    expect.hasAssertions();
    const { store, update } = setup(RHS_OBSERVATION_VIEW_CONFIG);
    const button = screen.getByRole('button', { name: 'F' });
    expect(button.className).not.toContain('contColButtonSelected');
    act(() => store.dispatch(appendFragmentDisplayList({ id: 50 })));
    expect(button.className).toContain('contColButtonSelected');
    update({ data: { id: 42, main_site_observation: 1, index: 0 } });
    expect(button).toBeDisabled();
  });

  it('adds maps and vectors to the main observation and removes the original observation sets', async () => {
    expect.hasAssertions();
    const main = {
      id: 1,
      tags_set: [],
      proteinData: { event_info: 'event.map', sigmaa_info: 'None', diff_info: 'None' }
    };
    const other = { id: 2, tags_set: [] };
    try {
      jest.spyOn(moleculeActions, 'getDensityMapData').mockReturnValue(() => Promise.resolve(true));
      const addMap = jest.spyOn(moleculeActions, 'addDensity').mockReturnValue({ type: 'test/addMap' });
      const addVector = jest.spyOn(moleculeActions, 'addVector').mockReturnValue({ type: 'test/addVector' });
      const removeMap = jest.spyOn(moleculeActions, 'removeDensity').mockReturnValue({ type: 'test/removeMap' });
      const removeVector = jest.spyOn(moleculeActions, 'removeVector').mockReturnValue({ type: 'test/removeVector' });
      const { store, update } = setup(LHS_OBSERVATION_VIEW_CONFIG);
      const density = screen.getByRole('button', { name: 'D' });
      const vector = screen.getByRole('button', { name: 'V' });
      expect(density).toBeDisabled();
      update({ observations: [other, main] });
      await act(async () => fireEvent.click(density));
      expect(addMap).toHaveBeenCalledWith(main, expect.objectContaining({ id: 1, render_event: true }));
      await act(async () => fireEvent.click(vector));
      expect(addVector).toHaveBeenCalledWith(null, main);

      act(() => {
        store.dispatch(appendDensityList({ id: 1 }));
        store.dispatch(appendVectorOnList({ id: 2 }));
      });
      fireEvent.click(density);
      fireEvent.click(vector);
      expect(removeMap.mock.calls.map(call => call[1])).toStrictEqual([other, main]);
      expect(removeVector.mock.calls.map(call => call[1])).toStrictEqual([other]);
    } finally {
      jest.restoreAllMocks();
    }
  });

  it('still dismisses the editor when the mouse is pressed elsewhere in its anchor row', async () => {
    expect.hasAssertions();
    const { store, mountEditor } = setup(LHS_OBSERVATION_VIEW_CONFIG);
    const user = userEvent.setup();
    mountEditor();
    await user.click(screen.getByTestId('EditIcon'));
    expect(screen.getByRole('heading', { name: 'Assign tags' })).toBeVisible();
    await user.pointer({ target: screen.getByText('Leg'), keys: '[MouseLeft>]' });
    expect(screen.queryByRole('heading', { name: 'Assign tags' })).toBeNull();
    expect(store.getState().selectionReducers.molForTagEdit).toStrictEqual([]);
    await user.pointer('[/MouseLeft]');
  });

  it.each([
    ['single hit tag', LHS_OBSERVATION_VIEW_CONFIG, [1, 2], 'Leg', 'Des', 'right-start', 'marginLeft', true],
    ['single design tag', RHS_OBSERVATION_VIEW_CONFIG, [1, 2], 'Des', 'Leg', 'left-start', 'marginRight', false],
    [
      'overflowing design tags',
      RHS_OBSERVATION_VIEW_CONFIG,
      tags.map(t => t.id),
      'Des',
      'Leg',
      'left-start',
      'marginRight',
      false
    ],
    ['untagged hit', LHS_OBSERVATION_VIEW_CONFIG, [], null, 'Des', null, null, true]
  ])('places and edits %s', async (_, config, ids, visible, hidden, placement, margin, owner) => {
    expect.hasAssertions();
    const { store, handleRef, mountEditor } = setup(config, {}, ids);
    const user = userEvent.setup();
    mountEditor();
    expect(screen.queryByText(hidden)).toBeNull();
    if (visible) {
      fireEvent.mouseEnter(screen.getByText(visible));
      const popper = screen.getByRole('tooltip');
      await waitFor(() => expect(popper).toHaveAttribute('data-popper-placement', placement));
      expect(popper.firstElementChild.style[margin]).toBe('8px');
      if (ids.length > 9) expect(screen.getByText('Extra 9')).toBeInTheDocument();
    }
    act(() => store.dispatch(setIsLHSCmpTagEdit(!owner)));
    const pencil = screen.getByTestId('EditIcon');
    await user.click(pencil);
    expect(screen.getByRole('heading', { name: 'Assign tags' })).toBeVisible();
    expect(store.getState().selectionReducers).toMatchObject({
      tagEditorOpened: true,
      isLHSCmpTagEdit: owner,
      molForTagEdit: [1]
    });
    expect(handleRef).toHaveBeenCalledTimes(1);
    // A real mouse press reaches the editor's document mousedown listener before the row's click.
    await user.click(pencil);
    expect(screen.queryByRole('heading', { name: 'Assign tags' })).toBeNull();
    expect(store.getState().selectionReducers).toMatchObject({
      tagEditorOpened: false,
      isLHSCmpTagEdit: false,
      molForTagEdit: []
    });
    expect(handleRef).toHaveBeenCalledTimes(1);
  });
});
