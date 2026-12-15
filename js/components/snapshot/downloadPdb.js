/**
 * Created by ricGillams on 7/12/2018.
 */
import React, { memo } from 'react';
import { connect, useDispatch, useSelector } from 'react-redux';
import { Button } from '@mui/material';
import { CloudDownload, Loop } from '@mui/icons-material';
import { setDownloadStructuresDialogOpen } from './redux/actions';
import { getTags } from '../preview/tags/api/tagsApi';
import { compareTagsAsc } from '../preview/tags/utils/tagUtils';
import { DJANGO_CONTEXT } from '../../utils/djangoContext';
import { diffBetweenDatesInDays } from '../../utils/common';
import { setDownloadTags } from '../../reducers/api/actions';
import RichTooltip from '../tooltip/RichTooltip';

const DownloadPdb = memo(({ targetOn, targetOnName, key }) => {
  const dispatch = useDispatch();
  const target_on = useSelector(state => state.apiReducers.target_on);

  const openDownloadStructuresDialog = () => {
    getTags(target_on)
      .then(data => {
        const sorted = (Array.isArray(data) ? data : data?.results || []).sort(compareTagsAsc);
        const downloadTags = [];
        sorted.forEach(molTag => {
          if (molTag.additional_info && molTag.additional_info.requestObject && molTag.additional_info.downloadName) {
            if (DJANGO_CONTEXT.pk) {
              if (molTag.user_id === DJANGO_CONTEXT.pk) {
                downloadTags.push(molTag);
              }
            } else {
              const diffInDays = diffBetweenDatesInDays(new Date(molTag.create_date), new Date());
              if (diffInDays <= 5) {
                downloadTags.push(molTag);
              }
            }
          }
        });
        return downloadTags;
      })
      .then(downloadTags => {
        dispatch(setDownloadTags(downloadTags));
        dispatch(setDownloadStructuresDialogOpen(true));
      });
  };

  if (targetOnName === undefined) {
    return (
      <RichTooltip path="downloadStructures">
        <Button key={key} color="primary" disabled startIcon={<Loop />}>
          Loading...
        </Button>
      </RichTooltip>
    );
  } else {
    return (
      <RichTooltip path="downloadStructures">
        <Button
          id="header-download-structure-button"
          key={key}
          color="primary"
          onClick={openDownloadStructuresDialog}
          startIcon={<CloudDownload />}
        >
          Download structures
        </Button>
      </RichTooltip>
    );
  }
});

function mapStateToProps(state) {
  return {
    targetOn: state.apiReducers.target_on,
    targetOnName: state.apiReducers.target_on_name
  };
}

export default connect(mapStateToProps, null)(DownloadPdb);
