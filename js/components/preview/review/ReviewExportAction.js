import React, { useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Typography } from '../../../ui';
import { makeStyles } from '../../../ui/styles';
import RichTooltip from '../../tooltip/RichTooltip';
import { TooltipPathProvider } from '../../tooltip/TooltipPathContext';
import { canGradeReview } from './reviewMainStatus';

const destinations = [
  {
    id: 'sdf',
    label: 'Download SDF file',
    description: 'Download the original structures with their saved statuses and comments.'
  },
  {
    id: 'design-db',
    label: 'Push to DesignDB',
    description: 'Send the latest saved statuses and comments to DesignDB. Requires higher permissions.'
  }
];

const useStyles = makeStyles(theme => ({
  footer: {
    display: 'flex',
    justifyContent: 'flex-end',
    flex: '0 0 auto',
    marginTop: 'auto',
    paddingTop: theme.spacing(1)
  },
  title: {
    color: theme.palette.error.main,
    fontWeight: 'bold'
  },
  destinations: { display: 'grid', gap: theme.spacing(2), marginTop: theme.spacing(2) },
  option: { display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', gap: theme.spacing(1) },
  label: { display: 'inline-flex', alignItems: 'center', gap: theme.spacing(1), fontWeight: 'bold' },
  comingSoon: { color: theme.palette.text.secondary }
}));

export const ReviewExportAction = ({ designCount }) => {
  const classes = useStyles();
  const [open, setOpen] = useState(false);
  const authenticated = canGradeReview();
  const close = () => setOpen(false);

  return (
    <TooltipPathProvider absolute path="fragalysis.preview.review">
      <div className={classes.footer}>
        <RichTooltip path={authenticated ? 'exportPreview' : 'exportLogin'}>
          <span>
            <Button
              type="button"
              variant="outlined"
              disabled={!authenticated}
              onClick={() => {
                if (canGradeReview()) setOpen(true);
              }}
            >
              Export
            </Button>
          </span>
        </RichTooltip>
      </div>
      <Dialog
        open={open && authenticated}
        onClose={close}
        aria-labelledby="review-export-title"
        aria-describedby="review-export-scope"
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle id="review-export-title" className={classes.title}>
          WARNING!
        </DialogTitle>
        <DialogContent>
          <DialogContentText id="review-export-scope">
            Export will include all designs in this target, even those hidden by filters.
            {designCount != null && (
              <strong>
                {' '}
                {designCount} {designCount === 1 ? 'design' : 'designs'} loaded.
              </strong>
            )}
          </DialogContentText>
          <div role="group" aria-label="Export destinations" className={classes.destinations}>
            {destinations.map(({ id, label, description }) => (
              <div key={id}>
                <div className={classes.option}>
                  <label className={classes.label}>
                    <input
                      type="checkbox"
                      disabled
                      aria-describedby={`review-export-${id}-availability review-export-${id}-description`}
                    />
                    {label}
                  </label>
                  <span id={`review-export-${id}-availability`} className={classes.comingSoon}>
                    Coming soon
                  </span>
                </div>
                <Typography id={`review-export-${id}-description`} variant="body2">
                  {description}
                </Typography>
              </div>
            ))}
          </div>
        </DialogContent>
        <DialogActions>
          <Button type="button" variant="contained" disabled>
            Export
          </Button>
          <RichTooltip path="exportCancel">
            <Button type="button" onClick={close} autoFocus>
              Cancel
            </Button>
          </RichTooltip>
        </DialogActions>
      </Dialog>
    </TooltipPathProvider>
  );
};
