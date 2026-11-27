import React, { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Button, CircularProgress, GridLegacy as Grid, Popover } from '@mui/material';
import classNames from 'classnames';
import {
  addDensity,
  addVector,
  getDensityMapData,
  removeDensity,
  removeVector,
  withDisabledMoleculeNglControlButton
} from '../../../redux/dispatchActions';
import { getCurrentTarget } from '../../../../../../reducers/api/selectors';
import { DENSITY_MAP_TYPES, MAP_RENDERING_MODES } from '../../../utils/constants';
import DensityButtonPopover from './DensityButtonPopover';
import RichTooltip from '../../../../../tooltip/RichTooltip';
import { isAnyInspirationTurnedOn } from '../../../../../datasets/redux/selectors';
import {
  setIsObsInspirationDialogOpen,
  setObsInspirationDialogObsIds,
  setObsInspirationDialogPoseId
} from '../../../../../../reducers/selection/actions';
import { isCompoundFromVectorSelector } from '../../../../compounds/redux/dispatchActions';
import { getDefaultComputedInspirations } from '../../../utils/computedInspirations';

export const DensityControl = ({
  index,
  currentID,
  classes,
  mainObservation,
  observations,
  rowSelection,
  stage,
  colourToggle,
  disableMoleculeNglControlButtons,
  poseTransferResetKey
}) => {
  const dispatch = useDispatch();
  const [densityPopoverAnchor, setDensityPopoverAnchor] = useState(null);
  const [densityPopoverOpen, setDensityPopoverOpen] = useState(false);
  const [densityTooltipOpen, setDensityTooltipOpen] = useState(false);
  const [hasMap, setHasMap] = useState(false);
  const isDensityOn = rowSelection.densities.length > 0;
  const activeTarget = useSelector(state => getCurrentTarget(state));
  const defaultMapType = activeTarget?.settings?.electron_density_map_type || DENSITY_MAP_TYPES.EVENT;
  const defaultMapRendering = activeTarget?.settings?.electron_density_rendering_mode || MAP_RENDERING_MODES.WIREFRAME;
  const isWireframeStyle = defaultMapRendering === MAP_RENDERING_MODES.WIREFRAME;

  const handleDensityPopoverClose = () => {
    setDensityPopoverOpen(false);
    setDensityPopoverAnchor(null);
  };

  const handleTooltipOpen = () => {
    if (!densityPopoverOpen) {
      setDensityTooltipOpen(true);
    }
  };

  const handleTooltipClose = () => {
    setDensityTooltipOpen(false);
  };

  const handleDensityButtonContextMenu = event => {
    event.preventDefault();

    setDensityTooltipOpen(false);

    setDensityPopoverAnchor(event.currentTarget);
    setDensityPopoverOpen(true);
  };

  useEffect(() => {
    for (let i = 0; i < observations.length; i++) {
      const obs = observations[i];
      if (
        (obs?.proteinData?.diff_info || obs?.proteinData?.sigmaa_info || obs?.proteinData?.event_info) &&
        (!obs?.proteinData?.diff_info.endsWith('None') ||
          !obs?.proteinData?.sigmaa_info.endsWith('None') ||
          !obs?.proteinData?.event_info.endsWith('None'))
      ) {
        setHasMap(true);
        break;
      }
    }
  }, [observations]);

  useEffect(() => {
    if (poseTransferResetKey) {
      setDensityPopoverOpen(false);
      setDensityPopoverAnchor(null);
      setDensityTooltipOpen(false);
    }
  }, [poseTransferResetKey]);

  const removeSelectedDensity = () => {
    observations.forEach(obs => dispatch(removeDensity(stage, obs, colourToggle, isWireframeStyle)));
  };

  const addNewDensity = async densityObject => {
    dispatch(
      withDisabledMoleculeNglControlButton(currentID, 'ligand', async () => {
        await dispatch(
          withDisabledMoleculeNglControlButton(currentID, 'density', async () => {
            await dispatch(addDensity(mainObservation, densityObject));
          })
        );
      })
    );
  };

  const [loadingDensity, setLoadingDensity] = useState(false);

  const isDensityAvailable = url => {
    if (!url || url.endsWith('None')) {
      return false;
    }
    return true;
  };

  const onDensity = () => {
    setLoadingDensity(true);
    if (!isDensityOn) {
      const firstObs = mainObservation;
      dispatch(getDensityMapData(firstObs)).then(r => {
        if (r) {
          const densityObject = {};
          densityObject.id = firstObs.id;
          densityObject.isWireframeStyle = isWireframeStyle;
          densityObject.color = colourToggle;
          densityObject.contour_event = 1.0;
          densityObject.contour_2FoFc = 1.2;
          densityObject.contour_FoFc = 3.0;
          if (defaultMapType === DENSITY_MAP_TYPES.EVENT) {
            //this is ugly but more "elegant/clever" way is to unreadable
            if (isDensityAvailable(firstObs?.proteinData?.event_info)) {
              densityObject.render_event = true;
            } else if (isDensityAvailable(firstObs?.proteinData?.sigmaa_info)) {
              densityObject.render_2FoFc = true;
            } else if (isDensityAvailable(firstObs?.proteinData?.diff_info)) {
              densityObject.render_FoFc = true;
            }
          } else if (defaultMapType === DENSITY_MAP_TYPES._2FoFc) {
            if (isDensityAvailable(firstObs?.proteinData?.sigmaa_info)) {
              densityObject.render_2FoFc = true;
            } else if (isDensityAvailable(firstObs?.proteinData?.event_info)) {
              densityObject.render_event = true;
            } else if (isDensityAvailable(firstObs?.proteinData?.diff_info)) {
              densityObject.render_FoFc = true;
            }
          } else if (defaultMapType === DENSITY_MAP_TYPES.FoFC) {
            if (isDensityAvailable(firstObs?.proteinData?.diff_info)) {
              densityObject.render_FoFc = true;
            } else if (isDensityAvailable(firstObs?.proteinData?.event_info)) {
              densityObject.render_event = true;
            } else if (isDensityAvailable(firstObs?.proteinData?.sigmaa_info)) {
              densityObject.render_2FoFc = true;
            }
          } else {
            //unknown type so defaulting first available
            if (isDensityAvailable(firstObs?.proteinData?.event_info)) {
              densityObject.render_event = true;
            } else if (isDensityAvailable(firstObs?.proteinData?.sigmaa_info)) {
              densityObject.render_2FoFc = true;
            } else if (isDensityAvailable(firstObs?.proteinData?.diff_info)) {
              densityObject.render_FoFc = true;
            }
          }
          addNewDensity(densityObject);
        }
      });
    } else {
      removeSelectedDensity();
    }
    setLoadingDensity(false);
  };

  return (
    <RichTooltip
      path="electronDensity"
      open={densityTooltipOpen}
      onOpen={handleTooltipOpen}
      onClose={handleTooltipClose}
      disableHoverListener={densityPopoverOpen}
      disableFocusListener={densityPopoverOpen}
      disableTouchListener={densityPopoverOpen}
    >
      <Grid item>
        <Button
          id={'detail-view-electron-density-' + index}
          variant="outlined"
          className={classNames(classes.contColButton, {
            [classes.contColButtonSelected]: isDensityOn
          })}
          onClick={onDensity}
          onContextMenu={handleDensityButtonContextMenu}
          disabled={!hasMap || disableMoleculeNglControlButtons.density}
        >
          D
          {loadingDensity && (
            <CircularProgress
              className={classNames(classes.buttonLoadingOverlay, {
                [classes.buttonSelectedLoadingOverlay]: isDensityOn
              })}
            />
          )}
        </Button>

        <Popover
          open={densityPopoverOpen}
          anchorEl={densityPopoverAnchor}
          onClose={handleDensityPopoverClose}
          anchorOrigin={{ vertical: 'center', horizontal: 'right' }}
          transformOrigin={{ vertical: 'center', horizontal: 'left' }}
        >
          <DensityButtonPopover mol={mainObservation} />
        </Popover>
      </Grid>
    </RichTooltip>
  );
};

