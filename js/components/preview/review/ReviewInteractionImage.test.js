import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { applyMiddleware, combineReducers, legacy_createStore } from 'redux';
import { thunk } from 'redux-thunk';
import { selectionReducers } from '../../../reducers/selection/selectionReducers';
import { ReviewInteractionImage } from './ReviewInteractionImage';
import { ReviewCardViewProvider } from './ReviewCardView';
import { reloadSelectionReducer } from '../../../reducers/selection/actions';

jest.mock('../../../utils/djangoContext', () => ({ DJANGO_CONTEXT: {} }));
jest.mock('./ReviewLigandImage', () => ({ ReviewLigandImage: () => 'Structure' }));
jest.mock('../../rdkit/RDKitContext', () => {
  const value = { RDKitModule: {}, loading: false };
  return { useRDKit: () => value };
});

const item = {
  id: '1',
  label: 'Design 1',
  reviewReceptor: { url: '/one-dry.pdb', designReceptor: 'desolvated' },
  observation: { virtual_ligand_mol: '/one.mol', virtual_pdb_info: '/one.pdb' },
  inspirations: [
    {
      id: '2',
      label: 'Hit 2',
      reviewReceptor: { url: '/two.pdb' },
      observation: { ligand_mol: '/two.mol', apo_file: '/two.pdb' }
    }
  ],
  missingInspirationIds: ['3']
};

describe('individual Review interaction views', () => {
  it('identifies a missing saved inspiration and lets the user return to the design without analyzing a substitute', () => {
    expect.hasAssertions();
    const store = legacy_createStore(combineReducers({ selectionReducers }), applyMiddleware(thunk));
    store.dispatch(reloadSelectionReducer({ review: { diagramMembers: { 1: 'retired-hit' } } }));
    const analysis = { acquire: jest.fn() };
    render(
      <Provider store={store}>
        <ReviewCardViewProvider id={item.id}>
          <ReviewInteractionImage item={item} analysis={analysis} />
        </ReviewCardViewProvider>
      </Provider>
    );
    expect(screen.getByText('Inspiration · retired-hit')).toBeVisible();
    expect(screen.getByRole('status')).toHaveTextContent('saved inspiration is unavailable');
    expect(analysis.acquire).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: '2D' }));
    expect(screen.getByText('Structure')).toBeVisible();
  });

  it('loads only a visible requested member, retains its ID on remount and ignores obsolete completions', async () => {
    expect.hasAssertions();
    const original = global.IntersectionObserver;
    let notify;
    global.IntersectionObserver = class {
      constructor(callback) {
        notify = callback;
      }
      observe() {}
      disconnect() {}
    };
    const store = legacy_createStore(combineReducers({ selectionReducers }), applyMiddleware(thunk));
    const pending = [];
    const analysis = {
      acquire: jest.fn(input => {
        let resolve, reject;
        const promise = new Promise((ok, fail) => {
          resolve = ok;
          reject = fail;
        });
        const job = { promise, input, resolve, reject, release: jest.fn() };
        pending.push(job);
        return job;
      })
    };
    const mount = (design = item) =>
      render(
        <Provider store={store}>
          <ReviewCardViewProvider id={item.id}>
            <ReviewInteractionImage item={design} analysis={analysis} />
          </ReviewCardViewProvider>
        </Provider>
      );
    try {
      const instance = mount();
      expect(screen.getByText('Structure')).toBeVisible();
      fireEvent.click(screen.getByRole('button', { name: 'Interactions' }));
      expect(screen.getByRole('button', { name: 'Previous diagram member' })).toBeDisabled();
      expect(analysis.acquire).not.toHaveBeenCalled();
      act(() => notify([{ isIntersecting: true }]));
      expect(pending[0].input).toMatchObject({
        receptor: '/one-dry.pdb',
        ligand: '/one.mol',
        designReceptor: 'desolvated'
      });
      fireEvent.click(screen.getByRole('button', { name: 'Next diagram member' }));
      expect(pending[0].release).toHaveBeenCalledTimes(1);
      act(() => notify([{ isIntersecting: true }]));
      expect(pending[1].input).toMatchObject({ receptor: '/two.pdb', ligand: '/two.mol' });
      await act(async () => pending[0].resolve({ status: 'empty' }));
      expect(screen.queryByText(/No contacts/)).toBeNull();
      await act(async () => pending[1].reject(Error('Network interrupted')));
      fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
      await act(async () => pending[2].resolve({ status: 'empty' }));
      expect(screen.getByText(/No contacts/)).toBeVisible();
      fireEvent.click(screen.getByRole('button', { name: 'Next diagram member' }));
      expect(screen.getByText(/coordinates are missing/)).toBeVisible();
      expect(screen.getByRole('button', { name: 'Next diagram member' })).toBeDisabled();
      instance.unmount();
      const restored = mount();
      expect(screen.getByText(/coordinates are missing/)).toBeVisible();
      fireEvent.click(screen.getByRole('button', { name: '2D' }));
      expect(store.getState().selectionReducers.review.diagramMembers).toStrictEqual({});
      restored.unmount();
      mount({ ...item, reviewReceptor: { url: null, designReceptor: 'desolvated' } });
      fireEvent.click(screen.getByRole('button', { name: 'Interactions' }));
      act(() => notify([{ isIntersecting: true }]));
      expect(screen.getByText('The water-free receptor file for this design is unavailable.')).toBeVisible();
      expect(analysis.acquire).toHaveBeenCalledTimes(3);
    } finally {
      global.IntersectionObserver = original;
    }
  });
});
