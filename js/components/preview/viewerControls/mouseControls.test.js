import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { getTheme } from '../../../theme';
import { ThemeProvider } from '../../../ui/styles';
import { HeaderProvider } from '../../header/headerContext';
import { MouseControls } from './mouseControls';

const openControls = engine => {
  render(
    <ThemeProvider theme={getTheme()}>
      <HeaderProvider>
        <MouseControls viewerEngine={engine} open onClose={jest.fn()} />
      </HeaderProvider>
    </ThemeProvider>
  );
};

describe('mouse controls for the selected viewer', () => {
  it('shows Moorhen panning and omits the two density gestures', () => {
    expect.hasAssertions();
    openControls('moorhen');
    const table = within(screen.getByRole('table', { name: 'Mouse controls (Moorhen)' }));
    expect(table.getByRole('row', { name: /Middle drag or Alt \+ Shift \+ left drag Pan the view/ })).toBeVisible();
    expect(table.queryByRole('rowheader', { name: 'Ctrl + scroll' })).not.toBeInTheDocument();
    expect(table.queryByRole('rowheader', { name: 'Double-click on density' })).not.toBeInTheDocument();
    expect(table.queryByText('Start or stop spinning')).not.toBeInTheDocument();
  });

  it('shows NGL panning and animation controls', () => {
    expect.hasAssertions();
    openControls('ngl');
    const table = within(screen.getByRole('table', { name: 'Mouse controls (NGL)' }));
    expect(table.getByRole('row', { name: /Right drag or Ctrl \+ left drag Pan the view/ })).toBeVisible();
    expect(table.getByRole('row', { name: 'I Start or stop spinning' })).toBeVisible();
    expect(table.getByRole('rowheader', { name: 'Ctrl + scroll' })).toBeVisible();
    expect(table.queryByText('Open the context menu')).not.toBeInTheDocument();
  });

  it('identifies a viewer whose controls have not been documented', () => {
    expect.hasAssertions();
    openControls('example');
    expect(screen.getByRole('heading', { name: 'Mouse controls (example)' })).toBeVisible();
    expect(screen.getByText('Mouse controls have not been documented for this viewer.')).toBeVisible();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });
});
