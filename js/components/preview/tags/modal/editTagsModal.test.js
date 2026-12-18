import React from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { applyMiddleware, legacy_createStore } from 'redux';
import { thunk } from 'redux-thunk';
import { rootReducer } from '../../../../reducers/rootReducer';
import { setTagList } from '../../../../reducers/api/actions';
import { getTheme } from '../../../../theme';
import { ThemeProvider } from '../../../../ui/styles';
import { api } from '../../../../utils/api';
import { DJANGO_CONTEXT } from '../../../../utils/djangoContext';
import { LoadingContext } from '../../../loading';
import { TagDetailsLHS } from '../details/tagDetailsLHS';
import { TagDetailsRHS } from '../details/tagDetailsRHS';

jest.mock('../../../../utils/djangoContext', () => ({ DJANGO_CONTEXT: { pk: 2 } }));
jest.mock('../../../../utils/api', () => ({ ...jest.requireActual('../../../../utils/api'), api: jest.fn() }));
jest.mock('../../../tooltip/RichTooltip', () => ({ children }) => children);
jest.mock('../details/tagDetailRow', () => () => null);
jest.mock('../details/tagGridRows', () => () => null);

const tags = [
  { id: 1, tag: 'Site 10', category: 1, site_observations: [4, 5], tag_prefix: 'A', upload_name: 'Uploaded' },
  { id: 2, tag: 'Beta', category: 8, site_observations: [4], hidden: true },
  { id: 3, tag: 'Alpha', category: 8, site_observations: [] },
  { id: 4, tag: 'Design', category: 8, meta_category: 'rhs' },
  { id: 5, tag: 'Download', category: 8, additional_info: { downloadName: 'file' } }
];
function mount(side = 'lhs') {
  jest.restoreAllMocks();
  api.mockReset();
  jest.spyOn(window, 'confirm').mockReturnValue(true);
  const initial = rootReducer(undefined, { type: 'init' });
  const store = legacy_createStore(
    rootReducer,
    {
      ...initial,
      apiReducers: {
        ...initial.apiReducers,
        target_on: 9,
        tagList: tags,
        moleculeTags: tags,
        all_mol_lists: [{ id: 4, cmpd: 2, canon_site_conf: 1, tags_set: [1, 2] }],
        categoryList: [
          { id: 1, category: 'CanonSites' },
          { id: 8, category: 'Other' },
          { id: 9, category: 'Series', colour: 'aabbcc' }
        ]
      },
      selectionReducers: { ...initial.selectionReducers, moleculesToEdit: [4] }
    },
    applyMiddleware(thunk)
  );
  render(
    <Provider store={store}>
      <ThemeProvider theme={getTheme()}>
        <LoadingContext.Provider value={{ moleculesAndTagsAreLoading: false }}>
          {side === 'rhs' ? <TagDetailsRHS /> : <TagDetailsLHS />}
        </LoadingContext.Provider>
      </ThemeProvider>
    </Provider>
  );
  return store;
}
const button = name => screen.getByRole('button', { name });
const open = () => fireEvent.click(button('Edit tags'));
const row = name => within(screen.getByRole('row', { name }));
const entry = () => row('New tag');
const typeName = (cells, value) => fireEvent.change(cells.getByLabelText('Display name'), { target: { value } });

