import React from 'react';
import { Typography } from '../../../ui';
import { makeStyles } from '../../../ui/styles';
import { ReviewInspirations } from './ReviewInspirations';
import { ReviewStatusControls } from './ReviewStatusControls';
import { ReviewScoreRow } from './ReviewScoreRow';
import { ReviewComments } from './ReviewComments';

const useStyles = makeStyles({
  root: { display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 },
  row: { display: 'flex', alignItems: 'center', gap: 12, minHeight: 32 },
  label: { flexShrink: 0, fontWeight: 'bold' }
});

export const ReviewCardDetails = ({ item, scoreDefinitions }) => {
  const classes = useStyles();
  return (
    <div className={classes.root}>
      <ReviewInspirations item={item} />
      <div className={classes.row}>
        <Typography className={classes.label}>Score</Typography>
        <ReviewScoreRow item={item} definitions={scoreDefinitions} />
      </div>
      <div className={classes.row}>
        <Typography className={classes.label}>Your grade</Typography>
        <ReviewStatusControls item={item} />
      </div>
      <ReviewComments item={item} />
    </div>
  );
};
