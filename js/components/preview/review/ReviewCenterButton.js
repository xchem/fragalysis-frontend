import React, { useContext } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { IconButton } from '../../../ui';
import { MyLocation } from '../../../ui/icons';
import { NglContext } from '../../nglView/nglProvider';
import { VIEWS } from '../../../constants/constants';
import { centerOnLigandByMoleculeID } from '../../../reducers/ngl/dispatchActions';
import RichTooltip from '../../tooltip/RichTooltip';
import { TooltipPathProvider } from '../../tooltip/TooltipPathContext';
import { useReviewLigand } from './ReviewLigandProvider';
import { getReviewLigandName } from './reviewLigandState';

export const ReviewCenterButton = ({ item }) => {
  const dispatch = useDispatch();
  const viewer = useContext(NglContext);
  const stage = viewer?.getViewerAdapter?.(VIEWS.MAJOR_VIEW) || viewer?.getNglView?.(VIEWS.MAJOR_VIEW)?.stage;
  const name = useSelector(state => getReviewLigandName(state, item));
  const { pending = false } = useReviewLigand(item.id);
  return (
    <TooltipPathProvider absolute path="fragalysis.preview.review">
      <RichTooltip path={!stage ? 'viewerUnavailable' : !name || pending ? 'centerUnavailable' : 'centerOn'}>
        <span>
          <IconButton
            size="small"
            aria-label={`Center on ligand for ${item.label}`}
            disabled={!name || !stage || pending}
            sx={{ padding: 0.25 }}
            onClick={() => dispatch(centerOnLigandByMoleculeID(stage, item.observation.id, null, name))}
          >
            <MyLocation sx={{ fontSize: 18 }} />
          </IconButton>
        </span>
      </RichTooltip>
    </TooltipPathProvider>
  );
};
