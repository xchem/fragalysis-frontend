import { useMemo, useSyncExternalStore } from 'react';
import { useSelector, useStore } from 'react-redux';
import { DJANGO_CONTEXT } from '../../../utils/djangoContext';
import { QUALITY_STATUSES } from '../molecule/moleculeView/qualityStatus/constants';
import { addQualityStatusAction } from '../molecule/moleculeView/qualityStatus/api/apiActions';
import { savePersonalReview } from './reviewCommentApi';

const controllers = new WeakMap();
const grades = [QUALITY_STATUSES.GOOD, QUALITY_STATUSES.MEDIOCRE, QUALITY_STATUSES.BAD];
const gradeOnlyComment = 'None';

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
      (record.main_status === false || (record.main_status === true && record.comment === gradeOnlyComment)) &&
      !record.auto_assigned &&
      String(record.user) === String(user)
  );
  if (!grades.includes(latest?.status)) return undefined;
  // Export can promote a grade-only review before the reviewer returns to add text.
  if (latest.comment === gradeOnlyComment) return latest.status;
  const shared = records.find(
    record => record.site_observation === observationId && record.main_status === true && !record.auto_assigned
  );
  return !shared || Date.parse(latest.timestamp) > Date.parse(shared.timestamp) ? latest.status : undefined;
};

// Keep a written draft with its grade. Otherwise prefer the latest server record,
// falling back to the grade chosen here if export has since promoted that record.
const gradeForComment = (draft, confirmed) => (draft?.draft && draft.grade) || confirmed || draft?.grade;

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
  const setDraft = (observationId, text) => {
    watch();
    if (!canGradeReview() || store.getState().apiReducers.target_on == null || observationId == null) return;
    if (!drafts.has(scope)) drafts.set(scope, new Map());
    const entries = drafts.get(scope);
    const confirmed = personalGrade(store.getState().apiReducers.quality_statuses, observationId, DJANGO_CONTEXT.pk);
    const grade = gradeForComment(entries.get(observationId), confirmed);
    const draft = grade ? { draft: text, grade } : { draft: text };
    if (draft.grade || draft.draft) entries.set(observationId, draft);
    else entries.delete(observationId);
    update(observationId, { ...draft, saved: null });
  };
  const saveReview = (observationId, kind, chosenGrade) => {
    watch();
    const state = store.getState();
    if (!canGradeReview() || switching || state.apiReducers.target_on == null || observationId == null)
      return Promise.resolve(false);
    const isGrade = kind === 'grade';
    const user = DJANGO_CONTEXT.pk;
    if (!drafts.has(scope)) drafts.set(scope, new Map());
    const entries = drafts.get(scope);
    const draft = entries.get(observationId);
    const grade = isGrade
      ? chosenGrade
      : gradeForComment(draft, personalGrade(state.apiReducers.quality_statuses, observationId, user));
    const comment = isGrade ? gradeOnlyComment : draft?.draft?.trim();
    if (!grades.includes(grade) || !comment || (!isGrade && snapshot[observationId]?.unconfirmedGrade))
      return Promise.resolve(false);
    const key = `${scope}:${observationId}`;
    const owner = generation;
    const previous = pending.get(key);
    if (previous?.owner === owner)
      return previous.kind === kind && previous.grade === grade ? previous.promise : Promise.resolve(false);
    const current = () => owner === generation && canGradeReview() && user === DJANGO_CONTEXT.pk;
    const promise = Promise.resolve(previous?.promise)
      .then(async () => {
        if (!current()) return false;
        const record = await savePersonalReview(observationId, grade, comment, user);
        if (!current()) return false;
        if (!store.getState().apiReducers.quality_statuses?.some(entry => entry.id === record.id)) {
          store.dispatch(addQualityStatusAction(record));
        }
        if (isGrade) {
          entries.set(observationId, { ...entries.get(observationId), grade });
          update(observationId, { grade, unconfirmedGrade: undefined, saved: kind });
        } else if (entries.get(observationId) === draft) {
          entries.set(observationId, { grade });
          update(observationId, { draft: '', grade, saved: kind });
        }
        return true;
      })
      .catch(error => {
        if (current()) update(observationId, { saveError: error.message || String(error) });
        return false;
      })
      .finally(() => {
        if (pending.get(key)?.promise === promise) pending.delete(key);
        if (current()) update(observationId, { saving: null });
      });
    pending.set(key, { owner, kind, grade, promise });
    update(observationId, { saving: kind, unconfirmedGrade: chosenGrade, saveError: null, saved: null });
    return promise;
  };
  return {
    setDraft,
    selectGrade: (id, grade) => saveReview(id, 'grade', grade),
    saveComment: id => saveReview(id, 'comment'),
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
    selectedGrade: state?.unconfirmedGrade ?? gradeForComment(state, confirmed),
    switchingSnapshot,
    selectGrade: grade => controller.selectGrade(observationId, grade),
    setDraft: draft => controller.setDraft(observationId, draft),
    saveComment: () => controller.saveComment(observationId)
  };
};
