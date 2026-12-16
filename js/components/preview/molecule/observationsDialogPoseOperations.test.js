import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { applyMiddleware, legacy_createStore } from 'redux';
import { thunk } from 'redux-thunk';
import { rootReducer } from '../../../reducers/rootReducer';
import { ThemeProvider } from '../../../ui/styles';
import { getTheme } from '../../../theme';
import { DJANGO_CONTEXT } from '../../../utils/djangoContext';
import { api } from '../../../utils/api';
import { LoadingContext } from '../../loading';
import { NglContext } from '../../nglView/nglProvider';
import { ToastContext } from '../../toast';
import { PoseListLHS } from './poseListLHS';
import { PoseListRHS } from './poseListRHS';

jest.mock('../../../utils/api', () => ({ ...jest.requireActual('../../../utils/api'), api: jest.fn() }));
jest.mock('../../../utils/djangoContext', () => ({ DJANGO_CONTEXT: { pk: 9 } }));
jest.mock('../../rdkit/RDKitContext', () => ({ useRDKit: () => ({ RDKitModule: null }) }));
jest.mock('@loschmidt/jsme-react', () => ({ jsmeSetup: jest.fn(), Jsme: () => null }));

const makePose = (id, name, observations) => ({
  id,
  code: name,
  display_name: name,
  canon_site: 5,
  compound: 6,
  main_site_observation: observations[0].id,
  main_site_observation_cmpd_code: observations[0].compound_code,
  site_observations: observations.map(obs => obs.id),
  associatedObs: observations
});

function openDialog(
  owner,
  { selected = 2, selectedIds = [selected], single = false, poseLinks = {}, grouped = true, editor = false } = {}
) {
  const initial = rootReducer(undefined, { type: '@@init' });
  const observationPoses = { 1: 10, 2: 10, 3: 20, ...poseLinks };
  const observations = [1, 2, 3].map(id => ({
    id,
    cmpd: 6,
    code: `obs-${id}`,
    compound_code: `cmp-${id}`,
    pose: observationPoses[id],
    tags_set: [81]
  }));
  const source = makePose(10, 'persisted source', single ? [observations[1]] : observations.slice(0, 2));
  const destination = makePose(20, 'persisted destination', [observations[2]]);
  // Separate records make accidental writes to an identically numbered RHS parent observable.
  const parent = makePose(
    grouped ? 10 : 70,
    'design parent',
    (grouped ? observations.slice(0, 2) : [observations[1]]).map(obs => ({
      ...obs,
      code: null,
      virtual_name: `design-${obs.id}`,
      pose: grouped ? obs.pose : 70,
      tags_set: [...obs.tags_set]
    }))
  );
  const designDestination = makePose(20, 'design destination', [{ ...observations[2] }]);
  const row = owner === 'lhs' ? source : parent;
  const tags = ['old XCA', 'new XCA', 'editable tag'].map((name, i) => ({
    id: 81 + i,
    tag: name,
    upload_name: name,
    category: i < 2 ? 7 : 8,
    colour: '#ff0000',
    tag_prefix: '',
    create_date: '2026-01-01',
    site_observations: i === 0 ? [1, 2, 3] : [],
    meta_category: owner
  }));
  const store = legacy_createStore(
    rootReducer,
    {
      ...initial,
      apiReducers: {
        ...initial.apiReducers,
        all_mol_lists: observations,
        lhs_compounds_list: [source, destination],
        rhs_compounds_list: [
          parent,
          designDestination,
          { ...makePose(21, 'other site', [{ ...observations[2], id: 4, pose: 21 }]), canon_site: 99 }
        ],
        noTagsReceived: true,
        target_on: 42,
        moleculeTags: tags,
        tagList: tags,
        categoryList: [
          { id: 7, category: 'ConformerSites' },
          { id: 8, category: 'Other' }
        ]
      },
      selectionReducers: {
        ...initial.selectionReducers,
        isObservationDialogOpen: true,
        observationsDialogSide: owner,
        poseIdForObservationsDialog: row.id,
        observationsForLHSCmp: row.associatedObs,
        moleculesToEdit: selectedIds,
        molForTagEdit: editor ? [selected] : [],
        tagEditorOpenedObs: editor
      }
    },
    applyMiddleware(thunk)
  );
  api.mockImplementation(async ({ data, method }) => ({ data: method === 'POST' ? { ...data, id: 30 } : data }));
  const toast = { toastInfo: jest.fn(), toastError: jest.fn(), toastWarning: jest.fn() };
  render(
    <Provider store={store}>
      <ThemeProvider theme={getTheme()}>
        <MemoryRouter>
          <NglContext.Provider value={{ getNglView: () => null }}>
            <LoadingContext.Provider value={{ moleculesAndTagsAreLoading: false }}>
              <ToastContext.Provider value={toast}>
                {owner === 'lhs' ? <PoseListLHS /> : <PoseListRHS />}
              </ToastContext.Provider>
            </LoadingContext.Provider>
          </NglContext.Provider>
        </MemoryRouter>
      </ThemeProvider>
    </Provider>
  );
  const pose = id => store.getState().apiReducers.lhs_compounds_list.find(p => p.id === id);
  const designPose = id => store.getState().apiReducers.rhs_compounds_list.find(p => p.id === id);
  return { store, pose, designPose, parent, toast, row };
}

