import React, { useState } from 'react';
import { act, fireEvent, render } from '@testing-library/react';
import { useMoorhenInteractionPreferences } from './useMoorhenInteractionPreferences';

const Harness = ({ adapter, ready = true }) => {
  const [item, setItem] = useState(null);
  const [menu] = useState(() => ({
    addToExistingSubmenu(items, name) {
      if (name === 'preferences') setItem(items[0]);
    },
    deleteItemById() {
      setItem(null);
    }
  }));
  const [getViewerAdapter] = useState(() => () => adapter);
  useMoorhenInteractionPreferences(menu, getViewerAdapter, 'major_view', ready);
  return item?.jsx() || null;
};

describe('moorhen Preferences extension', () => {
  it('waits for redraw and reports a failed style change', async () => {
    expect.hasAssertions();
    let reject;
    const adapter = {
      setNglStyleInteractions: jest.fn(
        () =>
          new Promise((_, fail) => {
            reject = fail;
          })
      )
    };
    const view = render(<Harness adapter={adapter} />);
    const toggle = view.getByRole('switch', { name: 'NGL style interactions' });
    fireEvent.click(toggle);
    expect(adapter.setNglStyleInteractions).toHaveBeenCalledWith(true);
    expect(toggle).toBeDisabled();
    await act(async () => reject(Error('Worker unavailable')));
    expect(view.getByRole('alert')).toHaveTextContent('Worker unavailable');
    expect(toggle).not.toBeChecked();
    expect(toggle).toBeEnabled();
  });

  it('reads the mounted adapter preference on reopen and waits for readiness', () => {
    expect.hasAssertions();
    const view = render(<Harness adapter={{ useNglStyleInteractions: true }} ready={false} />);
    const toggle = view.getByRole('switch');
    expect(toggle).toBeChecked();
    expect(toggle).toBeDisabled();
  });
});
