import React from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { applyMiddleware, legacy_createStore } from 'redux';
import { thunk } from 'redux-thunk';
import { rootReducer } from '../../../reducers/rootReducer';
import { setRHSCompoundsList } from '../../../reducers/api/actions';
import { setObsInspirationDialogPoseId } from '../../../reducers/selection/actions';
import { ThemeProvider } from '../../../ui/styles';
import { getTheme } from '../../../theme';
import { NglContext } from '../../nglView/nglProvider';
import { LoadingContext } from '../../loading';
import { ToastContext } from '../../toast';
import { ObservationInspirationDialog } from './observationInspirationDialog';
import { PoseListLHS } from './poseListLHS';
import { PoseListRHS } from './poseListRHS';

jest.mock('../../../utils/djangoContext', () => ({ DJANGO_CONTEXT: { pk: null } }));
jest.mock('../../rdkit/RDKitContext', () => ({ useRDKit: () => ({ RDKitModule: null }) }));
jest.mock('@loschmidt/jsme-react', () => ({ jsmeSetup: jest.fn(), Jsme: () => null }));
jest.mock('./observationInspirationDialog', () => ({
  ObservationInspirationDialog: jest.fn(({ open }) => open && <div role="dialog" aria-label="Computed inspirations" />)
}));

const hits = [1, 2].map(id => ({ id, cmpd: id, code: `hit-${id}`, tags_set: [] }));
const designs = hits.map(hit => ({
  id: hit.id + 10,
  cmpd: hit.id + 10,
  code: `design-${hit.id}`,
  virtual_name: `Design ${hit.id}`,
  computed_inspirations: [hit.id],
  tags_set: []
}));
const makePose = observation => ({
  id: observation.id + 100,
  code: observation.code,
  compound: observation.cmpd,
  main_site_observation: observation.id,
  site_observations: [observation.id],
  associatedObs: [observation]
});

describe('navigator inspiration dialog', () => {
  it('opens one RHS dialog and reanchors it to the destination on success or the source on failure', async () => {
    expect.hasAssertions();
    const originalObserver = global.ResizeObserver;
    global.ResizeObserver = class {
      observe() {}
      disconnect() {}
    };
    const bounds = jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      top: 1,
      left: 1,
      right: 1001,
      bottom: 421,
      width: 1000,
      height: 420
    });
    try {
      const initial = rootReducer(undefined, { type: '@@init' });
      const state = {
        ...initial,
        apiReducers: {
          ...initial.apiReducers,
          all_mol_lists: [...hits, ...designs],
          lhs_compounds_list: hits.map(makePose),
          rhs_compounds_list: [],
          lhsDataIsLoaded: true,
          rhsDataIsLoaded: true,
          noTagsReceived: true
        },
        datasetsReducers: { ...initial.datasetsReducers, moleculeLists: { 7: designs } }
      };
      // Fail once after the transfer has cleared the old dialog, so recovery has to reopen and reanchor it.
      let failTransfer = false;
      const resetPose = setObsInspirationDialogPoseId(0);
      const failAfterClose = () => next => action => {
        const result = next(action);
        if (failTransfer && action.type === resetPose.type && action.poseId === 0) {
          failTransfer = false;
          throw new Error('Test transfer failure');
        }
        return result;
      };
      const store = legacy_createStore(rootReducer, state, applyMiddleware(thunk, failAfterClose));
      render(
        <Provider store={store}>
          <ThemeProvider theme={getTheme()}>
            <MemoryRouter>
              <NglContext.Provider value={{ getNglView: () => null }}>
                <LoadingContext.Provider value={{ moleculesAndTagsAreLoading: false }}>
                  <ToastContext.Provider value={{ toastInfo: jest.fn() }}>
                    <section aria-label="Hits">
                      <PoseListLHS />
                    </section>
                    <section aria-label="Designs">
                      <PoseListRHS />
                    </section>
                  </ToastContext.Provider>
                </LoadingContext.Provider>
              </NglContext.Provider>
            </MemoryRouter>
          </ThemeProvider>
        </Provider>
      );
      const rhs = within(screen.getByRole('region', { name: 'Designs' }));
      const lhs = within(screen.getByRole('region', { name: 'Hits' }));
      expect(store.getState().apiReducers.rhs_compounds_list).toStrictEqual([]);
      expect(rhs.queryByRole('button', { name: 'F' })).toBeNull();
      act(() => store.dispatch(setRHSCompoundsList(designs.map(makePose))));
      const [first, second] = await rhs.findAllByRole('button', { name: 'F' });
      expect(lhs.queryByRole('button', { name: 'F' })).toBeNull();
      const assertDialog = async (button, design) => {
        await waitFor(() => {
          expect(screen.getByRole('dialog', { name: 'Computed inspirations' })).toBe(rhs.getByRole('dialog'));
          const dialogProps = ObservationInspirationDialog.mock.lastCall[0];
          expect(dialogProps.anchorEl).toBe(button.closest('tr'));
          expect(dialogProps.ligandRepresentations[0].params.radiusSize).toBe(0.11);
          expect(store.getState().selectionReducers).toMatchObject({
            obsInspirationDialogPoseId: makePose(design).id,
            obsInspirationDialogObsIds: design.computed_inspirations
          });
        });
      };
      fireEvent.click(first);
      await assertDialog(first, designs[0]);
      fireEvent.click(first);
      expect(screen.queryByRole('dialog')).toBeNull();
      fireEvent.click(first);
      fireEvent.click(rhs.getByRole('button', { name: 'Transfer first eligible pose settings downward' }));
      await assertDialog(second, designs[1]);
      failTransfer = true;
      fireEvent.click(rhs.getByRole('button', { name: 'Transfer first eligible pose settings upward' }));
      await waitFor(() => expect(failTransfer).toBe(false));
      await assertDialog(second, designs[1]);
      fireEvent.click(second);
      expect(screen.queryByRole('dialog')).toBeNull();
    } finally {
      cleanup();
      bounds.mockRestore();
      global.ResizeObserver = originalObserver;
    }
  });
});
