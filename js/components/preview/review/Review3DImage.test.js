import React from 'react';
import fs from 'fs';
import path from 'path';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { applyMiddleware, combineReducers, legacy_createStore } from 'redux';
import { thunk } from 'redux-thunk';
import { selectionReducers } from '../../../reducers/selection/selectionReducers';
import { reloadSelectionReducer } from '../../../reducers/selection/actions';
import { ReviewInteractionImage } from './ReviewInteractionImage';
import { ReviewCardViewProvider, useCardView } from './ReviewCardView';
import { EventMapControl } from './ReviewEventMap';
import { CardInspirationToggle } from './CardInspirationToggle';
import { createReviewCardFrame } from '../../moorhenView/card/createReviewCardFrame';
import { scheduleCardStartup } from './reviewCardScene';

jest.mock('../../moorhenView/card/createReviewCardFrame', () => ({ createReviewCardFrame: jest.fn() }));
jest.mock('../../../utils/djangoContext', () => ({ DJANGO_CONTEXT: {} }));
jest.mock('./ReviewLigandImage', () => ({ ReviewLigandImage: () => 'Structure' }));
jest.mock('../../rdkit/RDKitContext', () => ({ useRDKit: () => ({}) }));

const sdf = fs.readFileSync(path.join(__dirname, '../../../viewer/contacts/fixtures/complex-ligand.sdf'), 'utf8');
const member = (id, coordinates) => ({ id, label: id, observation: { id, ...coordinates } });
const isotope = sdf.replace('M  END', 'M  ISO  1   1  13\nM  END');
const item = {
  ...member('1', { sdf_info: isotope }),
  inspirations: [member('2', { ligand_mol: '/hit.mol' }), member('3', {})],
  missingInspirationIds: ['4']
};
const camera = { origin: [2, 1, 3], quat4: [1, 0, 0, 0], zoom: 2 };
const mappedHits = [
  member('2', { sdf_info: sdf, proteinData: { event_info: '/2.ccp4' } }),
  member('3', { sdf_info: sdf, event_file: '/3.ccp4' }),
  member('4', { sdf_info: sdf, event_file: '/media/None' })
];
function InspirationControls({ card }) {
  const { in3D } = useCardView();
  return (
    in3D &&
    card.inspirations?.map(hit => (
      <React.Fragment key={hit.id}>
        <EventMapControl member={hit} />
        <CardInspirationToggle item={hit} />
      </React.Fragment>
    ))
  );
}
const viewer = () => ({
  loadObject: jest.fn().mockResolvedValue([]),
  removeObjects: jest.fn().mockResolvedValue(undefined),
  setNamedObjectVisibility: jest.fn().mockResolvedValue(undefined),
  getRendererElement: () => ({ width: 342, height: 158, clientWidth: 342, clientHeight: 158 }),
  centerReviewLigands: jest.fn(),
  prepareInitialView: jest.fn(() => true),
  setOrientation: jest.fn(),
  addOrientationChangeHandler: jest.fn(),
  removeOrientationChangeHandler: jest.fn(),
  getRenderedOrientation: () => camera
});

const setup = () => {
  const original = {
    observer: global.IntersectionObserver,
    fetch: global.fetch,
    hash: global.__webpack_hash__,
    base: window.__FRAGALYSIS_BUNDLE_BASE_URL__
  };
  const store = legacy_createStore(
    combineReducers({ selectionReducers, apiReducers: (state = {}) => state }),
    applyMiddleware(thunk)
  );
  const frames = [];
  let notifyVisibility;
  const mount = (card = item) =>
    render(
      <Provider store={store}>
        <ReviewCardViewProvider id={card.id}>
          <ReviewInteractionImage item={card} />
          <InspirationControls card={card} />
        </ReviewCardViewProvider>
      </Provider>
    );
  global.IntersectionObserver = class {
    constructor(notify) {
      notifyVisibility = notify;
    }
    observe() {}
    disconnect() {}
  };
  global.__webpack_hash__ = 'test';
  window.__FRAGALYSIS_BUNDLE_BASE_URL__ = 'http://localhost/bundles/';
  const fetchCoordinates = jest.fn(async () => ({ ok: true, text: async () => sdf }));
  global.fetch = fetchCoordinates;
  createReviewCardFrame.mockImplementation((_node, options) => {
    const close = jest.fn(async () => {});
    frames.push({ ...options, close });
    return close;
  });
  const restore = () => {
    global.IntersectionObserver = original.observer;
    global.fetch = original.fetch;
    global.__webpack_hash__ = original.hash;
    window.__FRAGALYSIS_BUNDLE_BASE_URL__ = original.base;
  };
  return {
    store,
    mount,
    frames,
    fetchCoordinates,
    restore,
    visible: isIntersecting => act(() => notifyVisibility([{ isIntersecting }]))
  };
};
const choose = name => fireEvent.click(screen.getByRole('button', { name }));

