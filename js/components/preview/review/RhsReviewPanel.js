import React, { useCallback, useContext, useEffect, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Button, CircularProgress, Typography } from '../../../ui';
import { makeStyles } from '../../../ui/styles';
import RichTooltip from '../../tooltip/RichTooltip';
import { TooltipPathProvider } from '../../tooltip/TooltipPathContext';
import { hideInactiveRhsObservations, showAllRhsObservations } from './rhsShowAll';
import { useRhsObservationResult } from './useRhsObservationResult';
import { useRhsReviewData } from './useRhsReviewData';
import { VIEWS } from '../../../constants/constants';
import { NglContext } from '../../nglView/nglProvider';
import { ReviewGrid } from './ReviewGrid';
import { RhsReviewCard } from './ReviewCardView';
import { ReviewInteractionImage } from './ReviewInteractionImage';
import { ReviewContactAnalysis } from '../../../viewer/contacts/reviewContactAnalysis';
import { ReviewCenterButton } from './ReviewCenterButton';
import { ReviewCardDetails } from './ReviewCardDetails';
import { ReviewObservationLink } from './ReviewObservationLink';
import { ReviewGradeFilters } from './ReviewGradeFilters';
import { ReviewExportAction } from './ReviewExportAction';
import { ReviewScoreToolbar } from './ReviewScoreToolbar';
import { MAX_REVIEW_CARD_PERCENT } from '../../../constants/reviewSettings';
import { refreshQualityStatuses } from '../molecule/moleculeView/qualityStatus/api/apiActions';

const renderActions = item => <ReviewCenterButton item={item} />;
const renderHeading = item => <ReviewObservationLink item={item} />;

const useStyles = makeStyles(theme => ({
  actions: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: theme.spacing(1),
    marginBottom: theme.spacing(1),
    flexShrink: 0
  }
}));

export const RhsReviewPanel = () => {
  const classes = useStyles();
  const dispatch = useDispatch();
  const loaded = useSelector(state => state.apiReducers.rhsDataIsLoaded);
  const targetId = useSelector(state => state.apiReducers.target_on);
  const cardSizePercent = useSelector(
    state => state.selectionReducers.review?.cardSizePercent ?? MAX_REVIEW_CARD_PERCENT
  );
  const scope = useSelector(state =>
    JSON.stringify([
      state.apiReducers.target_on,
      state.projectReducers?.currentSnapshot?.id,
      state.selectionReducers.reviewRevision
    ])
  );
  const viewer = useContext(NglContext)?.getViewerAdapter?.(VIEWS.MAJOR_VIEW);
  // Registration also refreshes cards opened while the native runtime was starting.
  const analysis = useMemo(
    () =>
      new ReviewContactAnalysis({
        calculateContacts: input => {
          if (!viewer?.calculateReviewContacts) throw Error('The Moorhen viewer is not ready.');
          return viewer.calculateReviewContacts(input);
        }
      }),
    // Each target or snapshot owns its coordinate requests and cache.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scope, viewer]
  );
  useEffect(() => () => analysis.dispose(), [analysis]);
  const renderImage = useCallback(
    (item, sceneKey) => <ReviewInteractionImage item={item} analysis={analysis} sceneKey={sceneKey} />,
    [analysis]
  );
  const result = useRhsObservationResult();
  const model = useRhsReviewData(result);
  const { items, scoreDefinitions, scoreDataStatus, readyScoreIds } = model;
  const renderDetails = useCallback(
    item => (
      <ReviewCardDetails
        item={item}
        scoreDefinitions={scoreDefinitions}
        scoreStatus={readyScoreIds?.has(item.id) ? 'ready' : scoreDataStatus}
      />
    ),
    [scoreDefinitions, scoreDataStatus, readyScoreIds]
  );
  return (
    <>
      <TooltipPathProvider absolute path="fragalysis.preview.review">
        <div className={classes.actions}>
          <RichTooltip path="showAll">
            <Button variant="outlined" disabled={!loaded} onClick={() => dispatch(showAllRhsObservations())}>
              Show all
            </Button>
          </RichTooltip>
          <RichTooltip path="hideInactive">
            <Button variant="outlined" disabled={!loaded} onClick={() => dispatch(hideInactiveRhsObservations())}>
              Hide all inactive
            </Button>
          </RichTooltip>
          <ReviewGradeFilters disabled={!loaded} />
          <ReviewScoreToolbar
            model={model}
            ordering={result.ordering}
            disabled={!loaded}
            cardSizePercent={cardSizePercent}
          />
        </div>
      </TooltipPathProvider>
      {!loaded ? (
        <CircularProgress size={24} aria-label="Loading designs" />
      ) : !items.length ? (
        <Typography>No designs to review.</Typography>
      ) : (
        <ReviewGrid
          key={'grid-' + scope}
          Card={RhsReviewCard}
          scale={cardSizePercent / 100}
          items={items}
          onVisibleIds={model.prioritizeScores}
          renderHeading={renderHeading}
          renderImage={renderImage}
          renderActions={renderActions}
          renderDetails={renderDetails}
        />
      )}
      <ReviewExportAction
        key={scope}
        targetId={targetId}
        onExported={() => dispatch(refreshQualityStatuses())}
        designCount={loaded ? result.data.observations.length : undefined}
      />
    </>
  );
};
