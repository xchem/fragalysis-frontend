import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton } from '@mui/material';
import { Close } from '@mui/icons-material';
import { useDispatch, useSelector } from 'react-redux';
import { setTagToEdit } from '../../../../reducers/selection/actions';
import { DJANGO_CONTEXT } from '../../../../utils/djangoContext';
import RichTooltip from '../../../tooltip/RichTooltip';
import { getEditNewTagCategories, TAG_META_CATEGORIES } from '../utils/tagUtils';
import {
  editRow,
  emptyEntry,
  ENTRY_KEY,
  hasRowChanges,
  indexObservationCompounds,
  savedRows,
  stageEntry,
  validateRow
} from './tagGridDraft';
import { saveTagGridRow } from './saveTagGridRow';
import { TagGridTable } from './tagGridTable';

function requestError(error) {
  const data = error.response?.data;
  if (typeof data === 'string' && data.length < 240 && !data.includes('<')) return data || error.message;
  if (data && typeof data === 'object') {
    return Object.entries(data)
      .map(([field, detail]) => field + ': ' + detail)
      .join(' ');
  }
  return error.message || 'The tag could not be saved.';
}

function TagConfirmation({ title, children, cancelLabel = 'Cancel', confirmLabel, onCancel, onConfirm }) {
  return (
    <Dialog
      open
      role="alertdialog"
      onClose={onCancel}
      aria-labelledby="tag-confirmation-title"
      aria-describedby="tag-confirmation-details"
      maxWidth="xs"
      fullWidth
    >
      <DialogTitle id="tag-confirmation-title">{title}</DialogTitle>
      <DialogContent id="tag-confirmation-details" sx={{ overflowWrap: 'anywhere' }}>
        {children}
      </DialogContent>
      <DialogActions>
        <Button autoFocus onClick={onCancel}>
          {cancelLabel}
        </Button>
        <Button variant="contained" color="error" onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function TagGridDialog({ targetId, metaCategory, setOpenDialog, initialCategoryId }) {
  const dispatch = useDispatch();
  const targetName = useSelector(state => state.apiReducers.target_on_name);
  const tags = useSelector(state => state.apiReducers.tagList);
  const categoryList = useSelector(state => state.apiReducers.categoryList);
  const observations = useSelector(state => state.apiReducers.all_mol_lists);
  const entryIds = useSelector(state => state.selectionReducers.moleculesToEdit);
  const categories = useMemo(() => getEditNewTagCategories(categoryList), [categoryList]);
  const categoriesById = useMemo(() => new Map(categoryList.map(category => [category.id, category])), [categoryList]);
  const compoundsByObservation = useMemo(() => indexObservationCompounds(observations), [observations]);
  const persisted = useMemo(() => savedRows(tags, categoriesById, metaCategory), [tags, categoriesById, metaCategory]);

  const initialCategory = categories.find(category => category.id === initialCategoryId);
  const [entry, setEntry] = useState(() => emptyEntry(metaCategory, initialCategory));
  const [drafts, setDrafts] = useState(new Map());
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmation, setConfirmation] = useState(null);
  const saving = useRef(false);
  const nextId = useRef(0);
  const checkpoints = useRef(new Map());
  const paper = useRef(null);
  const rows = useMemo(() => {
    const byKey = new Map(persisted.map(row => [row.key, row]));
    for (const [key, draft] of drafts) byKey.set(key, draft);
    return [...byKey.values()];
  }, [persisted, drafts]);
  const pendingCount = drafts.size + Number(hasRowChanges(entry));
  const dirty = pendingCount > 0;

  const updateDraft = useCallback((key, draft) => {
    setDrafts(previous => {
      const updated = new Map(previous);
      if (draft && hasRowChanges(draft)) updated.set(key, draft);
      else updated.delete(key);
      return updated;
    });
  }, []);

  const clearRowError = useCallback(key => {
    setErrors(previous => {
      if (!previous[key]) return previous;
      const updated = { ...previous };
      delete updated[key];
      return updated;
    });
    setStatus('');
  }, []);

  const edit = useCallback(
    (row, changes) => {
      const draft = editRow(row, changes);
      if (row.key === ENTRY_KEY) setEntry(draft);
      else updateDraft(row.key, draft);
      clearRowError(row.key);
    },
    [clearRowError, updateDraft]
  );

  const toggleDelete = useCallback(
    row => {
      if (row.base.id == null) checkpoints.current.delete(row.key);
      updateDraft(row.key, row.base.id == null ? null : { ...row, deleted: !row.deleted });
      clearRowError(row.key);
    },
    [clearRowError, updateDraft]
  );

  function takeEntry() {
    nextId.current += 1;
    const staged = stageEntry(entry, 'new-' + nextId.current, entryIds);
    updateDraft(staged.key, staged);
    setEntry(emptyEntry(metaCategory, initialCategory));
    clearRowError(ENTRY_KEY);
    return staged;
  }

  function showErrors(problems) {
    setErrors(problems);
    setStatus('Check the highlighted fields.');
    requestAnimationFrame(() => paper.current?.querySelector('[aria-invalid="true"]')?.focus());
  }

  function add() {
    const problem = validateRow(entry, categories);
    if (Object.keys(problem).length) return showErrors({ ...errors, [ENTRY_KEY]: problem });
    takeEntry();
    paper.current?.querySelector('tfoot input')?.focus();
  }

  function closeEditor() {
    dispatch(setTagToEdit(null));
    setOpenDialog(false);
  }

  function requestClose() {
    if (saving.current || confirmation) return;
    if (dirty) return setConfirmation({ type: 'discard' });
    closeEditor();
  }

  function dismissConfirmation() {
    setConfirmation(null);
  }

  async function save(deletionsConfirmed = false) {
    if (deletionsConfirmed) dismissConfirmation();
    if (saving.current || !dirty || !DJANGO_CONTEXT.pk) return;
    const work = [...drafts.values()];
    const includeEntry = hasRowChanges(entry);
    const problems = {};
    for (const row of includeEntry ? [...work, entry] : work) {
      const invalid = validateRow(row, categories);
      if (Object.keys(invalid).length) problems[row.key] = invalid;
    }
    if (Object.keys(problems).length) return showErrors(problems);
    if (!deletionsConfirmed) {
      const deletions = work.filter(row => row.deleted);
      if (deletions.length) return setConfirmation({ type: 'delete', deletions });
    }

    saving.current = true;
    setBusy(true);
    setErrors({});
    if (includeEntry) work.push(takeEntry());
    setStatus('Saving changes…');
    const failures = {};
    const deselected = [];
    try {
      for (const row of work) {
        const progress = checkpoints.current.get(row.key) || {};
        checkpoints.current.set(row.key, progress);
        try {
          const hidden = await dispatch(saveTagGridRow(row, { id: targetId, name: targetName }, progress));
          if (hidden) deselected.push(row.changes.tag || row.base.tag);
          updateDraft(row.key, null);
          checkpoints.current.delete(row.key);
        } catch (error) {
          failures[row.key] = { request: requestError(error) };
        }
      }
      const failedCount = Object.keys(failures).length;
      const result = failedCount
        ? work.length - failedCount + ' saved. ' + failedCount + ' failed. Review the rows and retry.'
        : 'Changes saved.';
      setErrors(failures);
      setStatus(result + (deselected.length ? ' Hidden tags deselected: ' + deselected.join(', ') + '.' : ''));
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      fullWidth
      maxWidth="lg"
      aria-labelledby="edit-tags-title"
      onClose={requestClose}
      slotProps={{
        paper: { ref: paper, sx: { maxHeight: '85vh' } },
        transition: { onEntered: () => initialCategory && paper.current?.querySelector('tfoot input')?.focus() }
      }}
    >
      <DialogTitle
        component="div"
        id="edit-tags-title"
        sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', py: 1 }}
      >
        Edit tags · {metaCategory === TAG_META_CATEGORIES.RHS ? 'Designs' : 'Hits'}
        <RichTooltip path="close">
          <IconButton aria-label="Close tag editor" onClick={requestClose} disabled={busy}>
            <Close />
          </IconButton>
        </RichTooltip>
      </DialogTitle>
      <TagGridTable
        rows={rows}
        entry={entry}
        entryIds={entryIds}
        categories={categories}
        categoriesById={categoriesById}
        compoundsByObservation={compoundsByObservation}
        errors={errors}
        busy={busy}
        checkpoints={checkpoints.current}
        edit={edit}
        toggleDelete={toggleDelete}
        add={add}
      />
      <DialogActions sx={{ flexWrap: 'wrap', px: 2, py: 1 }}>
        <span role="status" style={{ marginRight: 'auto' }}>
          {status || (dirty && `${pendingCount} unsaved ${pendingCount === 1 ? 'tag' : 'tags'}`)}
        </span>
        <Button onClick={requestClose} disabled={busy}>
          Cancel
        </Button>
        <Button variant="contained" color="primary" onClick={() => save()} disabled={!dirty || busy}>
          Save
        </Button>
      </DialogActions>
      {confirmation?.type === 'discard' && (
        <TagConfirmation
          title="Discard unsaved tag changes?"
          cancelLabel="Keep editing"
          confirmLabel="Discard"
          onCancel={dismissConfirmation}
          onConfirm={closeEditor}
        >
          Changes to {pendingCount} {pendingCount === 1 ? 'tag' : 'tags'} will be lost.
        </TagConfirmation>
      )}
      {confirmation?.type === 'delete' && (
        <TagConfirmation
          title={
            confirmation.deletions.length === 1 ? 'Delete this tag?' : `Delete ${confirmation.deletions.length} tags?`
          }
          confirmLabel={pendingCount > confirmation.deletions.length ? 'Delete and save' : 'Delete'}
          onCancel={dismissConfirmation}
          onConfirm={() => save(true)}
        >
          <ul style={{ margin: 0, paddingLeft: 16 }}>
            {confirmation.deletions.map(row => (
              <li key={row.key}>{row.base.tag}</li>
            ))}
          </ul>
        </TagConfirmation>
      )}
    </Dialog>
  );
}

export function EditTagsModal({ open, metaCategory, setOpenDialog, initialCategoryId }) {
  const targetId = useSelector(state => state.apiReducers.target_on);
  const side = metaCategory || TAG_META_CATEGORIES.LHS;
  return open && DJANGO_CONTEXT.pk ? (
    <TagGridDialog
      key={targetId + '-' + side}
      targetId={targetId}
      metaCategory={side}
      setOpenDialog={setOpenDialog}
      initialCategoryId={initialCategoryId}
    />
  ) : null;
}