const writes = () =>
  api.mock.calls.map(([request]) => request).filter(request => ['POST', 'PATCH', 'PUT'].includes(request.method));
const dto = (id, name, main, ids) => ({
  id,
  display_name: name,
  canon_site: 5,
  compound: 6,
  main_site_observation: main,
  site_observations: ids,
  main_site_observation_cmpd_code: id === 20 ? 'cmp-3' : 'cmp-1'
});

describe('navigator pose operations', () => {
  // Restore the browser and HTTP test boundaries between runs.
  /* eslint-disable jest/no-hooks */
  const originalObserver = global.ResizeObserver;

  beforeAll(() => {
    global.ResizeObserver = class {
      observe() {}
      disconnect() {}
    };
  });

  afterAll(() => {
    global.ResizeObserver = originalObserver;
  });

  afterEach(() => {
    cleanup();
    api.mockReset();
    DJANGO_CONTEXT.pk = 9;
  });
  /* eslint-enable jest/no-hooks */

  describe('hit Observations dialog', () => {
    it('sets main on the persisted pose of the selected observation', async () => {
      expect.hasAssertions();
      const { store, pose, parent, toast, row } = openDialog('lhs');
      expect(store.getState().selectionReducers.poseIdForObservationsDialog).toBe(row.id);
      const setMain = screen.getByRole('button', { name: 'Set main observation' });
      expect(setMain).toBeEnabled();
      fireEvent.click(setMain);
      await waitFor(() => expect(toast.toastInfo).toHaveBeenCalledWith(expect.any(String), { autoHideDuration: 5000 }));
      expect(writes()).toStrictEqual([
        {
          method: 'PATCH',
          url: expect.stringMatching(/\/api\/poses\/10\/$/),
          data: dto(10, 'persisted source', 2, [1, 2])
        }
      ]);
      expect(pose(10).main_site_observation).toBe(2);
      expect(store.getState().apiReducers.rhs_compounds_list[0]).toBe(parent);
      expect(parent.main_site_observation).toBe(1);
    });

    it.each([null, 999])('disables set main when the selected pose link %p cannot be resolved', poseLink => {
      expect.hasAssertions();
      const { pose, parent } = openDialog('lhs', { poseLinks: { 2: poseLink } });
      expect(screen.queryAllByText(/^move selection to /)).toHaveLength(1);
      const setMain = screen.getByRole('button', { name: 'Set main observation' });
      expect(setMain).toBeDisabled();
      fireEvent.click(setMain);
      expect(writes()).toStrictEqual([]);
      expect(pose(10).main_site_observation).toBe(1);
      expect(parent.main_site_observation).toBe(1);
    });

    it('removes the subset locally and patches only the compatible destination', async () => {
      expect.hasAssertions();
      const { pose, store, parent, toast } = openDialog('lhs');
      fireEvent.click(screen.getByText('move selection to persisted destination'));
      await waitFor(() => expect(toast.toastInfo).toHaveBeenCalledWith(expect.any(String), { autoHideDuration: 5000 }));
      expect(writes()).toStrictEqual([
        {
          method: 'PATCH',
          url: expect.stringMatching(/\/api\/poses\/20\/$/),
          data: dto(20, 'persisted destination', 3, [3, 2])
        }
      ]);
      expect(pose(10).site_observations).toStrictEqual([1]);
      expect(pose(20).site_observations).toStrictEqual([3, 2]);
      expect(store.getState().apiReducers.all_mol_lists.map(obs => obs.pose)).toStrictEqual([10, 20, 20]);
      expect(store.getState().selectionReducers.isObservationDialogOpen).toBe(true);
      expect(store.getState().apiReducers.rhs_compounds_list[0]).toBe(parent);
    });

    it('creates a pose from the selection using the canonical site of the persisted source', async () => {
      expect.hasAssertions();
      const { pose, store, toast } = openDialog('lhs');
      fireEvent.click(screen.getByText('new pose from selection'));
      await waitFor(() => expect(toast.toastInfo).toHaveBeenCalledWith(expect.any(String), { autoHideDuration: 5000 }));
      expect(writes()).toStrictEqual([
        {
          method: 'POST',
          url: expect.stringMatching(/\/api\/poses\/$/),
          data: {
            display_name: 'obs-2',
            canon_site: 5,
            compound: 6,
            main_site_observation: 2,
            site_observations: [2],
            main_site_observation_cmpd_code: 'cmp-2'
          }
        }
      ]);
      expect(pose(10).site_observations).toStrictEqual([1]);
      expect(pose(30).site_observations).toStrictEqual([2]);
      expect(store.getState().apiReducers.all_mol_lists[1].pose).toBe(30);
    });

    it('closes and clears the dialog when moving the last observation', async () => {
      expect.hasAssertions();
      const { pose, store, toast } = openDialog('lhs', { single: true });
      fireEvent.click(screen.getByText('move selection to persisted destination'));
      await waitFor(() => expect(toast.toastInfo).toHaveBeenCalledWith(expect.any(String), { autoHideDuration: 5000 }));
      expect(pose(10)).toBeUndefined();
      expect(store.getState().selectionReducers).toMatchObject({
        isObservationDialogOpen: false,
        observationsForLHSCmp: [],
        poseIdForObservationsDialog: 0
      });
    });

    it('reports a rejected move after the local source removal', async () => {
      expect.hasAssertions();
      const { pose, toast } = openDialog('lhs');
      api.mockRejectedValueOnce({ response: { data: { site_observations: ['Rejected'] } } });
      fireEvent.click(screen.getByText('move selection to persisted destination'));
      await waitFor(() =>
        expect(toast.toastError).toHaveBeenCalledWith('All observations of the pose:\nRejected\n', {
          autoHideDuration: 600000
        })
      );
      expect(pose(10).site_observations).toStrictEqual([1]);
      expect(pose(20).site_observations).toStrictEqual([3]);
    });

    it('untags then retags the selected member and leaves the sibling in its old XCA group', async () => {
      expect.hasAssertions();
      const { pose, store, parent, toast } = openDialog('lhs', { selected: 1 });
      fireEvent.click(screen.getByText('new XCA'));
      await waitFor(() => expect(toast.toastInfo).toHaveBeenCalledWith(expect.any(String), { autoHideDuration: 5000 }));
      expect(
        writes().map(({ method, url, data }) => [method, url.split('/api/')[1], JSON.parse(data).site_observations])
      ).toStrictEqual([
        ['PUT', 'siteobservation_tag/81/', [2, 3]],
        ['PUT', 'siteobservation_tag/82/', [1]]
      ]);
      expect(pose(10).associatedObs.map(obs => obs.tags_set)).toStrictEqual([[82], [81]]);
      expect(store.getState().selectionReducers.observationsForLHSCmp[0].tags_set).toStrictEqual([82]);
      expect(store.getState().apiReducers.rhs_compounds_list[0]).toBe(parent);
    });
  });

  describe('design Observations dialog', () => {
    it('sets main on the selected member of a grouped pose and keeps XCA editing hidden', async () => {
      expect.hasAssertions();
      const { designPose, pose, toast, row } = openDialog('rhs');
      expect(row.id).toBe(10);
      expect(row.associatedObs.map(obs => obs.id)).toStrictEqual([1, 2]);
      expect(screen.queryByText('Change XCA tags')).toBeNull();
      expect(screen.getByRole('button', { name: 'Manage poses' })).toBeEnabled();
      expect(screen.getAllByText(/^move selection to /)).toHaveLength(1);
      expect(screen.getByText('move selection to design destination')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Set main observation' }));
      await waitFor(() => expect(toast.toastInfo).toHaveBeenCalledWith(expect.any(String), { autoHideDuration: 5000 }));
      expect(writes()).toStrictEqual([
        {
          method: 'PATCH',
          url: expect.stringMatching(/\/api\/poses\/10\/$/),
          data: dto(10, 'design parent', 2, [1, 2])
        }
      ]);
      expect(designPose(10).main_site_observation).toBe(2);
      expect(pose(10).main_site_observation).toBe(1);
    });

    it.each([true, false])('moves the observation to its compatible design destination (grouped=%p)', async grouped => {
      expect.hasAssertions();
      const { designPose, store, pose, toast } = openDialog('rhs', { grouped, selectedIds: [2, 3] });
      fireEvent.click(screen.getByText('move selection to design destination'));
      await waitFor(() => expect(toast.toastInfo).toHaveBeenCalledWith(expect.any(String), { autoHideDuration: 5000 }));
      expect(writes()).toStrictEqual([
        {
          method: 'PATCH',
          url: expect.stringMatching(/\/api\/poses\/20\/$/),
          data: dto(20, 'design destination', 3, [3, 2])
        }
      ]);
      expect(designPose(20).associatedObs.find(obs => obs.id === 2)).toMatchObject({ pose: 20 });
      expect(store.getState().apiReducers.all_mol_lists[1].pose).toBe(20);
      expect(store.getState().selectionReducers.isObservationDialogOpen).toBe(grouped);
      if (grouped) expect(designPose(10).site_observations).toStrictEqual([1]);
      else expect(designPose(70)).toBeUndefined();
      expect(pose(20).site_observations).toStrictEqual([3]);
    });

    it('creates a design pose with the virtual name and returned backend ID', async () => {
      expect.hasAssertions();
      const { designPose, pose, store, toast } = openDialog('rhs');
      fireEvent.click(screen.getByText('new pose from selection'));
      await waitFor(() => expect(toast.toastInfo).toHaveBeenCalledWith(expect.any(String), { autoHideDuration: 5000 }));
      expect(writes()).toStrictEqual([
        {
          method: 'POST',
          url: expect.stringMatching(/\/api\/poses\/$/),
          data: {
            display_name: 'design-2',
            canon_site: 5,
            compound: 6,
            main_site_observation: 2,
            site_observations: [2],
            main_site_observation_cmpd_code: 'cmp-2'
          }
        }
      ]);
      expect(designPose(10).site_observations).toStrictEqual([1]);
      expect(designPose(30).associatedObs[0]).toMatchObject({ id: 2, pose: 30 });
      expect(pose(30)).toBeUndefined();
      expect(store.getState().selectionReducers.isObservationDialogOpen).toBe(true);
    });

    it.each(['Set main observation', 'new pose from selection', 'move selection to design destination'])(
      'retains both design poses and the open dialog when Django rejects %s',
      async label => {
        expect.hasAssertions();
        const { store, designPose, toast } = openDialog('rhs');
        api.mockRejectedValueOnce({ response: { data: { site_observations: ['Rejected'] } } });
        fireEvent.click(screen.getByText(label));
        await waitFor(() =>
          expect(toast.toastError).toHaveBeenCalledWith('All observations of the pose:\nRejected\n', {
            autoHideDuration: 600000
          })
        );
        expect(designPose(10)).toMatchObject({ site_observations: [1, 2], main_site_observation: 1 });
        expect(designPose(20).site_observations).toStrictEqual([3]);
        expect(store.getState().apiReducers.all_mol_lists[1].pose).toBe(10);
        expect(store.getState().selectionReducers.isObservationDialogOpen).toBe(true);
      }
    );

    it('disables editing when a design has an unresolved pose', () => {
      expect.hasAssertions();
      openDialog('rhs', { poseLinks: { 2: 999 } });
      expect(screen.getByRole('button', { name: 'Set main observation' })).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Manage poses' })).toBeDisabled();
      expect(writes()).toStrictEqual([]);
    });

    it('requires a selection and protects a grouped main and a singleton from invalid moves', () => {
      expect.hasAssertions();
      openDialog('rhs', { selectedIds: [] });
      expect(screen.getByRole('button', { name: 'Set main observation' })).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Manage poses' })).toBeDisabled();
      cleanup();
      const grouped = openDialog('rhs', { selected: 1 });
      fireEvent.click(screen.getByText('move selection to design destination'));
      expect(grouped.toast.toastWarning).toHaveBeenCalledWith(expect.any(String), { autoHideDuration: 600000 });
      cleanup();
      const singleton = openDialog('rhs', { grouped: false });
      fireEvent.click(screen.getByText('new pose from selection'));
      expect(singleton.toast.toastWarning).toHaveBeenCalledWith(expect.any(String), { autoHideDuration: 600000 });
      expect(writes()).toStrictEqual([]);
    });

    it('keeps the footer hidden when signed out', () => {
      expect.hasAssertions();
      DJANGO_CONTEXT.pk = null;
      openDialog('rhs', { grouped: false });
      expect(screen.queryByText('Set main observation')).toBeNull();
      expect(screen.queryByText('Manage poses')).toBeNull();
      expect(document.getElementById('observations-all-ligands')).toBeInTheDocument();
    });
  });

  describe.each(['lhs', 'rhs'])('%s Observations dialog', owner => {
    it('routes a nested tag edit through its owner and retains the sibling', async () => {
      expect.hasAssertions();
      const { store, pose } = openDialog(owner, { editor: true });
      fireEvent.click(screen.getByText('editable tag'));
      await waitFor(() => expect(writes()).toHaveLength(1));
      const rhsParent = store.getState().apiReducers.rhs_compounds_list.find(p => p.id === 10);
      const edited = owner === 'lhs' ? pose(10) : rhsParent;
      expect(edited.associatedObs.map(obs => obs.tags_set)).toStrictEqual([[81], [81, 83]]);
      const otherParent = owner === 'lhs' ? rhsParent : pose(10);
      expect(otherParent.associatedObs.map(obs => obs.tags_set)).toStrictEqual([[81], [81]]);
      expect(
        store.getState().selectionReducers.observationsForLHSCmp.find(obs => obs.id === 2).tags_set
      ).toStrictEqual([81, 83]);
    });
  });

  it('uses membership for XCA writes when the selected observation has a stale pose link', async () => {
    expect.hasAssertions();
    const { pose, toast } = openDialog('lhs', { poseLinks: { 2: 20 } });
    fireEvent.click(screen.getByText('new XCA'));
    await waitFor(() => expect(toast.toastInfo).toHaveBeenCalledWith(expect.any(String), { autoHideDuration: 5000 }));
    expect(pose(10).associatedObs.map(obs => obs.tags_set)).toStrictEqual([[81], [82]]);
    expect(pose(20).associatedObs.map(obs => obs.tags_set)).toStrictEqual([[81]]);
  });
});
