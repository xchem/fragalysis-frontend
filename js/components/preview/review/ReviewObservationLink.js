import React, { useState } from 'react';
import { useSelector } from 'react-redux';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from '../../../ui';
import { CopyDataTable } from '../molecule/observationUnifiedView/copyDataTable';
import RichTooltip from '../../tooltip/RichTooltip';
import { TooltipPathProvider } from '../../tooltip/TooltipPathContext';

// Reuse the navigator's property view without acquiring its shared observation-dialog ownership.
export const ReviewObservationLink = ({ item }) => {
  const [open, setOpen] = useState(false);
  const targetName = useSelector(state => state.apiReducers.target_on_name);
  const aliases = useSelector(state => state.apiReducers.target_on_aliases);
  const observation = {
    ...item.observation,
    code: item.observation.code || item.label,
    compound_code: item.compoundCode || item.observation.compound_code || '',
    identifiers: item.observation.identifiers || []
  };
  return (
    <TooltipPathProvider absolute path="fragalysis.preview.review">
      <RichTooltip path="details" values={{ label: `${item.designId || item.label} (${item.label})` }}>
        <Button
          variant="text"
          aria-label={`Details for ${item.label}`}
          sx={{
            padding: 0,
            minWidth: 0,
            maxWidth: '100%',
            textTransform: 'none',
            textDecoration: 'underline',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            display: 'block'
          }}
          onClick={() => setOpen(true)}
        >
          {item.designId || item.label}
        </Button>
      </RichTooltip>
      {open && (
        <Dialog open onClose={() => setOpen(false)} fullWidth>
          <DialogTitle>
            {item.designId || item.label} — {item.label}
          </DialogTitle>
          <DialogContent dividers sx={{ overflowWrap: 'anywhere' }}>
            <TooltipPathProvider absolute path="fragalysis.preview.hitnavigator.pose.copyDataTable">
              <CopyDataTable
                mainObservation={observation}
                target_on_name={targetName}
                data={{ ...observation, smiles: item.smiles || observation.smiles || '' }}
                aliasOrder={[...new Set(aliases || [])]}
              />
            </TooltipPathProvider>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setOpen(false)}>Close details</Button>
          </DialogActions>
        </Dialog>
      )}
    </TooltipPathProvider>
  );
};
