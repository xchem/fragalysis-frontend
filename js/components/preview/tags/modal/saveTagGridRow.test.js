import { legacy_createStore, applyMiddleware, combineReducers } from 'redux';
import { thunk } from 'redux-thunk';
import apiReducers from '../../../../reducers/api/apiReducers';
import { selectionReducers } from '../../../../reducers/selection/selectionReducers';
import { api } from '../../../../utils/api';
import { createTagPost, isDiscourseAvailable } from '../../../../utils/discourse';
import { editRow, emptyEntry, savedRows, stageEntry } from './tagGridDraft';
import { saveTagGridRow } from './saveTagGridRow';

jest.mock('../../../../utils/api', () => ({ ...jest.requireActual('../../../../utils/api'), api: jest.fn() }));
jest.mock('../../../../utils/djangoContext', () => ({ DJANGO_CONTEXT: { pk: 2 } }));
jest.mock('../../../../utils/discourse', () => ({
  ...jest.requireActual('../../../../utils/discourse'),
  createTagPost: jest.fn(),
  isDiscourseAvailable: jest.fn()
}));

const target = { id: 8, name: 'Target' };
const categoryList = [
  { id: 8, category: 'Other' },
  { id: 1, category: 'Pose' }
];
const categoryMap = new Map(categoryList.map(category => [category.id, category]));
const old = { id: 2, tag: 'Original', category: 8, tag_prefix: 'A', site_observations: [10], upload_name: 'upload' };
const obs = { id: 10, tags_set: [2] };
const pose = { id: 1, associatedObs: [obs] };
const [row] = savedRows([old], categoryMap, 'lhs');
const newRow = stageEntry(editRow(emptyEntry('lhs'), { tag: 'Added' }), 'new-1', [10]);
const reducers = combineReducers({ apiReducers, selectionReducers });
function fixture() {
  jest.resetAllMocks();
  const initial = reducers(undefined, { type: 'init' });
  return legacy_createStore(
    reducers,
    {
      apiReducers: {
        ...initial.apiReducers,
        target_on: 8,
        tagList: [old],
        moleculeTags: [{ ...old, site_observations: [10, 11] }],
        categoryList,
        all_mol_lists: [obs],
        lhs_compounds_list: [pose],
        rhs_compounds_list: [pose]
      },
      selectionReducers: {
        ...initial.selectionReducers,
        selectedTagList: [old],
        lhs_selectedTagList: [old, { id: 99 }],
        observationsForLHSCmp: [obs]
      }
    },
    applyMiddleware(thunk)
  );
}

describe('tag grid save', () => {
  it('updates after acknowledgement, preserving current memberships and deselecting a hidden tag', async () => {
    expect.hasAssertions();
    const store = fixture();
    const updated = editRow(row, { tag: 'Renamed', hidden: true });
    api.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ data: {} });
    await expect(store.dispatch(saveTagGridRow(updated, target, {}))).rejects.toThrow('offline');
    expect(store.getState().apiReducers.tagList[0]).toBe(old);
    expect(await store.dispatch(saveTagGridRow(updated, target, {}))).toBe(true);
    expect(JSON.parse(api.mock.calls[1][0].data)).toMatchObject({
      site_observations: [10, 11],
      upload_name: 'upload',
      tag_prefix: 'A'
    });
    expect(store.getState().selectionReducers.selectedTagList).toStrictEqual([]);
    expect(store.getState().selectionReducers.lhs_selectedTagList).toStrictEqual([{ id: 99 }]);
  });

  it('applies an acknowledged empty delete to the lists, poses and observations', async () => {
    expect.hasAssertions();
    const store = fixture();
    api.mockResolvedValue({ data: '', status: 204 });
    await store.dispatch(saveTagGridRow({ ...row, deleted: true }, target, {}));
    const { apiReducers: state, selectionReducers: selection } = store.getState();
    expect(state.tagList).toStrictEqual([]);
    expect(state.moleculeTags).toStrictEqual([]);
    for (const observation of [
      state.all_mol_lists[0],
      state.lhs_compounds_list[0].associatedObs[0],
      state.rhs_compounds_list[0].associatedObs[0],
      selection.observationsForLHSCmp[0]
    ]) {
      expect(observation.tags_set).toStrictEqual([]);
    }
  });

  it('retains the confirmed forum link after a rejected tag write', async () => {
    expect.hasAssertions();
    const store = fixture();
    const progress = {};
    isDiscourseAvailable.mockReturnValue(true);
    createTagPost.mockResolvedValue({ data: { 'Post url': '/discussion' } });
    api
      .mockRejectedValueOnce(Object.assign(new Error('invalid'), { response: { status: 400 } }))
      .mockImplementationOnce(async request => ({ data: { ...JSON.parse(request.data), id: 51 } }));
    await expect(store.dispatch(saveTagGridRow(newRow, target, progress))).rejects.toThrow('invalid');
    await store.dispatch(saveTagGridRow(newRow, target, progress));
    expect(createTagPost).toHaveBeenCalledTimes(1);
    expect(store.getState().apiReducers.tagList[1]).toMatchObject({ id: 51, discourse_url: '/discussion' });
    expect(store.getState().apiReducers.lhs_compounds_list[0].associatedObs[0].tags_set).toStrictEqual([2, 51]);
  });

  it('recovers an interrupted discussion by title and target without repeating its content', async () => {
    expect.hasAssertions();
    const store = fixture();
    const progress = {};
    isDiscourseAvailable.mockReturnValue(true);
    createTagPost.mockRejectedValueOnce(new Error('response lost'));
    await expect(store.dispatch(saveTagGridRow(newRow, target, progress))).rejects.toThrow('response lost');
    api
      .mockResolvedValueOnce({ data: { Posts: { post_stream: {} } } })
      .mockResolvedValueOnce({ data: { 'Post url': '/discussion' } })
      .mockImplementationOnce(async request => ({ data: { ...JSON.parse(request.data), id: 51 } }));
    await store.dispatch(saveTagGridRow(newRow, target, progress));
    expect(api.mock.calls[0][0].params).toStrictEqual({ post_title: 'Added' });
    expect(api.mock.calls[1][0].data).toMatchObject({
      category_name: target.name,
      post_title: 'Added',
      post_content: ''
    });
    expect(createTagPost).toHaveBeenCalledTimes(1);
    expect(store.getState().apiReducers.tagList[1].discourse_url).toBe('/discussion');
  });

  it('reconciles an interrupted POST with a server tag before retrying', async () => {
    expect.hasAssertions();
    const store = fixture();
    const progress = {};
    api.mockRejectedValueOnce(new Error('response lost'));
    await expect(store.dispatch(saveTagGridRow(newRow, target, progress))).rejects.toThrow('response lost');
    const persisted = { ...JSON.parse(api.mock.calls[0][0].data), id: 51 };
    api.mockResolvedValueOnce({ data: { results: [persisted], next: null } });
    await store.dispatch(saveTagGridRow(newRow, target, progress));
    expect(api).toHaveBeenCalledTimes(2);
    expect(api.mock.calls[1][0].method).toBeUndefined();
    expect(store.getState().apiReducers.tagList[1]).toStrictEqual(persisted);
  });
});
