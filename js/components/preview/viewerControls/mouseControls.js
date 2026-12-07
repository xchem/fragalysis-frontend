import React, { memo } from 'react';
import { Drawer } from '../../common/Navigation/Drawer';
import { Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material';
import { makeStyles } from '../../../ui/styles';
import { mouseControlsByViewer } from './mouseControlsByViewer';

const useStyles = makeStyles(theme => ({
  td: {
    borderColor: theme.palette.divider
  }
}));

export const MouseControls = memo(({ viewerEngine, open, onClose }) => {
  const classes = useStyles();

  const controls = mouseControlsByViewer[viewerEngine];
  const title = `Mouse controls (${controls?.name ?? viewerEngine})`;

  return (
    <Drawer title={title} open={open} onClose={onClose}>
      {controls ? (
        <TableContainer sx={{ width: 440, maxWidth: 'calc(100vw - 32px)' }}>
          <Typography variant="body2" paragraph>
            {controls.instructions}
          </Typography>
          <Table size="small" aria-label={title}>
            <TableHead>
              <TableRow>
                <TableCell className={classes.td}>Input</TableCell>
                <TableCell className={classes.td}>Action</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {controls.rows.map(([input, action]) => (
                <TableRow key={input}>
                  <TableCell component="th" scope="row" className={classes.td}>
                    {input}
                  </TableCell>
                  <TableCell className={classes.td}>{action}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      ) : (
        <Typography>Mouse controls have not been documented for this viewer.</Typography>
      )}
    </Drawer>
  );
});
