import { useMemo, useSyncExternalStore } from 'react';
import { useSelector, useStore } from 'react-redux';
import { DJANGO_CONTEXT } from '../../../utils/djangoContext';
import { QUALITY_STATUSES } from '../molecule/moleculeView/qualityStatus/constants';
import { addQualityStatusAction } from '../molecule/moleculeView/qualityStatus/api/apiActions';
import { savePersonalReview } from './reviewCommentApi';

const controllers = new WeakMap();
const grades = [QUALITY_STATUSES.GOOD, QUALITY_STATUSES.MEDIOCRE, QUALITY_STATUSES.BAD];
const legacyGradeOnlyComment = 'None';

export const canGradeReview = () =>
  Boolean(DJANGO_CONTEXT?.pk) && DJANGO_CONTEXT.authenticated !== false && DJANGO_CONTEXT.username !== 'NOT_LOGGED_IN';

const loadingSnapshot = state =>
  Boolean(state.snapshotReducers?.switchingSnapshotWithinProject || state.apiReducers.snapshotLoadingInProgress);

// Replaced shared grades also have main_status=false. A user's entry newer than the
// current shared grade cannot be one of those demotions. Older ambiguous rows stay in History.
const personalGrade = (records, observationId, user) => {
  if (user == null) return undefined;
  const latest = records?.find(
    record =>
      record.site_observation === observationId &&
      (record.main_status === false || (record.main_status === true && record.comment === legacyGradeOnlyComment)) &&
      !record.auto_assigned &&
      String(record.user) === String(user)
  );
  if (!grades.includes(latest?.status)) return undefined;
  // Older clients saved grade-only reviews that export could promote to main.
  if (latest.comment === legacyGradeOnlyComment) return latest.status;
  const shared = records.find(
    record => record.site_observation === observationId && record.main_status === true && !record.auto_assigned
  );
  return !shared || Date.parse(latest.timestamp) > Date.parse(shared.timestamp) ? latest.status : undefined;
};

export const createReviewStatusController = store => {
  const listeners = new Set();
  const pending = new Map();
  const drafts = new Map();
  const getScope = () =>
    JSON.stringify([store.getState().apiReducers.target_on, canGradeReview() ? DJANGO_CONTEXT.pk : null]);
  let scope = getScope();
  let snapshotId = store.getState().projectReducers?.currentSnapshot?.id;
  let switching = false;
  let generation = 0;
  let snapshot = {};
  let unsubscribe;
  const emit = () => listeners.forEach(listener => listener());
  const update = (key, fields) => {
    snapshot = { ...snapshot, [key]: { ...snapshot[key], ...fields } };
    emit();
  };
  const checkContext = () => {
    const state = store.getState();
    const nextScope = getScope();
    const nextSnapshotId = state.projectReducers?.currentSnapshot?.id;
    const loading = loadingSnapshot(state);
    const changed = nextScope !== scope || nextSnapshotId !== snapshotId || (loading && !switching);
    switching = loading;
    if (changed) {
      scope = nextScope;
      snapshotId = nextSnapshotId;
      generation += 1;
      snapshot = Object.fromEntries(drafts.get(scope) || []);
      emit();
    }
  };
  const watch = () => {
    if (!unsubscribe) unsubscribe = store.subscribe(checkContext);
    checkContext();
  };
  const edit = (observationId, fields) => {
    watch();
    if (!canGradeReview() || store.getState().apiReducers.target_on == null || observationId == null) return;
    if (!drafts.has(scope)) drafts.set(scope, new Map());
    const entries = drafts.get(scope);
    const draft = { ...entries.get(observationId), ...fields };
    if (draft.grade || draft.draft) entries.set(observationId, draft);
    else entries.delete(observationId);
    update(observationId, { ...draft, commentError: null, commentSaved: false });
  };
  const saveComment = observationId => {
    watch();
    const state = store.getState();
    const entries = drafts.get(scope);
    const draft = entries?.get(observationId);
    const grade = draft?.grade ?? personalGrade(state.apiReducers.quality_statuses, observationId, DJANGO_CONTEXT.pk);
    if (!canGradeReview() || switching || !grades.includes(grade) || !draft?.draft?.trim())
      return Promise.resolve(false);
    const key = `${scope}:${observationId}`;
    const owner = generation;
    const previous = pending.get(key);
    if (previous?.owner === owner) return previous.promise;
    const user = DJANGO_CONTEXT.pk;
    const current = () => owner === generation && canGradeReview() && user === DJANGO_CONTEXT.pk;
    const promise = Promise.resolve(previous?.promise)
      .then(async () => {
        if (!current()) return false;
        const record = await savePersonalReview(observationId, grade, draft.draft.trim(), user);
        if (!current()) return false;
        if (!store.getState().apiReducers.quality_statuses?.some(entry => entry.id === record.id)) {
          store.dispatch(addQualityStatusAction(record));
        }
        if (entries.get(observationId) === draft) {
          entries.delete(observationId);
          update(observationId, { draft: '', grade: undefined, commentSaved: true });
        }
        return true;
      })
      .catch(error => {
        if (current()) update(observationId, { commentError: error.message || String(error) });
        return false;
      })
      .finally(() => {
        if (pending.get(key)?.promise === promise) pending.delete(key);
        if (current()) update(observationId, { commentPending: false });
      });
    pending.set(key, { owner, promise });
    update(observationId, { commentPending: true, commentError: null, commentSaved: false });
    return promise;
  };
  return {
    setDraft: (id, draft) => {
      watch();
      const selected = drafts.get(scope)?.get(id)?.grade;
      const previous = personalGrade(store.getState().apiReducers.quality_statuses, id, DJANGO_CONTEXT.pk);
      if (!draft && selected === previous) edit(id, { draft, grade: undefined });
      else edit(id, draft && !selected && previous ? { draft, grade: previous } : { draft });
    },
    selectGrade: (id, grade) => {
      if (grades.includes(grade)) edit(id, { grade });
    },
    saveComment,
    getSnapshot: () => snapshot,
    subscribe: listener => {
      listeners.add(listener);
      watch();
      return () => listeners.delete(listener);
    }
  };
};

export const useReviewPersonalGrade = observationId => {
  const store = useStore();
  const switchingSnapshot = useSelector(loadingSnapshot);
  const records = useSelector(state => state.apiReducers.quality_statuses);
  const user = canGradeReview() ? DJANGO_CONTEXT.pk : null;
  const confirmed = useMemo(() => personalGrade(records, observationId, user), [records, observationId, user]);
  const controller = useMemo(() => {
    if (!controllers.has(store)) controllers.set(store, createReviewStatusController(store));
    return controllers.get(store);
  }, [store]);
  const state = useSyncExternalStore(controller.subscribe, () => controller.getSnapshot()[observationId]);
  return {
    ...state,
    selectedGrade: state?.grade ?? confirmed,
    switchingSnapshot,
    selectGrade: grade => controller.selectGrade(observationId, grade),
    setDraft: draft => controller.setDraft(observationId, draft),
    saveComment: () => controller.saveComment(observationId)
  };
};
