import React from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { saveAs } from 'file-saver';
import { ThemeProvider } from '../../../ui/styles';
import { getTheme } from '../../../theme';
import { DJANGO_CONTEXT } from '../../../utils/djangoContext';
import { api } from '../../../utils/api';
import { TooltipProvider } from '../../tooltip/TooltipContext';
import { tootlipProvider } from '../../tooltip/resolver';
import { ReviewExportAction } from './ReviewExportAction';

jest.mock('../../../utils/djangoContext', () => ({ DJANGO_CONTEXT: {} }));
jest.mock('../../../utils/api', () => ({ api: jest.fn(), METHOD: { POST: 'POST' } }));
jest.mock('file-saver', () => ({ saveAs: jest.fn() }));

const setup = (context, targetId = 42, onExported) => {
  Object.keys(DJANGO_CONTEXT).forEach(key => delete DJANGO_CONTEXT[key]);
  Object.assign(DJANGO_CONTEXT, context);
  api.mockReset();
  saveAs.mockClear();
  return render(
    <ThemeProvider theme={getTheme()}>
      <TooltipProvider provider={tootlipProvider}>
        <ReviewExportAction targetId={targetId} designCount={5} onExported={onExported} />
      </TooltipProvider>
    </ThemeProvider>
  );
};

describe('design review export', () => {
  it('enables SDF confirmation on selection and restores focus on Cancel without downloading', async () => {
    expect.hasAssertions();
    setup({ pk: 7, authenticated: true, username: 'tester' });
    const user = userEvent.setup();
    const action = screen.getByRole('button', { name: 'Export' });
    expect(action).toBeEnabled();
    await user.click(action);
    const dialog = screen.getByRole('dialog', { name: 'WARNING!' });
    expect(dialog).toHaveAccessibleDescription(
      'Export will include all designs in this target, even those hidden by filters. 5 designs loaded.'
    );
    const sdf = within(dialog).getByRole('checkbox', { name: 'Download SDF file' });
    const push = within(dialog).getByRole('checkbox', { name: 'Push to DesignDB' });
    expect(sdf).toBeEnabled();
    expect(sdf).toHaveAccessibleDescription(
      /Exporting makes each reviewed design’s latest quality status its main status/
    );
    expect(push).toHaveAccessibleDescription(/Coming soon.*latest saved statuses and comments.*higher permissions/);
    expect(push).toBeDisabled();
    const confirm = within(dialog).getByRole('button', { name: 'Export' });
    expect(confirm).toBeDisabled();
    fireEvent.click(confirm);
    await user.click(sdf);
    expect(confirm).toBeEnabled();
    await user.click(sdf);
    expect(confirm).toBeDisabled();
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(action).toHaveFocus();
    expect(api).not.toHaveBeenCalled();
    expect(saveAs).not.toHaveBeenCalled();
  });

  it('downloads the response bytes with the server filename for the current target', async () => {
    expect.hasAssertions();
    const onExported = jest.fn();
    setup({ pk: 7 }, 123, onExported);
    const data = new Blob(['Mol\n$$$$\n'], { type: 'chemical/x-mdl-sdfile' });
    const response = { data, headers: { 'content-disposition': 'attachment; filename="Target_design_review.sdf"' } };
    api.mockRejectedValueOnce({ response: { status: 403 } }).mockResolvedValueOnce(response);
    const user = userEvent.setup();
    const opener = screen.getByRole('button', { name: 'Export' });
    await user.click(opener);
    const dialog = within(screen.getByRole('dialog'));
    await user.click(dialog.getByRole('checkbox', { name: 'Download SDF file' }));
    await user.click(dialog.getByRole('button', { name: 'Export' }));
    expect(await dialog.findByRole('alert')).toHaveTextContent('permission to export');
    expect(onExported).not.toHaveBeenCalled();
    expect(saveAs).not.toHaveBeenCalled();
    await user.click(dialog.getByRole('button', { name: 'Export' }));
    expect(api).toHaveBeenLastCalledWith({
      url: window.location.origin + '/api/design-review-export/',
      method: 'POST',
      data: { target_id: 123 },
      responseType: 'blob',
      cancelToken: expect.anything()
    });
    expect(saveAs).toHaveBeenCalledTimes(1);
    expect(saveAs).toHaveBeenCalledWith(data, 'Target_design_review.sdf');
    expect(onExported).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(opener).toHaveFocus();
  });

  it.each(['cancel', 'unmount'])('discards a late download after %s', async dismissal => {
    expect.hasAssertions();
    const view = setup({ pk: 7 });
    let finish;
    api.mockImplementationOnce(
      () =>
        new Promise(resolve => {
          finish = resolve;
        })
    );
    fireEvent.click(screen.getByRole('button', { name: 'Export' }));
    const dialog = within(screen.getByRole('dialog'));
    fireEvent.click(dialog.getByRole('checkbox', { name: 'Download SDF file' }));
    fireEvent.click(dialog.getByRole('button', { name: 'Export' }));
    expect(dialog.getByRole('button', { name: 'Downloading…' })).toBeDisabled();
    if (dismissal === 'cancel') fireEvent.click(dialog.getByRole('button', { name: 'Cancel' }));
    else view.unmount();
    expect(api.mock.calls[0][0].cancelToken.reason).toBeDefined();
    await act(async () => finish({ data: new Blob(['late']), headers: {} }));
    expect(saveAs).not.toHaveBeenCalled();
  });

  it('requires a target before offering the download', () => {
    expect.hasAssertions();
    setup({ pk: 7 }, null);
    expect(screen.getByRole('button', { name: 'Export' })).toBeDisabled();
    expect(api).not.toHaveBeenCalled();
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
      'Log in to export designs from this target'
    );
    expect(api).not.toHaveBeenCalled();
  });
});
