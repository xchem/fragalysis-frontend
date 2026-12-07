import React, { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField, Typography } from '../../../ui';
import { makeStyles } from '../../../ui/styles';
import { loadReviewHistory } from './reviewCommentApi';
import { canGradeReview, useReviewPersonalGrade } from './reviewMainStatus';

const useStyles = makeStyles(theme => ({
  row: { display: 'flex', alignItems: 'flex-start', gap: 8, minWidth: 0 },
  column: { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', flexShrink: 0 },
  label: { fontWeight: 'bold' },
  link: { minWidth: 0, padding: 0, textDecoration: 'underline', textTransform: 'none' },
  save: { whiteSpace: 'nowrap', minWidth: 0, padding: '2px 6px', textTransform: 'none' },
  feedback: { fontSize: 11 },
  error: { fontSize: 12, color: theme.palette.error.main },
  entry: { marginBottom: 8, overflowWrap: 'anywhere' },
  text: { whiteSpace: 'pre-wrap' }
}));

const HistoryEntry = ({ record }) => {
  const classes = useStyles();
  const name = [record.first_name, record.last_name].filter(Boolean).join(' ') || record.username;
  return (
    <div className={classes.entry}>
      <Typography>
        {[record.status, name || (record.user && `User ${record.user}`), new Date(record.timestamp).toLocaleString()]
          .filter(Boolean)
          .join(' · ')}
      </Typography>
      <Typography className={classes.text}>{record.comment}</Typography>
    </div>
  );
};

const ReviewHistory = ({ item, close }) => {
  const id = item.observation.id;
  const latest = useSelector(
    state => state.apiReducers.quality_statuses?.find(record => record.site_observation === id)?.id
  );
  const [history, setHistory] = useState(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    loadReviewHistory(id, () => active).then(
      records => {
        if (active) setHistory({ records });
      },
      () => {
        if (active) setHistory({ error: true });
      }
    );
    return () => {
      active = false;
    };
  }, [id, latest, attempt]);
  const current = history?.records?.find(record => record.main_status);
  const earlier = history?.records?.filter(record => record !== current);
  return (
    <Dialog open onClose={close} aria-label={`Status history for ${item.label}`} fullWidth maxWidth="xs">
      <DialogTitle>Status history for {item.label}</DialogTitle>
      <DialogContent dividers>
        {!history && <Typography role="status">Loading history…</Typography>}
        {history?.error && (
          <div role="alert">
            Could not load history.{' '}
            <Button
              onClick={() => {
                setHistory(null);
                setAttempt(attempt + 1);
              }}
            >
              Retry
            </Button>
          </div>
        )}
        {history?.records && (
          <>
            <Typography component="h3" sx={{ fontWeight: 'bold' }}>
              Current shared status
            </Typography>
            {current ? <HistoryEntry record={current} /> : <Typography>Ungraded</Typography>}
            {!!earlier.length && (
              <>
                <Typography component="h3" sx={{ fontWeight: 'bold' }}>
                  Other status entries and peer reviews
                </Typography>
                {earlier.map(record => (
                  <HistoryEntry key={record.id} record={record} />
                ))}
              </>
            )}
          </>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={close}>Close</Button>
      </DialogActions>
    </Dialog>
  );
};

export const ReviewComments = ({ item }) => {
  const classes = useStyles();
  const {
    draft = '',
    selectedGrade,
    unconfirmedGrade,
    saving,
    saveError,
    saved,
    setDraft,
    saveComment,
    switchingSnapshot
  } = useReviewPersonalGrade(item.observation.id);
  const target = useSelector(state => state.apiReducers.target_on);
  const snapshotId = useSelector(state => state.projectReducers?.currentSnapshot?.id);
  const scope = `${target}:${snapshotId}:${item.observation.id}`;
  const [historyScope, setHistoryScope] = useState(null);
  const authenticated = canGradeReview();
  const feedback =
    saving === 'grade'
      ? 'Saving grade…'
      : saving
      ? 'Saving…'
      : saveError
      ? 'Not saved'
      : draft
      ? 'Unsaved'
      : saved === 'grade'
      ? 'Grade saved'
      : saved
      ? 'Saved'
      : '';
  return (
    <div>
      <div className={classes.row}>
        <div className={classes.column}>
          <Typography className={classes.label}>Comments</Typography>
          <Button
            size="small"
            className={classes.link}
            aria-label={`Status history for ${item.label}`}
            onClick={() => setHistoryScope(scope)}
          >
            History
          </Button>
        </div>
        <TextField
          multiline
          rows={2}
          fullWidth
          disabled={!authenticated}
          value={draft}
          placeholder={authenticated ? 'Write a comment' : 'Sign in to comment'}
          slotProps={{ htmlInput: { 'aria-label': `Comments for ${item.label}` } }}
          onChange={event => setDraft(event.target.value)}
        />
        <div className={classes.column}>
          <Button
            type="button"
            size="small"
            variant="outlined"
            className={classes.save}
            disabled={
              !authenticated || !selectedGrade || !!unconfirmedGrade || !draft.trim() || !!saving || switchingSnapshot
            }
            onClick={saveComment}
          >
            Save comment
          </Button>
          <span role="status" className={classes.feedback} title={saveError || undefined}>
            {feedback}
          </span>
        </div>
      </div>
      {saveError && (
        <Typography role="alert" className={classes.error}>
          {saveError}
          {unconfirmedGrade && ' Click a grade to retry.'}
        </Typography>
      )}
      {historyScope === scope && <ReviewHistory key={scope} item={item} close={() => setHistoryScope(null)} />}
    </div>
  );
};
