import { Button, Dialog, DialogActions, DialogContent, DialogTitle, LinearProgress, Typography } from '@mui/material';
import React, { useContext } from 'react';
import { useSelector } from 'react-redux';
import { VIEWER_ENGINE } from '../../config/viewer';
import { VIEWS } from '../../constants/constants';
import { NglContext } from '../nglView/nglProvider';

export const DataDownloadProgressDialog = ({ moorhenError }) => {
  const { getViewerAdapter } = useContext(NglContext);
  const startingMoorhen = VIEWER_ENGINE === 'moorhen' && !getViewerAdapter(VIEWS.MAJOR_VIEW);
  const dataAreDownloading = useSelector(state => state.apiReducers.dataAreDownloading);
  const designsAreDownloading = useSelector(state => state.datasetsReducers.isLoadingMoleculeList);
  const lhsIsFullyRendered = useSelector(state => state.selectionReducers.lhsIsFullyRendered);
  const errorOccuredDuringDownload = useSelector(state => state.apiReducers.errorOccuredDuringDownload);
  const snapshotLoadingInProgress = useSelector(state => state.apiReducers.snapshotLoadingInProgress);
  const isSnapshotRendering = useSelector(state => state.nglReducers.isSnapshotRendering) || false;
  const isNGLQueueEmpty = useSelector(state => state.nglReducers.isNGLQueueEmpty);
  const switchingSnapshotWithinProject = useSelector(state => state.snapshotReducers.switchingSnapshotWithinProject);

  const snapshotRenderInProgress = snapshotLoadingInProgress || (isSnapshotRendering && !isNGLQueueEmpty);
  const shouldShowRenderingDialog =
    !switchingSnapshotWithinProject && (!lhsIsFullyRendered || snapshotRenderInProgress);
  const shouldShowDialog =
    Boolean(moorhenError) || (!errorOccuredDuringDownload && (dataAreDownloading || shouldShowRenderingDialog));
  let title = 'Rendering UI';
  let detail = 'Preparing the Preview interface.';
  if (moorhenError) {
    title = 'Moorhen viewer failed';
    detail = moorhenError.message;
  } else if (dataAreDownloading) {
    title = 'Downloading data';
    detail = startingMoorhen
      ? 'Loading target data and starting Moorhen.'
      : 'Loading target observations, poses and related data.';
  } else if (startingMoorhen) {
    title = 'Starting Moorhen';
    detail = designsAreDownloading ? 'Initializing the 3D viewer and loading design data.' : 'Initializing the 3D viewer.';
  } else if (snapshotLoadingInProgress) {
    title = 'Loading snapshot';
    detail = 'Restoring the saved view.';
  } else if (designsAreDownloading) {
    detail = 'Preparing the Preview interface and loading design data.';
  }

  return (
    <Dialog
      open={shouldShowDialog}
      aria-labelledby="data-download-progress-dialog-title"
      aria-describedby="preview-progress-detail"
    >
      <DialogTitle id="data-download-progress-dialog-title">{title}</DialogTitle>
      <DialogContent>
        <Typography id="preview-progress-detail" role={moorhenError ? 'alert' : 'status'} variant="body1">
          {detail}
        </Typography>
        {!moorhenError && (dataAreDownloading || startingMoorhen) && <LinearProgress />}
      </DialogContent>
      {moorhenError && (
        <DialogActions>
          <Button onClick={() => window.location.reload()}>Reload Preview</Button>
        </DialogActions>
      )}
    </Dialog>
  );
};
