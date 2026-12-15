import { designPose } from '../molecule/utils/fixtures/designPose';
import React from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { legacy_createStore } from 'redux';
import { selectRhsObservationData } from '../molecule/utils/rhsObservations';
import { loadReviewScoreData } from './reviewDataApi';
import { useRhsReviewData } from './useRhsReviewData';

jest.mock('./reviewDataApi', () => ({ loadReviewScoreData: jest.fn() }));
const deferred = () => {
  let resolve;
  const promise = new Promise(yes => {
    resolve = yes;
  });
  return { promise, resolve };
};
const stateFor = (id = 1) => {
  const observation = { id, code: `v${id}`, cmpd: id, smiles: 'CC' };
  return {
    apiReducers: { target_on: id, all_mol_lists: [observation], rhs_compounds_list: [designPose(observation)] },
    selectionReducers: { rhs_selectedTagList: [] },
    datasetsReducers: { moleculeLists: { 7: [observation] } }
  };
};
const propsFor = state => {
  const data = selectRhsObservationData(state);
  return { data, reviewPoses: data.poses };
};
const empty = { definitions: [], records: [] };
const reduceViewerUpdate = (state = stateFor(), action) =>
  action.type === 'UPDATE' ? { ...state, nglReducers: { counter: 2 } } : state;
const reduceTargetUpdate = (state = stateFor(), action) => (action.type === 'TARGET' ? stateFor(2) : state);

describe('review data integration', () => {
  it('feeds the existing ordered cards and keeps identities/work stable across viewer updates and filtering', async () => {
    expect.hasAssertions();
    loadReviewScoreData.mockReset();
    loadReviewScoreData.mockResolvedValue(empty);
    const store = legacy_createStore(reduceViewerUpdate);
    const wrapper = ({ children }) => <Provider store={store}>{children}</Provider>;
    const props = propsFor(store.getState());
    const { result, rerender } = renderHook(input => useRhsReviewData(input), { initialProps: props, wrapper });
    expect(result.current.items[0]).toMatchObject({ label: 'v1', compoundId: '1', descriptorInput: { smiles: 'CC' } });
    await waitFor(() => expect(result.current.scoreDataStatus).toBe('ready'));
    const items = result.current.items;
    act(() => store.dispatch({ type: 'UPDATE' }));
    expect(result.current.items).toBe(items);
    rerender({ ...props, reviewPoses: [] });
    expect(result.current.items).toStrictEqual([]);
    rerender(props);
    expect(result.current.items[0]).toBe(items[0]);
    expect(loadReviewScoreData).toHaveBeenCalledTimes(1);
  });

  it('invalidates old-target responses before a new target can inherit score definitions or values', async () => {
    expect.hasAssertions();
    loadReviewScoreData.mockReset();
    const old = deferred();
    const next = deferred();
    loadReviewScoreData.mockReturnValueOnce(old.promise).mockReturnValueOnce(next.promise);
    const store = legacy_createStore(reduceTargetUpdate);
    const wrapper = ({ children }) => <Provider store={store}>{children}</Provider>;
    const { result, rerender } = renderHook(input => useRhsReviewData(input), {
      initialProps: propsFor(store.getState()),
      wrapper
    });
    const oldOwner = loadReviewScoreData.mock.calls[0][0];
    act(() => {
      store.dispatch({ type: 'TARGET' });
      rerender(propsFor(store.getState()));
    });
    expect(oldOwner.active()).toBe(false);
    await act(async () => next.resolve(empty));
    expect(result.current.items[0].id).toBe('2');
    await act(async () =>
      old.resolve({
        definitions: [{ id: 1 }],
        records: [{ id: 1, property_name: 'stale', site_observation: 2, float_value: 1 }]
      })
    );
    expect(result.current.scoreDefinitions).toStrictEqual([]);
    expect(result.current.scoreDataStatus).toBe('ready');
    expect(loadReviewScoreData).toHaveBeenCalledTimes(2);
  });

  it('retains basic cards on score failure, exposes retry and detaches in-flight reads when closed', async () => {
    expect.hasAssertions();
    loadReviewScoreData.mockReset();
    loadReviewScoreData.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(empty);
    const store = legacy_createStore(() => stateFor());
    const wrapper = ({ children }) => <Provider store={store}>{children}</Provider>;
    const { result, unmount } = renderHook(() => useRhsReviewData(propsFor(store.getState())), { wrapper });
    await waitFor(() => expect(result.current.scoreDataStatus).toBe('error'));
    expect(result.current.scoreDataError).toBe('offline');
    expect(result.current.items).toHaveLength(1);
    act(() => result.current.reloadScores());
    await waitFor(() => expect(result.current.scoreDataStatus).toBe('ready'));
    expect(result.current.scoreDataError).toBeNull();
    const owner = loadReviewScoreData.mock.calls[1][0];
    unmount();
    expect(owner.active()).toBe(false);
  });
});
