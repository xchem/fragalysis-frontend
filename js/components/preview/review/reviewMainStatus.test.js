import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { applyMiddleware, combineReducers, legacy_createStore } from 'redux';
import { thunk } from 'redux-thunk';
import { ThemeProvider } from '../../../ui/styles';
import { getTheme } from '../../../theme';
import { api } from '../../../utils/api';
import { DJANGO_CONTEXT } from '../../../utils/djangoContext';
import apiReducers from '../../../reducers/api/apiReducers';
import { ToastContext } from '../../toast';
import { QualityStatusWrapper } from '../molecule/moleculeView/qualityStatus/QualityStatusWrapper';
import { getQualityStatuses } from '../molecule/moleculeView/qualityStatus/api/api';
import { refreshQualityStatuses } from '../molecule/moleculeView/qualityStatus/api/apiActions';
import { ReviewCard } from './ReviewCard';
import { ReviewStatusControls } from './ReviewStatusControls';
import { ReviewComments } from './ReviewComments';
import { createReviewStatusController } from './reviewMainStatus';

jest.mock('../../../utils/djangoContext', () => ({ DJANGO_CONTEXT: {} }));
jest.mock('../../../utils/api', () => ({ api: jest.fn(), METHOD: { GET: 'GET', POST: 'POST' } }));

const deferred = () => {
  let resolve;
  const promise = new Promise(accept => {
    resolve = accept;
  });
  return { promise, resolve };
};
const record = overrides => ({
  id: 100,
  site_observation: 10,
  user: 7,
  main_status: true,
  status: 'GOOD',
  comment: 'Main status change',
  timestamp: '2026-10-29T10:00:00Z',
  first_name: 'Test',
  last_name: 'User',
  ...overrides
});
const peer = record({ id: 1, main_status: false, status: 'BAD', user: 8, comment: 'Personal review' });
const item = {
  id: '10',
  label: 'v1a',
  observation: { id: 10, cmpd: 600 },
  pose: { id: 99, main_site_observation: 20 }
};
const setup = (statuses = []) => {
  Object.keys(DJANGO_CONTEXT).forEach(key => delete DJANGO_CONTEXT[key]);
  Object.assign(DJANGO_CONTEXT, { pk: 7, authenticated: true, username: 'tester' });
  api.mockReset();
  const actions = [];
  const reducer = combineReducers({
    apiReducers: (state = { ...apiReducers(undefined, {}), target_on: 1, quality_statuses: statuses }, action) =>
      action.type === 'TEST_TARGET'
        ? { ...state, target_on: action.target, quality_statuses: [] }
        : apiReducers(state, action),
    selectionReducers: (state = { fragmentDisplayList: [10], moleculeAllSelection: [20], proteinList: [30] }) => state,
    projectReducers: (state = {}, action) =>
      action.type === 'TEST_SNAPSHOT' ? { currentSnapshot: { id: action.id } } : state
  });
  const store = legacy_createStore(
    reducer,
    applyMiddleware(thunk, () => next => action => {
      actions.push(action);
      return next(action);
    })
  );
  const controller = createReviewStatusController(store);
  const imageToggle = jest.fn();
  const page = open => (
    <Provider store={store}>
      <ThemeProvider theme={getTheme()}>
        <ToastContext.Provider value={{ toastInfo: jest.fn() }}>
          <div aria-label="Navigator summary">
            <QualityStatusWrapper
              data={{ id: 'navigator', main_site_observation: 10 }}
              triggerLabel="Navigator status"
            />
          </div>
          {open && (
            <ReviewCard
              label="v1a"
              image={<button onClick={imageToggle}>Image toggle</button>}
              details={
                <>
                  <ReviewStatusControls item={item} />
                  <ReviewComments item={item} />
                </>
              }
            />
          )}
        </ToastContext.Provider>
      </ThemeProvider>
    </Provider>
  );
  return { store, controller, actions, page, imageToggle };
};

const light = (colour, label = 'v1a') =>
  screen.getByRole('button', { name: `Select ${colour} personal grade for ${label}` });