describe('3D review image', () => {
  it('uses the explicit mode ahead of a legacy diagram member and fits an invalid saved view', async () => {
    expect.hasAssertions();
    const { mount, frames, visible, store, restore } = setup();
    try {
      store.dispatch(
        reloadSelectionReducer({
          review: {
            diagramMembers: { 1: '2' },
            cardViews: { 1: { mode: '2D', camera: { ...camera, zoom: -3 } } }
          }
        })
      );
      mount();
      expect(screen.getByText('Structure')).toBeVisible();
      choose('3D');
      visible(true);
      const adapter = viewer();
      await act(async () => frames[0].onReady(adapter));
      expect(adapter.centerReviewLigands).toHaveBeenCalledTimes(1);
      expect(adapter.setOrientation).not.toHaveBeenCalled();
      jest.useFakeTimers();
      act(() => {
        adapter.addOrientationChangeHandler.mock.calls[0][0]();
        jest.runOnlyPendingTimers();
      });
      expect(store.getState().selectionReducers.review.cardViews[1].camera).toStrictEqual(camera);
      choose('Interactions');
      expect(screen.getByText('Inspiration · 2')).toBeVisible();
    } finally {
      jest.useRealTimers();
      restore();
    }
  });

  it('fits displayed ligands once, names partial failures and restores the card camera after suspension', async () => {
    expect.hasAssertions();
    const { mount, frames, visible, restore } = setup();
    try {
      const view = mount();
      choose('Interactions');
      choose('Next diagram member');
      choose('3D');
      expect(frames).toHaveLength(0);
      visible(true);
      const first = viewer();
      first.prepareInitialView.mockReturnValueOnce(false);
      await act(async () => frames[0].onReady(first));
      expect(first.prepareInitialView).toHaveBeenCalledTimes(2);
      expect(
        first.loadObject.mock.calls.map(([options]) => [
          options.target.name,
          options.markAsRightSideLigand,
          options.center
        ])
      ).toStrictEqual([
        ['design-1', true, false],
        ['inspiration-2', false, false]
      ]);
      expect(first.centerReviewLigands.mock.calls).toStrictEqual([
        [
          [
            { name: 'design-1', sdf: isotope },
            { name: 'inspiration-2', sdf }
          ]
        ]
      ]);
      expect(screen.getByRole('status')).toHaveTextContent('Unavailable inspirations: 4, 3');
      visible(false);
      expect(frames[0].close).toHaveBeenCalledTimes(1);
      view.unmount();
      mount();
      expect(screen.getByRole('button', { name: '3D', pressed: true })).toBeVisible();
      visible(true);
      const second = viewer();
      await act(async () => frames[1].onReady(second));
      expect(second.setOrientation).toHaveBeenCalledWith(camera);
      expect(second.centerReviewLigands).not.toHaveBeenCalled();
      choose('Interactions');
      expect(screen.getByText('Inspiration · 2')).toBeVisible();
      choose('2D');
      expect(screen.getByText('Structure')).toBeVisible();
    } finally {
      restore();
    }
  });

  it('cancels delayed coordinates without fitting and lets a failed design retry by itself', async () => {
    expect.hasAssertions();
    const { mount, frames, visible, restore, fetchCoordinates } = setup();
    try {
      mount(member('1', { virtual_ligand_mol: '/design.mol' }));
      choose('3D');
      let finish;
      fetchCoordinates.mockImplementationOnce(
        () =>
          new Promise(resolve => {
            finish = resolve;
          })
      );
      visible(true);
      expect(screen.getByRole('status')).toHaveTextContent('Downloading 3D viewer · Downloading ligand coordinates');
      act(() => frames[0].onStarting());
      expect(screen.getByRole('status')).toHaveTextContent('Starting Moorhen · Downloading ligand coordinates');
      const first = viewer();
      let loading;
      act(() => {
        loading = frames[0].onReady(first);
      });
      expect(screen.getByRole('status').textContent).toBe('Downloading ligand coordinates… ');
      choose('2D');
      finish({ ok: true, text: async () => sdf });
      await expect(loading).rejects.toMatchObject({ name: 'AbortError' });
      expect(first.loadObject).not.toHaveBeenCalled();
      expect(first.centerReviewLigands).not.toHaveBeenCalled();
      choose('3D');
      fetchCoordinates.mockResolvedValueOnce({ ok: false, status: 404 });
      visible(true);
      await act(async () => {});
      expect(screen.getByRole('status')).toHaveTextContent('Unable to show design 1');
      expect(frames[1].close).toHaveBeenCalledTimes(1);
      choose('Retry');
      await act(async () => frames[2].onReady(first));
      expect(first.centerReviewLigands).toHaveBeenCalledWith([{ name: 'design-1', sdf }]);
    } finally {
      restore();
    }
  });

  it('immediately reports startup failure and lets the user retry with a fresh frame', async () => {
    expect.hasAssertions();
    const { mount, frames, visible, restore } = setup();
    try {
      mount(member('1', { sdf_info: sdf }));
      choose('3D');
      visible(true);
      await act(async () => frames[0].onStarting());
      expect(screen.getByRole('status')).toHaveTextContent('Starting Moorhen');
      act(() => frames[0].onError(new Error('Coot failed to initialize')));
      expect(screen.getByRole('status')).toHaveTextContent('Coot failed to initialize');
      choose('Retry');
      expect(frames).toHaveLength(2);
      await act(async () => frames[1].onReady(viewer()));
      expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
    } finally {
      restore();
    }
  });

  it('bounds startups, skips withdrawn requests and frees the slot when a card is ready', () => {
    expect.hasAssertions();
    const ready = [];
    const start = () => scheduleCardStartup(done => ready.push(done));
    start();
    start();
    const cancel = start();
    start();
    cancel();
    expect(ready).toHaveLength(2);
    ready[1]();
    expect(ready).toHaveLength(3);
    ready.forEach(done => done());
    expect(ready).toHaveLength(3);
  });

  it('toggles only the card ligand without moving either camera, including after a card remount', async () => {
    expect.hasAssertions();
    const { mount, frames, visible, store, restore } = setup();
    try {
      const a = within(mount().container);
      const b = within(mount({ ...item, id: '7' }).container);
      const start = async (card, index) => {
        fireEvent.click(card.getByRole('button', { name: '3D' }));
        visible(true);
        const adapter = viewer();
        await act(async () => frames[index].onReady(adapter));
        return adapter;
      };
      const one = await start(a, 0);
      const two = await start(b, 1);
      const button = (card, action) => card.getByRole('button', { name: action + ' 2 in this 3D card' });
      expect(within(button(a, 'Hide')).getByTestId('VisibilityIcon')).toBeVisible();
      expect(a.getByRole('button', { name: 'Show 3 in this 3D card' })).toBeDisabled();
      await act(async () => fireEvent.click(button(a, 'Hide')));
      expect(one.setNamedObjectVisibility.mock.calls).toStrictEqual([['inspiration-2', false]]);
      expect(button(a, 'Show')).toHaveAttribute('aria-pressed', 'false');
      expect(within(button(a, 'Show')).getByTestId('VisibilityOffIcon')).toBeVisible();
      expect(button(b, 'Hide')).toHaveAttribute('aria-pressed', 'true');
      expect(two.setNamedObjectVisibility).not.toHaveBeenCalled();
      expect(one.centerReviewLigands).toHaveBeenCalledTimes(1);
      expect(one.setOrientation).not.toHaveBeenCalled();
      expect(one.loadObject).toHaveBeenCalledTimes(2);
      expect(store.getState().selectionReducers.review.cardViews[1].hiddenInspirationIds).toStrictEqual(['2']);
      fireEvent.click(a.getByRole('button', { name: '2D' }));
      const resumed = await start(a, 2);
      expect(resumed.setNamedObjectVisibility).toHaveBeenCalledWith('inspiration-2', false);
      await act(async () => fireEvent.click(button(a, 'Show')));
      expect(resumed.setNamedObjectVisibility).toHaveBeenLastCalledWith('inspiration-2', true);
      expect(button(a, 'Hide')).toHaveAttribute('aria-pressed', 'true');
      expect(resumed.centerReviewLigands).not.toHaveBeenCalled();
      expect(resumed.setOrientation).toHaveBeenCalledTimes(1);
      expect(store.getState().selectionReducers.review.cardViews[1].hiddenInspirationIds).toBeUndefined();
    } finally {
      restore();
    }
  });

  it('loads selected event files only, restores the choices and isolates a shared inspiration on two cards', async () => {
    expect.hasAssertions();
    const { mount, frames, visible, restore } = setup();
    try {
      const first = mount({ ...item, inspirations: mappedHits });
      const second = mount({ ...member('7', { sdf_info: sdf }), inspirations: mappedHits });
      const a = within(first.container);
      const b = within(second.container);
      const box = (card, id) => card.getByRole('checkbox', { name: 'Event map for ' + id });
      const start = async (card, index) => {
        fireEvent.click(card.getByRole('button', { name: '3D' }));
        visible(true);
        const adapter = viewer();
        await act(async () => frames[index].onReady(adapter));
        return adapter;
      };
      const one = await start(a, 0);
      const two = await start(b, 1);
      expect(box(a, '4')).toBeDisabled();
      expect(box(a, '2')).not.toBeChecked();
      const maps = adapter =>
        adapter.loadObject.mock.calls.map(([arg]) => arg).filter(arg => arg.target.OBJECT_TYPE === 'DENSITY');
      expect(maps(one)).toHaveLength(0);
      await act(async () => {
        fireEvent.click(box(a, '2'));
        fireEvent.click(box(a, '3'));
      });
      expect(maps(one).map(arg => arg.target.event_url)).toStrictEqual(['/2.ccp4', '/3.ccp4']);
      expect(maps(one)[0]).toMatchObject({
        center: false,
        target: { render_event: true, isolevel_DENSITY: 1, boxSize_DENSITY: 0 }
      });
      expect(box(b, '2')).not.toBeChecked();
      await act(async () => fireEvent.click(box(b, '2')));
      await act(async () => fireEvent.click(box(a, '2')));
      expect(one.removeObjects).toHaveBeenCalledWith('inspiration-event-2');
      expect(two.removeObjects).not.toHaveBeenCalled();
      expect(box(a, '3')).toBeChecked();
      expect(box(b, '2')).toBeChecked();
      expect(one.centerReviewLigands).toHaveBeenCalledTimes(1);
      expect(one.setOrientation).not.toHaveBeenCalled();
      fireEvent.click(a.getByRole('button', { name: '2D' }));
      const resumed = await start(a, 2);
      expect(maps(resumed).map(arg => arg.target.event_url)).toStrictEqual(['/3.ccp4']);
      expect(resumed.setOrientation).toHaveBeenCalledWith(camera);
    } finally {
      restore();
    }
  });

  it('ignores a superseded contour, retries a failed map alone and cancels an outstanding request on teardown', async () => {
    expect.hasAssertions();
    const { mount, frames, visible, restore } = setup();
    try {
      const view = mount({ ...item, inspirations: mappedHits });
      choose('3D');
      visible(true);
      const adapter = viewer();
      await act(async () => frames[0].onReady(adapter));
      const jobs = [];
      adapter.loadObject.mockImplementation(
        ({ fetchOptions }) =>
          new Promise((resolve, reject) => {
            jobs.push({ resolve, reject, signal: fetchOptions.signal });
          })
      );
      const box = screen.getByRole('checkbox', { name: 'Event map for 2' });
      fireEvent.click(box);
      fireEvent.click(box);
      fireEvent.click(box);
      expect(jobs[0].signal.aborted).toBe(true);
      expect(adapter.removeObjects).toHaveBeenCalledWith('inspiration-event-2');
      await act(async () => jobs[1].reject(new Error('Map unavailable')));
      await act(async () => jobs[0].resolve([]));
      expect(screen.getByRole('button', { name: 'Retry event map for 2' })).toHaveAttribute('title', 'Map unavailable');
      choose('Retry event map for 2');
      expect(jobs).toHaveLength(3);
      expect(screen.queryByRole('button', { name: 'Retry event map for 2' })).not.toBeInTheDocument();
      await act(async () => jobs[2].resolve([]));
      adapter.removeObjects.mockRejectedValueOnce(new Error('Native deletion failed'));
      await act(async () => fireEvent.click(box));
      expect(box).not.toBeChecked();
      expect(screen.getByRole('button', { name: 'Retry event map for 2' })).toHaveAttribute(
        'title',
        'Native deletion failed'
      );
      await act(async () => choose('Retry event map for 2'));
      expect(jobs).toHaveLength(3);
      fireEvent.click(box);
      view.unmount();
      expect(jobs[3].signal.aborted).toBe(true);
      await act(async () => jobs[3].resolve([]));
      expect(frames[0].close).toHaveBeenCalledTimes(1);
      expect(adapter.centerReviewLigands).toHaveBeenCalledTimes(1);
    } finally {
      restore();
    }
  });
});