describe('editable tag grid', () => {
  it.each(['lhs', 'rhs'])('starts a new %s tag from its expanded category only on request', async side => {
    expect.hasAssertions();
    const store = mount(side);
    act(() => store.dispatch(setTagList([...tags, { id: 8, tag: 'Series A', category: 9, meta_category: side }])));
    fireEvent.click(button('Expand tags'));
    expect(screen.queryByRole('button', { name: 'New tag in Site' })).toBeNull();
    fireEvent.click(button('New tag in Series'));
    expect(entry().getByLabelText('Category')).toHaveValue('9');
    expect(entry().getByLabelText('Colour').title).toBe('#aabbcc');
    expect(screen.getByText(side === 'rhs' ? 'Edit tags · Designs' : 'Edit tags · Hits')).toBeInTheDocument();
    expect(button('Save')).toBeDisabled();
    await waitFor(() => expect(entry().getByLabelText('Display name')).toHaveFocus());
    fireEvent.click(button('Cancel'));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(button('New tag in Series')).toBeInTheDocument();
    open();
    expect(entry().getByLabelText('Category')).toHaveValue('8');
    expect(api).not.toHaveBeenCalled();
  });

  it.each(['lhs', 'rhs'])('opens through the %s launcher with the full eligible tag list', side => {
    expect.hasAssertions();
    mount(side);
    open();
    expect(screen.getByRole('dialog')).not.toBeNull();
    expect(screen.getAllByRole('separator')).toHaveLength(8);
    expect(screen.queryByRole('button', { name: 'Sort by Side' })).toBeNull();
    expect(screen.queryByLabelText('Side')).toBeNull();
    expect(screen.queryByRole('row', { name: 'Download' })).toBeNull();
    if (side === 'rhs') {
      expect(row('Design').getByLabelText('Display name')).toHaveValue('Design');
      expect(screen.queryByRole('row', { name: 'Beta' })).toBeNull();
    } else {
      expect(row('Beta').getByLabelText('Hidden').checked).toBe(true);
      expect(row('Site 10').queryByLabelText('Category')).toBeNull();
      expect(row('Site 10').queryByRole('button', { name: 'Remove Site 10' })).toBeNull();
      expect(row('Site 10').getByText('Uploaded')).not.toBeNull();
      expect(screen.queryByRole('row', { name: 'Design' })).toBeNull();
    }
    expect(button('Save').disabled).toBe(true);
  });

  it.each(['lhs', 'rhs'])('creates both staged and bottom-row tags on the opening %s side', async side => {
    expect.hasAssertions();
    mount(side);
    open();
    typeName(entry(), 'Staged');
    fireEvent.click(button('Add tag'));
    typeName(entry(), 'Bottom row');
    expect(api).not.toHaveBeenCalled();

    let id = 10;
    api.mockImplementation(async request => ({ data: { ...JSON.parse(request.data), id: id++ } }));
    fireEvent.click(button('Save'));
    await screen.findByText('Changes saved.');
    expect(api.mock.calls.map(([request]) => JSON.parse(request.data))).toMatchObject([
      { tag: 'Staged', meta_category: side },
      { tag: 'Bottom row', meta_category: side }
    ]);
    expect(row('Staged').getByLabelText('Display name')).toHaveValue('Staged');
    expect(row('Bottom row').getByLabelText('Display name')).toHaveValue('Bottom row');
  });

  it('previews and sorts new upload names until the server supplies the saved value', async () => {
    expect.hasAssertions();
    mount();
    open();
    typeName(entry(), 'Zulu');
    expect(entry().getByText('Zulu')).not.toBeNull();
    fireEvent.click(button('Add tag'));
    expect(entry().queryByText('Zulu')).toBeNull();
    expect(row('Zulu').getByText('Zulu')).not.toBeNull();

    fireEvent.click(button('Sort by Upload name'));
    const body = screen.getByRole('table').tBodies[0];
    expect(body.rows[body.rows.length - 1].getAttribute('aria-label')).toBe('Zulu');
    typeName(row('Zulu'), 'Delta');
    expect(row('Delta').getByText('Delta')).not.toBeNull();
    expect(body.rows[body.rows.length - 1].getAttribute('aria-label')).toBe('Site 10');
    expect(api).not.toHaveBeenCalled();

    api.mockImplementationOnce(async request => ({
      data: { ...JSON.parse(request.data), id: 20, upload_name: 'Server name' }
    }));
    fireEvent.click(button('Save'));
    await screen.findByText('Changes saved.');
    expect(JSON.parse(api.mock.calls[0][0].data).upload_name).toBeNull();
    expect(row('Delta').getByText('Server name')).not.toBeNull();
    typeName(row('Delta'), 'Renamed');
    expect(row('Renamed').getByText('Server name')).not.toBeNull();
    expect(row('Alpha').queryByText('Alpha')).toBeNull();
  });

  it('preserves edits and focus across a parent refresh, sorts and resizes, then discards locally', async () => {
    expect.hasAssertions();
    const store = mount();
    open();
    fireEvent.click(button('Sort by Display name'));
    const input = row('Alpha').getByLabelText('Display name');
    act(() => input.focus());
    typeName(row('Alpha'), 'Zulu');
    act(() => store.dispatch(setTagList([...tags])));
    expect(document.activeElement).toBe(input);
    const body = screen.getByRole('table').tBodies[0];
    expect(body.rows[0].getAttribute('aria-label')).toBe('Zulu');
    fireEvent.blur(input);
    expect(body.rows[body.rows.length - 1].getAttribute('aria-label')).toBe('Zulu');
    const divider = screen.getByRole('separator', { name: 'Resize Display name' });
    const before = Number(divider.getAttribute('aria-valuenow'));
    fireEvent.keyDown(divider, { key: 'ArrowRight' });
    expect(Number(divider.getAttribute('aria-valuenow'))).toBe(before + 12);
    expect(
      button('Sort by Display name')
        .closest('th')
        .getAttribute('aria-sort')
    ).toBe('ascending');
    fireEvent.change(row('Zulu').getByLabelText('Category'), { target: { value: '9' } });
    expect(row('Zulu').getByLabelText('Colour').title).toBe('#aabbcc');
    typeName(entry(), 'Temporary');
    fireEvent.click(button('Add tag'));
    fireEvent.click(button('Remove Temporary'));
    expect(screen.queryByRole('row', { name: 'Temporary' })).toBeNull();
    fireEvent.click(button('Cancel'));
    const discard = screen.getByRole('alertdialog', { name: 'Discard unsaved tag changes?' });
    expect(discard).toHaveAccessibleDescription('Changes to 1 tag will be lost.');
    expect(button('Keep editing')).toHaveFocus();
    fireEvent.click(button('Keep editing'));
    expect(row('Zulu').getByLabelText('Display name')).not.toBeNull();
    fireEvent.click(button('Cancel'));
    fireEvent.click(button('Discard'));
    expect(screen.queryByRole('dialog')).toBeNull();
    open();
    expect(row('Alpha').getByLabelText('Display name').value).toBe('Alpha');
    expect(window.confirm).not.toHaveBeenCalled();
    expect(api).not.toHaveBeenCalled();
  });

  it('protects Designs drafts on close, Escape and backdrop clicks until Discard is chosen', () => {
    expect.hasAssertions();
    mount('rhs');
    open();
    const editor = screen.getByRole('dialog');
    const close = button('Close tag editor');
    const clickOutside = dialog => {
      fireEvent.mouseDown(dialog.parentElement);
      fireEvent.click(dialog.parentElement);
    };
    typeName(entry(), 'Staged');
    fireEvent.click(button('Add tag'));
    typeName(entry(), 'Unstaged');
    fireEvent.click(button('Remove Design'));

    act(() => close.focus());
    fireEvent.click(close);
    const discard = screen.getByRole('alertdialog', { name: 'Discard unsaved tag changes?' });
    expect(discard).toHaveAccessibleDescription('Changes to 3 tags will be lost.');
    fireEvent.keyDown(button('Keep editing'), { key: 'Escape' });
    expect(close).toHaveFocus();
    expect(screen.queryByRole('alertdialog')).toBeNull();

    fireEvent.keyDown(editor, { key: 'Escape' });
    clickOutside(screen.getByRole('alertdialog'));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(button('Undo deletion of Design')).toBeInTheDocument();
    expect(row('Staged').getByLabelText('Display name')).toHaveValue('Staged');
    expect(entry().getByLabelText('Display name')).toHaveValue('Unstaged');

    clickOutside(editor);
    fireEvent.click(button('Discard'));
    expect(screen.queryByRole('dialog')).toBeNull();
    open();
    expect(button('Remove Design')).toBeInTheDocument();
    expect(screen.queryByRole('row', { name: 'Staged' })).toBeNull();
    expect(entry().getByLabelText('Display name')).toHaveValue('');
    fireEvent.click(button('Close tag editor'));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(window.confirm).not.toHaveBeenCalled();
    expect(api).not.toHaveBeenCalled();
  });

  it('edits colour on a legacy structural tag without changing its side', async () => {
    expect.hasAssertions();
    mount();
    open();
    fireEvent.click(row('Site 10').getByLabelText('Colour'));
    const picker = screen.getByRole('dialog', { name: 'Choose tag colour' });
    fireEvent.click(within(picker).getByTitle('#4A90E2'));
    fireEvent.keyDown(picker, { key: 'Escape' });
    await screen.findByRole('dialog', { name: /Edit tags/ });
    expect(row('Site 10').getByLabelText('Colour').title).toBe('#4a90e2');
    expect(api).not.toHaveBeenCalled();
    api.mockResolvedValueOnce({ data: {} });
    fireEvent.click(button('Save'));
    await screen.findByText('Changes saved.');
    expect(JSON.parse(api.mock.calls[0][0].data)).toMatchObject({
      meta_category: null,
      colour: '#4a90e2',
      category: 1
    });
    expect(row('Site 10').getByLabelText('Colour').title).toBe('#4a90e2');
  });

  it('lists only remaining deletions after Undo and lets Escape return to the editor', async () => {
    expect.hasAssertions();
    mount();
    open();
    fireEvent.click(button('Remove Alpha'));
    fireEvent.click(button('Remove Beta'));
    fireEvent.click(button('Undo deletion of Alpha'));
    const save = button('Save');
    act(() => save.focus());
    fireEvent.click(save);
    const dialog = screen.getByRole('alertdialog', { name: 'Delete this tag?' });
    expect(dialog).toHaveAccessibleDescription('Beta');
    const cancel = within(dialog).getByRole('button', { name: 'Cancel' });
    expect(cancel).toHaveFocus();
    fireEvent.keyDown(cancel, { key: 'Escape' });
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(save).toHaveFocus();
    expect(button('Undo deletion of Beta')).not.toBeNull();
    expect(api).not.toHaveBeenCalled();
    expect(window.confirm).not.toHaveBeenCalled();

    api.mockResolvedValueOnce({ data: '' });
    fireEvent.click(save);
    fireEvent.click(button('Delete'));
    await screen.findByText('Changes saved.');
    expect(api).toHaveBeenCalledTimes(1);
    expect(api.mock.calls[0][0].method).toBe('DELETE');
    expect(button('Remove Alpha')).not.toBeNull();
    expect(screen.queryByRole('row', { name: 'Beta' })).toBeNull();
  });

  it('validates before prompting and keeps all drafts when cancelling a group deletion', async () => {
    expect.hasAssertions();
    mount();
    open();
    fireEvent.click(button('Remove Beta'));
    fireEvent.click(button('Undo deletion of Beta'));
    expect(button('Remove Beta')).not.toBeNull();
    fireEvent.click(button('Remove Beta'));
    fireEvent.click(button('Remove Alpha'));
    fireEvent.click(entry().getByLabelText('Hidden'));
    fireEvent.click(button('Save'));
    expect(
      entry()
        .getByLabelText('Display name')
        .getAttribute('aria-invalid')
    ).toBe('true');
    expect(screen.queryByRole('alertdialog')).toBeNull();
    typeName(entry(), 'Direct create');
    fireEvent.click(button('Save'));
    const dialog = screen.getByRole('alertdialog', { name: 'Delete 2 tags?' });
    expect(
      within(dialog)
        .getAllByRole('listitem')
        .map(item => item.textContent)
    ).toStrictEqual(['Beta', 'Alpha']);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(api).not.toHaveBeenCalled();
    expect(entry().getByLabelText('Display name').value).toBe('Direct create');
    expect(entry().getByLabelText('Hidden').checked).toBe(true);
    expect(button('Undo deletion of Alpha')).not.toBeNull();
    expect(button('Undo deletion of Beta')).not.toBeNull();
    api.mockImplementation(async request => ({
      data: request.method === 'POST' ? { ...JSON.parse(request.data), id: 10 } : ''
    }));
    fireEvent.click(button('Save'));
    expect(api).not.toHaveBeenCalled();
    fireEvent.click(button('Delete and save'));
    await screen.findByText('Changes saved.');
    expect(window.confirm).not.toHaveBeenCalled();
    expect(api.mock.calls.map(([r]) => r.method)).toStrictEqual(['DELETE', 'DELETE', 'POST']);
    expect(row('Direct create').getByLabelText('Hidden').checked).toBe(true);
    expect(entry().getByLabelText('Display name').value).toBe('');
  });

  it('keeps only unsuccessful changes pending and blocks repeat saves while a request is running', async () => {
    expect.hasAssertions();
    mount();
    open();
    typeName(entry(), 'Staged');
    fireEvent.click(button('Add tag'));
    typeName(row('Alpha'), 'Changed');
    fireEvent.click(button('Remove Beta'));
    let finish;
    api
      .mockImplementationOnce(
        request =>
          new Promise(resolve => {
            finish = () => resolve({ data: { ...JSON.parse(request.data), id: 26 } });
          })
      )
      .mockRejectedValueOnce(new Error('Update failed'))
      .mockResolvedValueOnce({ data: '' })
      .mockResolvedValueOnce({ data: {} });
    fireEvent.click(button('Save'));
    expect(api).not.toHaveBeenCalled();
    fireEvent.click(button('Delete and save'));
    expect(button('Save').disabled).toBe(true);
    fireEvent.click(button('Save'));
    await act(async () => finish());
    expect(await screen.findByText('Update failed')).not.toBeNull();
    expect(row('Staged').getByLabelText('Display name').value).toBe('Staged');
    expect(screen.queryByRole('row', { name: 'Beta' })).toBeNull();
    fireEvent.click(button('Save'));
    await screen.findByText('Changes saved.');
    expect(api.mock.calls.map(([request]) => request.method)).toStrictEqual(['POST', 'PUT', 'DELETE', 'PUT']);
  });

  it('keeps the launcher unavailable when signed out', () => {
    expect.hasAssertions();
    DJANGO_CONTEXT.pk = null;
    try {
      mount();
      expect(screen.queryByRole('button', { name: 'Edit tags' })).toBeNull();
    } finally {
      DJANGO_CONTEXT.pk = 2;
    }
  });
});