export const VectorControl = ({
  index,
  currentID,
  classes,
  mainObservation,
  rowSelection,
  stage,
  disableMoleculeNglControlButtons
}) => {
  const dispatch = useDispatch();
  const isVectorOn = rowSelection.vectors.length > 0;

  const removeSelectedVector = () => {
    const selectedObs = rowSelection.vectors;
    for (const obs of selectedObs) {
      dispatch(removeVector(stage, obs));
    }
  };

  const addNewVector = () => {
    dispatch(
      withDisabledMoleculeNglControlButton(currentID, 'vector', async () => {
        const firstObs = mainObservation;
        if (firstObs) {
          await dispatch(addVector(stage, firstObs));
        }
      })
    );
  };

  const [loadingVector, setLoadingVector] = useState(false);

  const onVector = () => {
    setLoadingVector(true);
    if (isVectorOn === false) {
      addNewVector();
    } else {
      removeSelectedVector();
    }
    setLoadingVector(false);
  };

  return (
    <RichTooltip path="vectors">
      <Grid item>
        <Button
          id={'detail-view-vectors-' + index}
          variant="outlined"
          className={classNames(classes.contColButton, {
            [classes.contColButtonSelected]: isVectorOn
          })}
          onClick={onVector}
          disabled={disableMoleculeNglControlButtons.vector}
        >
          V
          {loadingVector && (
            <CircularProgress
              className={classNames(classes.buttonLoadingOverlay, {
                [classes.buttonSelectedLoadingOverlay]: isVectorOn
              })}
            />
          )}
        </Button>
      </Grid>
    </RichTooltip>
  );
};

