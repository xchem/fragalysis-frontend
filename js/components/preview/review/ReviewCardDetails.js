import React from 'react';
import { Typography } from '../../../ui';
import { makeStyles } from '../../../ui/styles';
import { ReviewInspirations } from './ReviewInspirations';
import { useCardView } from './ReviewCardView';
import { ReviewStatusControls } from './ReviewStatusControls';
import { ReviewScoreRow } from './ReviewScoreRow';
import { ReviewComments } from './ReviewComments';

const useStyles = makeStyles({
  root: { display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 },
  row: { display: 'flex', alignItems: 'center', gap: 12, minHeight: 32 },
  label: { flexShrink: 0, fontWeight: 'bold' }
});

export const ReviewCardDetails = ({ item, scoreDefinitions, scoreStatus }) => {
  const classes = useStyles();
  const in3D = useCardView()?.in3D;
  return (
    <div className={classes.root} style={in3D ? { gap: 4 } : undefined}>
      <ReviewInspirations item={item} />
      <div className={classes.row}>
        <Typography className={classes.label}>Score</Typography>
        <ReviewScoreRow item={item} definitions={scoreDefinitions} status={scoreStatus} />
      </div>
      <div className={classes.row}>
        <Typography className={classes.label}>Your grade</Typography>
        <ReviewStatusControls item={item} />
      </div>
      <ReviewComments item={item} />
    </div>
  );
};