const editor = () => screen.getByRole('textbox', { name: 'Comments for v1a' });
const saveButton = () => screen.getByRole('button', { name: 'Save comment' });
const personal = overrides =>
  record({
    main_status: false,
    status: 'BAD',
    comment: 'Inspect the density',
    timestamp: '2026-10-29T10:01:00Z',
    ...overrides
  });

describe('personal grades and comments on Review cards', () => {
  it('autosaves the grade with None, then appends the written comment as a second review', async () => {
    expect.hasAssertions();
    const shared = record({ id: 50 });
    const test = setup([peer, shared]);
    const selection = test.store.getState().selectionReducers;
    const view = render(test.page(true));
    expect(light('red')).toHaveAttribute('aria-pressed', 'false');
    expect(light('green')).toHaveAttribute('aria-pressed', 'false');
    expect(saveButton()).toBeDisabled();
    const gradeResponse = deferred();
    api.mockReturnValueOnce(gradeResponse.promise);
    await act(async () => {
      fireEvent.click(light('red'));
      fireEvent.click(light('red'));
    });
    expect(api).toHaveBeenCalledTimes(1);
    expect(api).toHaveBeenCalledWith({
      url: expect.stringMatching(/\/api\/site_observation_quality\/$/),
      method: 'POST',
      data: { site_observation: 10, main_status: false, status: 'BAD', comment: 'None' }
    });
    expect(saveButton()).toBeDisabled();
    fireEvent.change(editor(), { target: { value: '  Inspect the density\nnear sulfur  ' } });
    expect(saveButton()).toBeDisabled();
    const gradeEntry = personal({ id: 99, comment: 'None' });
    await act(async () => gradeResponse.resolve({ data: gradeEntry }));
    fireEvent.blur(editor());
    view.rerender(test.page(false));
    view.rerender(test.page(true));
    expect(editor()).toHaveValue('  Inspect the density\nnear sulfur  ');
    expect(light('red')).toHaveAttribute('aria-pressed', 'true');
    expect(api).toHaveBeenCalledTimes(1);
    const response = deferred();
    api.mockReturnValueOnce(response.promise);
    await act(async () => {
      fireEvent.click(saveButton());
      fireEvent.click(saveButton());
    });
    expect(saveButton()).toBeDisabled();
    expect(api).toHaveBeenCalledTimes(2);
    expect(api).toHaveBeenLastCalledWith({
      url: expect.stringMatching(/\/api\/site_observation_quality\/$/),
      method: 'POST',
      data: { site_observation: 10, main_status: false, status: 'BAD', comment: 'Inspect the density\nnear sulfur' }
    });
    await act(async () => {
      response.resolve({ data: personal({ comment: 'Inspect the density\nnear sulfur' }) });
    });
    expect(editor()).toHaveValue('');
    expect(light('red')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Saved')).toBeInTheDocument();
    expect(
      within(screen.getByRole('group', { name: 'Grades for v1a' }))
        .getAllByRole('button')
        .at(-1)
    ).toBe(screen.getByRole('button', { name: 'Quality status for v1a: GOOD' }));
    expect(screen.getByRole('button', { name: 'Navigator status: GOOD' })).toBeInTheDocument();
    expect(test.store.getState().apiReducers.quality_statuses).toStrictEqual([
      expect.objectContaining(personal({ comment: 'Inspect the density\nnear sulfur' })),
      gradeEntry,
      peer,
      shared
    ]);
    expect(test.store.getState().selectionReducers).toBe(selection);
    expect(test.imageToggle).not.toHaveBeenCalled();
  });

  it('uses only the current user’s latest peer grade and permits a new comment with that grade', async () => {
    expect.hasAssertions();
    const test = setup([
      record({ id: 90, status: 'BAD' }),
      peer,
      personal({ id: 3, status: 'MEDIOCRE' }),
      personal({ id: 2 })
    ]);
    render(test.page(true));
    expect(light('yellow')).toHaveAttribute('aria-pressed', 'true');
    expect(saveButton()).toBeDisabled();
    fireEvent.change(editor(), { target: { value: 'Second look' } });
    api.mockResolvedValueOnce({ data: personal({ status: 'MEDIOCRE', comment: 'Second look' }) });
    await act(async () => {
      fireEvent.click(saveButton());
    });
    expect(api.mock.calls[0][0].data).toStrictEqual({
      site_observation: 10,
      status: 'MEDIOCRE',
      main_status: false,
      comment: 'Second look'
    });
    expect(screen.getByRole('button', { name: 'Quality status for v1a: BAD' })).toBeInTheDocument();
  });

  it('uses the last clicked grade for a later comment even after export promotes it', async () => {
    expect.hasAssertions();
    const { controller, store } = setup();
    const green = personal({ id: 1, status: 'GOOD', comment: 'None' });
    const yellow = personal({ id: 2, status: 'MEDIOCRE', comment: 'None' });
    api.mockResolvedValueOnce({ data: green }).mockResolvedValueOnce({ data: yellow });
    expect(await controller.selectGrade(10, 'GOOD')).toBe(true);
    expect(await controller.selectGrade(10, 'MEDIOCRE')).toBe(true);
    api.mockResolvedValueOnce({ data: { results: [{ ...yellow, main_status: true }, green], next: null } });
    await store.dispatch(refreshQualityStatuses());
    controller.setDraft(10, 'Borderline fit');
    api.mockResolvedValueOnce({ data: { ...yellow, id: 3, comment: 'Borderline fit' } });
    expect(await controller.saveComment(10)).toBe(true);
    const posts = api.mock.calls.map(([request]) => request).filter(request => request.method === 'POST');
    expect(posts.map(({ data }) => [data.status, data.comment, data.main_status])).toStrictEqual([
      ['GOOD', 'None', false],
      ['MEDIOCRE', 'None', false],
      ['MEDIOCRE', 'Borderline fit', false]
    ]);
  });

  it('requires a personal grade even when the observation has a shared grade or another reviewer’s grade', async () => {
    expect.hasAssertions();
    const test = setup([record(), peer, personal({ id: 8, auto_assigned: true })]);
    render(test.page(true));
    fireEvent.change(editor(), { target: { value: 'Needs checking' } });
    expect(saveButton()).toBeDisabled();

    test.controller.setDraft(10, 'Needs checking');

    expect(await test.controller.saveComment(10)).toBe(false);
    expect(api).not.toHaveBeenCalled();
    api.mockResolvedValueOnce({ data: personal({ status: 'GOOD', comment: 'None' }) });
    await act(async () => fireEvent.click(light('green')));
    expect(saveButton()).toBeEnabled();
  });

  it('requires an explicit choice when a former shared row could be mistaken for a personal grade', async () => {
    expect.hasAssertions();
    render(setup([record(), personal({ timestamp: '2026-10-28T10:00:00Z', comment: 'Earlier status' })]).page(true));
    expect(light('red')).toHaveAttribute('aria-pressed', 'false');
    fireEvent.change(editor(), { target: { value: 'New review' } });
    expect(saveButton()).toBeDisabled();
    api.mockResolvedValueOnce({ data: personal({ comment: 'None' }) });
    await act(async () => fireEvent.click(light('red')));
    expect(saveButton()).toBeEnabled();
    expect(api).toHaveBeenCalledTimes(1);
  });

  it('can append a written review on a fresh page after the user’s grade-only review becomes main', async () => {
    expect.hasAssertions();
    const promoted = personal({ id: 45, main_status: true, comment: 'None' });
    const test = setup([promoted]);
    render(test.page(true));
    expect(light('red')).toHaveAttribute('aria-pressed', 'true');
    fireEvent.change(editor(), { target: { value: 'Reviewed after export' } });
    api.mockResolvedValueOnce({ data: personal({ comment: 'Reviewed after export' }) });
    await act(async () => fireEvent.click(saveButton()));
    expect(api.mock.calls[0][0]).toMatchObject({
      method: 'POST',
      data: { site_observation: 10, main_status: false, status: 'BAD', comment: 'Reviewed after export' }
    });
    expect(test.store.getState().apiReducers.quality_statuses).toContain(promoted);
  });

  it.each([{}, { pk: 7, authenticated: false }, { authenticated: true }, { pk: 7, username: 'NOT_LOGGED_IN' }])(
    'keeps personal inputs read-only for unsigned contexts %# and leaves shared history accessible',
    async context => {
      expect.hasAssertions();
      const test = setup([peer]);
      Object.keys(DJANGO_CONTEXT).forEach(key => delete DJANGO_CONTEXT[key]);
      Object.assign(DJANGO_CONTEXT, context);
      render(test.page(true));
      expect(light('red')).toBeDisabled();
      expect(editor()).toBeDisabled();
      expect(saveButton()).toBeDisabled();
      fireEvent.keyDown(screen.getByRole('button', { name: 'Quality status for v1a: NONE' }), { key: 'Enter' });
      expect(screen.getByText('Personal review')).toBeInTheDocument();

      test.controller.selectGrade(10, 'BAD');

      test.controller.setDraft(10, 'Blocked');

      expect(await test.controller.saveComment(10)).toBe(false);
      expect(api).not.toHaveBeenCalled();
    }
  );

  it.each([
    null,
    [],
    personal({ id: 0 }),
    personal({ site_observation: 20 }),
    personal({ user: 8 }),
    personal({ main_status: true }),
    personal({ comment: 'Other' }),
    personal({ status: 'GOOD' }),
    personal({ timestamp: null })
  ])('retains grade and text after mismatched acknowledgement %# and permits retry', async response => {
    expect.hasAssertions();
    const initialGrade = personal({ id: 50, comment: 'None' });
    const test = setup([initialGrade, peer]);

    test.controller.setDraft(10, 'Inspect the density');

    api.mockResolvedValueOnce({ data: response });
    expect(await test.controller.saveComment(10)).toBe(false);
    expect(test.controller.getSnapshot()[10]).toMatchObject({
      draft: 'Inspect the density',
      grade: 'BAD',
      saveError: expect.stringContaining('Check History')
    });
    expect(test.actions).toHaveLength(0);
    api.mockResolvedValueOnce({ data: personal() });
    expect(await test.controller.saveComment(10)).toBe(true);
    expect(test.store.getState().apiReducers.quality_statuses).toStrictEqual([personal(), initialGrade, peer]);
  });

  it('keeps the typed comment and allows a failed grade to be retried', async () => {
    expect.hasAssertions();
    const test = setup();
    render(test.page(true));
    fireEvent.change(editor(), { target: { value: 'Inspect the density' } });
    api.mockRejectedValueOnce({ response: { status: 400 } });
    await act(async () => {
      fireEvent.click(light('red'));
    });
    expect(screen.getByRole('alert')).toHaveTextContent('Your grade and comment are kept.');
    expect(saveButton()).toBeDisabled();
    expect(light('red')).toHaveAttribute('aria-pressed', 'true');
    expect(editor()).toHaveValue('Inspect the density');
    expect(test.store.getState().apiReducers.quality_statuses).toHaveLength(0);
    api.mockResolvedValueOnce({ data: personal({ comment: 'None' }) });
    await act(async () => fireEvent.click(light('red')));
    expect(saveButton()).toBeEnabled();
    expect(editor()).toHaveValue('Inspect the density');
    expect(api.mock.calls.map(([request]) => request.data.comment)).toStrictEqual(['None', 'None']);
  });

  it('deduplicates a pending save while preserving subsequent edits and allowing another observation to save', async () => {
    expect.hasAssertions();
    const { controller, store } = setup([personal({ id: 99, comment: 'None' })]);
    const first = deferred();
    api
      .mockReturnValueOnce(first.promise)
      .mockResolvedValueOnce({ data: personal({ site_observation: 20, id: 101, comment: 'None' }) });
    controller.setDraft(10, 'Inspect the density');
    const writing = controller.saveComment(10);
    controller.setDraft(10, 'Next review');
    expect(controller.saveComment(10)).toBe(writing);
    expect(await controller.selectGrade(20, 'BAD')).toBe(true);
    first.resolve({ data: personal() });
    expect(await writing).toBe(true);
    expect(controller.getSnapshot()[10]).toMatchObject({ grade: 'BAD', draft: 'Next review', saved: null });
    expect(store.getState().apiReducers.quality_statuses).toHaveLength(3);
  });

  it('isolates target and observation drafts across switches, including an obsolete response', async () => {
    expect.hasAssertions();
    const { controller, store } = setup([personal({ id: 99, comment: 'None' })]);
    const first = deferred();
    api.mockReturnValueOnce(first.promise);
    controller.setDraft(10, 'Inspect the density');
    controller.setDraft(20, 'Other observation');
    const old = controller.saveComment(10);
    await Promise.resolve();
    store.dispatch({ type: 'TEST_SNAPSHOT', id: 2 });
    expect(controller.getSnapshot()[10]).toStrictEqual({ grade: 'BAD', draft: 'Inspect the density' });
    store.dispatch({ type: 'TEST_TARGET', target: 2 });
    expect(controller.getSnapshot()).toStrictEqual({});
    controller.setDraft(10, 'Other target');
    first.resolve({ data: personal() });
    expect(await old).toBe(false);
    expect(store.getState().apiReducers.quality_statuses).toHaveLength(0);
    expect(controller.getSnapshot()[10]).toMatchObject({ draft: 'Other target' });
    store.dispatch({ type: 'TEST_TARGET', target: 1 });
    expect(controller.getSnapshot()).toStrictEqual({
      10: { grade: 'BAD', draft: 'Inspect the density' },
      20: { draft: 'Other observation' }
    });
    expect(JSON.stringify(store.getState())).not.toContain('"draft"');
  });

  it('restores the personal grade from later pages of the quality feed after a fresh load', async () => {
    expect.hasAssertions();
    setup();
    api
      .mockResolvedValueOnce({ data: { results: [record({ id: 1 })], next: '/page2' } })
      .mockResolvedValueOnce({ data: { results: [personal({ id: 2 })], next: null } });
    const records = await getQualityStatuses();
    expect(records).toHaveLength(2);
    render(setup(records).page(true));
    expect(light('red')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Quality status for v1a: GOOD' })).toBeInTheDocument();
  });

  it('shows the promoted main status after export even when an older poll finishes last', async () => {
    expect.hasAssertions();
    const shared = record({ id: 50 });
    const review = personal({ id: 51 });
    const test = setup([review, shared]);
    render(test.page(true));
    const poll = deferred();
    api.mockReturnValueOnce(poll.promise).mockResolvedValueOnce({
      data: {
        results: [
          { ...review, main_status: true },
          { ...shared, main_status: false }
        ],
        next: null
      }
    });
    const pending = test.store.dispatch(refreshQualityStatuses());
    await act(async () => {
      await test.store.dispatch(refreshQualityStatuses());
      poll.resolve({ data: { results: [review, shared], next: null } });
      await pending;
    });
    expect(screen.getByRole('button', { name: 'Quality status for v1a: BAD' })).toBeVisible();
  });

  it('reads all history pages on demand and identifies the current shared entry separately from older records', async () => {
    expect.hasAssertions();
    const test = setup();
    render(test.page(true));
    api
      .mockResolvedValueOnce({
        data: { results: [peer, record({ comment: 'Created on load', auto_assigned: true })], next: '/next-page' }
      })
      .mockResolvedValueOnce({
        data: { results: [record({ id: 101, comment: 'Confirmed observation' })], next: null }
      });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Status history for v1a' }));
    });
    const history = within(screen.getByRole('dialog', { name: 'Status history for v1a' }));
    expect(history.getByText('Current shared status')).toBeInTheDocument();
    expect(history.getByText('Confirmed observation')).toBeInTheDocument();
    expect(history.getByText('Personal review')).toBeInTheDocument();
    expect(history.queryByText('Created on load')).not.toBeInTheDocument();
    expect(api.mock.calls.map(([request]) => request.method)).toStrictEqual(['GET', 'GET']);
    expect(api.mock.calls[0][0].url).toContain('site_observation=10');
  });
});