export const ComputedInspirationsControl = ({
  data,
  observations,
  currentID,
  classes,
  handleRef,
  getComputedInspirations = getDefaultComputedInspirations
}) => {
  const dispatch = useDispatch();
  const [loadingInspiration, setLoadingInspiration] = useState(false);
  const computedInspirations = useMemo(() => getComputedInspirations({ data, observations }), [
    data,
    getComputedInspirations,
    observations
  ]);
  const isAnyInspirationOn = useSelector(state => isAnyInspirationTurnedOn(state, computedInspirations));
  const isDialogOpenForRow = useSelector(
    state =>
      state.selectionReducers.isObsInspirationDialogOpen &&
      state.selectionReducers.obsInspirationDialogPoseId === currentID
  );

  return (
    <RichTooltip path="computedInspirations">
      <Grid item>
        <Button
          variant="outlined"
          className={classNames(classes.contColButton, {
            [classes.contColButtonSelected]: isAnyInspirationOn
          })}
          onClick={() => {
            setLoadingInspiration(true);
            if (!isDialogOpenForRow) {
              handleRef();
              dispatch(setObsInspirationDialogObsIds(computedInspirations));
              dispatch(setObsInspirationDialogPoseId(currentID));
              dispatch(setIsObsInspirationDialogOpen(true));
            } else {
              dispatch(setIsObsInspirationDialogOpen(false));
              dispatch(setObsInspirationDialogPoseId(0));
            }
            setLoadingInspiration(false);
          }}
          disabled={isCompoundFromVectorSelector(data)}
        >
          F
          {loadingInspiration && (
            <CircularProgress
              className={classNames(classes.buttonLoadingOverlay, {
                [classes.buttonSelectedLoadingOverlay]: isAnyInspirationOn
              })}
            />
          )}
        </Button>
      </Grid>
    </RichTooltip>
  );
};
