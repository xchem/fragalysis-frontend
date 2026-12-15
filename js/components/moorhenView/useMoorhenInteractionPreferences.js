import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { USE_NGL_STYLE_INTERACTIONS } from '../../config/viewer';

const InteractionSwitch = ({ getViewerAdapter, viewId, ready }) => {
  const [enabled, setEnabled] = useState(
    () => getViewerAdapter(viewId)?.useNglStyleInteractions ?? USE_NGL_STYLE_INTERACTIONS
  );
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState('');
  const pendingRef = useRef(false);
  const mountedRef = useRef(true);
  const inputId = useId();

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const onChange = useCallback(
    async event => {
      if (!ready || pendingRef.current) return;
      const next = event.target.checked;
      const previous = enabled;
      pendingRef.current = true;
      setEnabled(next);
      setUpdating(true);
      setError('');
      try {
        const adapter = getViewerAdapter(viewId);
        if (!adapter) throw new Error('The viewer is not ready');
        await adapter.setNglStyleInteractions(next);
      } catch (changeError) {
        if (mountedRef.current) {
          setEnabled(previous);
          setError(`Unable to update interactions: ${changeError.message || changeError}`);
        }
      } finally {
        pendingRef.current = false;
        if (mountedRef.current) setUpdating(false);
      }
    },
    [enabled, getViewerAdapter, ready, viewId]
  );

  return (
    <div className="moorhen-input-group-check" style={{ maxWidth: '100%' }}>
      <div className="form-check form-switch">
        <input
          id={inputId}
          type="checkbox"
          role="switch"
          className="form-check-input"
          checked={enabled}
          disabled={!ready || updating}
          onChange={onChange}
        />
        <label className="form-check-label" htmlFor={inputId}>
          NGL style interactions
        </label>
      </div>
      {updating && <div role="status">Updating interactions...</div>}
      {error && <div role="alert">{error}</div>}
    </div>
  );
};

export const useMoorhenInteractionPreferences = (menu, getViewerAdapter, viewId, ready) => {
  useEffect(() => {
    const id = 'fragalysis-interaction-style';
    const jsx = () => <InteractionSwitch getViewerAdapter={getViewerAdapter} viewId={viewId} ready={ready} />;
    menu.addToExistingSubmenu([{ id, label: 'NGL style interactions', type: 'customJSX', jsx }], 'preferences');
    return () => menu.deleteItemById(id);
  }, [menu, getViewerAdapter, viewId, ready]);
};
