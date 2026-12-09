import React, { useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Typography } from '../../../ui';
import { makeStyles } from '../../../ui/styles';
import { reviewScoreDisplayOptions } from './reviewOrdering';
import { getReviewScore, resolveReviewMetricId } from './reviewDataModel';
import { setReviewCardScore } from './reviewScoreSettings';
import RichTooltip from '../../tooltip/RichTooltip';
import { TooltipPathProvider } from '../../tooltip/TooltipPathContext';

export const getHeaderReviewMetric = (options, saved) => resolveReviewMetricId(options, saved) || options[0]?.id || '';
export const formatReviewScore = score =>
  score.available ? String(score.numericModifier != null ? score.rawValue ?? score.value : score.value) : 'Unavailable';
const useStyles = makeStyles({
  root: { display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flex: 1 },
  select: {
    minWidth: 0,
    width: '100%',
    maxWidth: 190,
    font: 'inherit',
    padding: '4px 6px',
    textOverflow: 'ellipsis'
  },
  value: { minWidth: 0, maxWidth: 120, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }
});

export const ReviewScoreRow = ({ item, definitions, status }) => {
  const classes = useStyles();
  const dispatch = useDispatch();
  const header = useSelector(state => state.selectionReducers.review?.scoreDisplay?.headerMetric);
  const savedOverride = useSelector(state => state.selectionReducers.review?.scoreDisplay?.overrides?.[item.id]);
  const options = useMemo(() => reviewScoreDisplayOptions(definitions), [definitions]);
  const override = resolveReviewMetricId(options, savedOverride);
  const selected = override || getHeaderReviewMetric(options, header);
  const metric = options.find(option => option.id === selected);
  const score = metric ? getReviewScore(item, selected) : { available: false, reason: 'metric-unavailable' };
  let text = selected ? formatReviewScore(score) : 'No scores available';
  if (status === 'loading') text = 'Loading scores…';
  if (status === 'error') text = 'Scores could not be loaded';
  return (
    <TooltipPathProvider absolute path="fragalysis.preview.review">
      <div className={classes.root}>
        <RichTooltip path="cardScore">
          <select
            className={classes.select}
            aria-label={`Score for ${item.label}`}
            value={override || ''}
            disabled={!options.length && !override}
            onChange={event => dispatch(setReviewCardScore(item.id, event.target.value))}
          >
            <option value="">Use header score{metric && !override ? `: ${metric.name}` : ''}</option>
            {override && !options.some(option => option.id === override) && (
              <option value={override} disabled>
                Unavailable score
              </option>
            )}
            {options.map(option => (
              <option key={option.id} value={option.id}>
                {option.title}
              </option>
            ))}
          </select>
        </RichTooltip>
        <RichTooltip
          path="scoreValue"
          values={{
            metric: metric?.title || 'Score',
            value: text,
            detail: metric?.description || score.reason || '',
            qualifier: score.numericModifier != null ? 'Qualified measurement' : ''
          }}
        >
          <Typography
            component="output"
            aria-label={`Score value for ${item.label}`}
            className={classes.value}
            color={score.available ? 'textPrimary' : 'textSecondary'}
          >
            {text}
          </Typography>
        </RichTooltip>
      </div>
    </TooltipPathProvider>
  );
};
