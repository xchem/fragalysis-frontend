import React, { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { saveAs } from 'file-saver';
import { Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Typography } from '../../../ui';
import { makeStyles } from '../../../ui/styles';
import { api, METHOD } from '../../../utils/api';
import { base_url } from '../../routes/constants';
import RichTooltip from '../../tooltip/RichTooltip';
import { TooltipPathProvider } from '../../tooltip/TooltipPathContext';
import { canGradeReview } from './reviewMainStatus';

const destinations = [
  {
    id: 'sdf',
    label: 'Download SDF file',
    description:
      'Download the designs with their saved statuses and comments. Exporting makes each reviewed design’s latest quality status its main status.'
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

export const ReviewExportAction = ({ targetId, designCount, onExported }) => {
  const classes = useStyles();
  const [open, setOpen] = useState(false);
  const [sdfSelected, setSdfSelected] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');
  const request = useRef(null);
  useEffect(() => () => request.current?.cancel(), []);
  const authenticated = canGradeReview();
  const close = () => {
    request.current?.cancel();
    request.current = null;
    setOpen(false);
    setDownloading(false);
    setSdfSelected(false);
    setError('');
  };
  const download = async () => {
    if (!canGradeReview() || !targetId || !sdfSelected || request.current) return;
    const source = axios.CancelToken.source();
    request.current = source;
    setDownloading(true);
    setError('');
    try {
      const { data, headers } = await api({
        url: `${base_url}/api/design-review-export/`,
        method: METHOD.POST,
        data: { target_id: targetId },
        responseType: 'blob',
        cancelToken: source.token
      });
      if (source.token.reason || !canGradeReview()) return;
      if (/^(text\/html|application\/json)\b/i.test(data.type)) throw new Error('Expected an SDF attachment.');
      onExported?.();
      const filename = headers['content-disposition']?.match(/\bfilename="([^"]+)"/i)?.[1];
      saveAs(data, filename || `design-review-${targetId}.sdf`);
      close();
    } catch (failure) {
      if (!source.token.reason) {
        const status = failure.response?.status;
        setError(
          status === 401 || status === 403
            ? 'Sign in with permission to export this target.'
            : 'Unable to download the SDF file. Please try again.'
        );
      }
    } finally {
      if (!source.token.reason) {
        request.current = null;
        setDownloading(false);
      }
    }
  };

  return (
    <TooltipPathProvider absolute path="fragalysis.preview.review">
      <div className={classes.footer}>
        <RichTooltip path={authenticated ? 'exportPreview' : 'exportLogin'}>
          <span>
            <Button
              type="button"
              variant="outlined"
              disabled={!authenticated || !targetId}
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
                      disabled={id !== 'sdf' || !authenticated || downloading}
                      checked={id === 'sdf' && sdfSelected}
                      onChange={id === 'sdf' ? event => setSdfSelected(event.target.checked) : undefined}
                      aria-describedby={
                        id === 'sdf'
                          ? 'review-export-sdf-description'
                          : `review-export-${id}-availability review-export-${id}-description`
                      }
                    />
                    {label}
                  </label>
                  {id !== 'sdf' && (
                    <span id={`review-export-${id}-availability`} className={classes.comingSoon}>
                      Coming soon
                    </span>
                  )}
                </div>
                <Typography id={`review-export-${id}-description`} variant="body2">
                  {description}
                </Typography>
              </div>
            ))}
          </div>
          {error && (
            <Typography role="alert" color="error">
              {error}
            </Typography>
          )}
        </DialogContent>
        <DialogActions>
          <Button
            type="button"
            variant="contained"
            disabled={!authenticated || !targetId || !sdfSelected || downloading}
            onClick={download}
          >
            {downloading ? 'Downloading…' : 'Export'}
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
