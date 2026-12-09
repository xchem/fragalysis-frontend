import React, { useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Button, Checkbox, FormControlLabel, Typography } from '../../../ui';
import { makeStyles } from '../../../ui/styles';
import { reviewScoreDisplayOptions } from './reviewOrdering';
import { getHeaderReviewMetric } from './ReviewScoreRow';
import { setReviewHeaderScore } from './reviewScoreSettings';
import RichTooltip from '../../tooltip/RichTooltip';
import {
  MAX_REVIEW_CARD_PERCENT,
  MIN_REVIEW_CARD_PERCENT,
  REVIEW_CARD_PERCENT_STEP,
  SET_REVIEW_SETTINGS
} from '../../../constants/reviewSettings';

const useStyles = makeStyles({
  field: { display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 },
  select: {
    font: 'inherit',
    padding: '5px 6px',
    maxWidth: 250,
    minWidth: 100,
    textOverflow: 'ellipsis'
  },
  slider: { width: 100, margin: 0 },
  percent: { minWidth: '4ch', fontVariantNumeric: 'tabular-nums' },
  feedback: { display: 'flex', gap: 8, alignItems: 'center' }
});
export const ReviewScoreToolbar = ({ model, ordering, disabled, cardSizePercent }) => {
  const classes = useStyles();
  const dispatch = useDispatch();
  const saved = useSelector(state => state.selectionReducers.review?.scoreDisplay?.headerMetric);
  const metrics = useMemo(() => reviewScoreDisplayOptions(model.scoreDefinitions), [model.scoreDefinitions]);
  const metric = getHeaderReviewMetric(metrics, saved);
  return (
    <>
      <label className={classes.field}>
        Select score
        <RichTooltip path="headerScore">
          <select
            className={classes.select}
            aria-label="Header score"
            value={metric}
            disabled={disabled || !metrics.length}
            onChange={event => dispatch(setReviewHeaderScore(event.target.value))}
          >
            {!metric && (
              <option value="">
                {model.scoreDataStatus === 'loading' ? 'Loading scores…' : 'No scores available'}
              </option>
            )}
            {metric && !metrics.some(option => option.id === metric) && (
              <option value={metric} disabled>
                Unavailable score
              </option>
            )}
            {metrics.map(option => (
              <option key={option.id} value={option.id}>
                {option.title}
              </option>
            ))}
          </select>
        </RichTooltip>
      </label>
      {model.scoreDataStatus === 'loading' && metric && (
        <Typography component="span" variant="body2" role="status" className={classes.feedback}>
          {metrics.length ? 'Downloading more scores…' : 'Downloading scores…'}
        </Typography>
      )}
      {ordering && (
        <>
          <label className={classes.field}>
            Sort by
            <RichTooltip path="sortBy">
              <select
                className={classes.select}
                aria-label="Sort Review by"
                value={ordering.value.sortOption}
                disabled={disabled}
                onChange={event => ordering.onChange({ sortOption: event.target.value })}
              >
                {ordering.options.map(option => (
                  <option key={option.value} value={option.value} disabled={option.disabled}>
                    {option.title}
                  </option>
                ))}
              </select>
            </RichTooltip>
          </label>
          <RichTooltip path={ordering.columnSorting ? 'columnSorting' : 'ascending'}>
            <span>
              <FormControlLabel
                label="Ascending"
                control={
                  <Checkbox
                    size="small"
                    checked={ordering.value.ascending}
                    disabled={disabled || ordering.columnSorting}
                    onChange={event => ordering.onChange({ ascending: event.target.checked })}
                    inputProps={{ 'aria-label': 'Ascending Review order' }}
                  />
                }
              />
            </span>
          </RichTooltip>
        </>
      )}
      <label className={classes.field}>
        Card size
        <RichTooltip path="cardSize">
          <input
            className={classes.slider}
            type="range"
            aria-label="Card size"
            aria-valuetext={`${cardSizePercent}%`}
            min={MIN_REVIEW_CARD_PERCENT}
            max={MAX_REVIEW_CARD_PERCENT}
            step={REVIEW_CARD_PERCENT_STEP}
            value={cardSizePercent}
            onChange={event =>
              dispatch({ type: SET_REVIEW_SETTINGS, settings: { cardSizePercent: event.target.valueAsNumber } })
            }
          />
        </RichTooltip>
        <span className={classes.percent} aria-hidden="true">
          {cardSizePercent}%
        </span>
      </label>
      {model.molecularWeightsPending && <Typography role="status">Calculating molecular weights…</Typography>}
      {model.scoreDataError && (
        <div className={classes.feedback} role="alert">
          <Typography>Scores could not be loaded.</Typography>
          <Button onClick={model.reloadScores}>Retry scores</Button>
        </div>
      )}
    </>
  );
};
