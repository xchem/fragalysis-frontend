import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '../../../ui/styles';
import { getTheme } from '../../../theme';
import { DJANGO_CONTEXT } from '../../../utils/djangoContext';
import { api } from '../../../utils/api';
import { TooltipProvider } from '../../tooltip/TooltipContext';
import { tootlipProvider } from '../../tooltip/resolver';
import { ReviewExportAction } from './ReviewExportAction';

jest.mock('../../../utils/djangoContext', () => ({ DJANGO_CONTEXT: {} }));
jest.mock('../../../utils/api', () => ({ api: jest.fn(), METHOD: { POST: 'POST' } }));

const setup = context => {
  Object.keys(DJANGO_CONTEXT).forEach(key => delete DJANGO_CONTEXT[key]);
  Object.assign(DJANGO_CONTEXT, context);
  api.mockClear();
  return render(
    <ThemeProvider theme={getTheme()}>
      <TooltipProvider provider={tootlipProvider}>
        <ReviewExportAction designCount={5} />
      </TooltipProvider>
    </ThemeProvider>
  );
};

describe('design review export preview', () => {
  it('explains both unavailable destinations and restores focus on Cancel without a download or submission', async () => {
    expect.hasAssertions();
    setup({ pk: 7, authenticated: true, username: 'tester' });
    const user = userEvent.setup();
    const download = jest.spyOn(HTMLAnchorElement.prototype, 'click');
    const action = screen.getByRole('button', { name: 'Export' });
    expect(action).toBeEnabled();
    await user.click(action);
    const dialog = screen.getByRole('dialog', { name: 'WARNING!' });
    expect(dialog).toHaveAccessibleDescription(
      'Export will include all designs in this target, even those hidden by filters. 5 designs loaded.'
    );
    const sdf = within(dialog).getByRole('checkbox', { name: 'Download SDF file' });
    const push = within(dialog).getByRole('checkbox', { name: 'Push to DesignDB' });
    expect(sdf).toHaveAccessibleDescription(/Coming soon.*original structures/);
    expect(push).toHaveAccessibleDescription(/Coming soon.*latest saved statuses and comments.*higher permissions/);
    for (const option of [sdf, push]) {
      expect(option).toBeDisabled();
      await user.click(option);
      expect(option).not.toBeChecked();
    }
    const confirm = within(dialog).getByRole('button', { name: 'Export' });
    expect(confirm).toBeDisabled();
    fireEvent.click(confirm);
    expect(dialog).toBeVisible();
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(action).toHaveFocus();
    expect(api).not.toHaveBeenCalled();
    expect(download).not.toHaveBeenCalled();
    download.mockRestore();
  });

  it('supports keyboard opening and Escape dismissal without submitting', async () => {
    expect.hasAssertions();
    setup({ pk: 7 });
    const user = userEvent.setup();
    await user.tab();
    await user.keyboard('{Enter}');
    const dialog = screen.getByRole('dialog', { name: 'WARNING!' });
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Export' })).toHaveFocus();
    expect(api).not.toHaveBeenCalled();
  });

  it.each([{}, { pk: 0 }, { pk: 7, authenticated: false }, { pk: 7, username: 'NOT_LOGGED_IN' }])(
    'preserves Django authentication gating for %j',
    context => {
      expect.hasAssertions();
      setup(context);
      const action = screen.getByRole('button', { name: 'Export' });
      expect(action).toBeDisabled();
      fireEvent.click(action);
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(api).not.toHaveBeenCalled();
    }
  );

  it('explains the disabled logged-out action through its tooltip path', async () => {
    expect.hasAssertions();
    setup({ pk: 7, authenticated: false });
    const user = userEvent.setup();
    await user.hover(screen.getByRole('button', { name: 'Export' }).parentElement);
    expect(await screen.findByRole('tooltip', {}, { timeout: 2500 })).toHaveTextContent(
      'Log in to preview export options for this target'
    );
    expect(api).not.toHaveBeenCalled();
  });
});
