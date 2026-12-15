import React, { useState } from 'react';
import { IconButton } from '../../../ui';
import { Visibility, VisibilityOff } from '@mui/icons-material';
import RichTooltip from '../../tooltip/RichTooltip';
import { TooltipPathProvider } from '../../tooltip/TooltipPathContext';
import { useCardView } from './ReviewCardView';

export function CardInspirationToggle({ item }) {
  const { ligandScene, hiddenInspirationIds, setInspirationVisible } = useCardView();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const id = String(item.id);
  const available = !!ligandScene?.names.has('inspiration-' + id);
  const visible = available && !hiddenInspirationIds?.includes(id);
  const Eye = visible ? Visibility : VisibilityOff;
  const toggle = async () => {
    setBusy(true);
    setError('');
    try {
      await setInspirationVisible(id, !visible);
    } catch (failure) {
      if (!ligandScene.signal.aborted) setError(failure.message || String(failure));
    } finally {
      setBusy(false);
    }
  };
  return (
    <TooltipPathProvider absolute path="fragalysis.preview.review">
      <RichTooltip path={!available ? 'cardLigandUnavailable' : visible ? 'hideCardLigand' : 'showCardLigand'}>
        <span>
          <IconButton
            size="small"
            color={visible ? 'primary' : 'default'}
            aria-label={`${visible ? 'Hide' : 'Show'} ${item.label} in this 3D card`}
            aria-pressed={visible}
            aria-busy={busy}
            disabled={!available || busy}
            sx={{ padding: 0.25 }}
            onClick={toggle}
          >
            <Eye sx={{ fontSize: 18 }} />
          </IconButton>
          {error && (
            <span role="alert" title={error}>
              Toggle failed
            </span>
          )}
        </span>
      </RichTooltip>
    </TooltipPathProvider>
  );
}
