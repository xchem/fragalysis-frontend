import React from 'react';
import { Typography } from '../../../ui';
import { makeStyles } from '../../../ui/styles';

export const REVIEW_CARD_WIDTH = 360;
export const REVIEW_CARD_HEIGHT = 540;

const useStyles = makeStyles(theme => ({
  root: {
    width: '100%',
    height: '100%',
    maxWidth: '100%',
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(1),
    minWidth: 0,
    padding: theme.spacing(1),
    border: `1px solid ${theme.palette.background.divider}`,
    backgroundColor: theme.palette.background.paper
  },
  image: {
    position: 'relative',
    flexShrink: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center'
  },
  header: {
    height: 44,
    flexShrink: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    textAlign: 'center',
    overflow: 'hidden'
  },
  actions: {
    position: 'absolute',
    top: 4,
    left: 4,
    zIndex: 1,
    backgroundColor: theme.palette.background.paper
  },
  label: {
    textAlign: 'center',
    fontWeight: 'bold',
    overflowWrap: 'anywhere',
    display: '-webkit-box',
    WebkitLineClamp: 2,
    WebkitBoxOrient: 'vertical',
    overflow: 'hidden'
  },
  details: { flex: '1 1 auto', minHeight: 0, overflow: 'auto' }
}));

export const ReviewCard = ({ label, heading, image, actions, details, position, total, expandedImage = false }) => {
  const classes = useStyles();
  return (
    <article role="listitem" aria-label={label} aria-posinset={position} aria-setsize={total} className={classes.root}>
      <div className={classes.header}>
        <Typography className={classes.label} title={label}>
          {label}
        </Typography>
        {heading}
      </div>
      <div className={classes.image} style={expandedImage ? { flex: '1 1 0', minHeight: 0 } : { height: 180 }}>
        {image}
        {actions && <div className={classes.actions}>{actions}</div>}
      </div>
      <div
        className={classes.details}
        style={expandedImage ? { flex: 'none' } : undefined}
        role="region"
        aria-label={`Review details for ${label}`}
        tabIndex={0}
      >
        {details}
      </div>
    </article>
  );
};
