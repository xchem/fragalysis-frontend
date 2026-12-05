import React, { useLayoutEffect, useRef } from 'react';
import { useSelector } from 'react-redux';
import { getCurrentTarget } from '../../../reducers/api/selectors';
import { NGL_VIEW_DEFAULT_VALUES } from '../../nglView/constants';
import { normalizeUrlForCurrentProtocol } from '../../nglView/generatingObjects';
import { getRandomColor } from '../molecule/utils/color';
import { MAP_RENDERING_MODES } from '../molecule/utils/constants';
import { useCardView } from './ReviewCardView';

const eventUrl = ({ observation }) => {
  for (const value of [observation?.proteinData?.event_info, observation?.event_file]) {
    const url = typeof value === 'string' && value.trim();
    if (url && url !== 'null' && !url.endsWith('None')) return normalizeUrlForCurrentProtocol(url);
  }
  return null;
};

export function EventMapControl({ member }) {
  const { mapRequests, requestMap, mapStatus } = useCardView();
  const { id } = member;
  const label = member.label || id;
  const available = Boolean(eventUrl(member));
  const request = mapRequests[id];
  const status = request && mapStatus[id]?.request === request ? mapStatus[id] : null;
  return (
    <div>
      <label>
        <input
          type="checkbox"
          aria-label={`Event map for ${label}`}
          disabled={!available}
          checked={available && request?.enabled === true}
          onChange={event => requestMap(id, event.target.checked)}
        />
        {available ? (status?.error ? 'Map failed' : 'Event map') : 'No event map'}
      </label>{' '}
      {available && request?.enabled && !status && <span role="status">Queued</span>}
      {status?.pending && <span role="status">{request.enabled ? 'Loading…' : 'Hiding…'}</span>}
      {status?.error && (
        <button
          type="button"
          aria-label={`Retry event map for ${label}`}
          title={status.error}
          onClick={() => requestMap(id, request.enabled)}
        >
          Retry
        </button>
      )}
    </div>
  );
}

function CardEventMap({ viewer, id, url, colour, wireframe, request, report }) {
  const name = 'inspiration-event-' + id;
  const ownsMap = useRef(false);
  useLayoutEffect(
    () => () => {
      // The adapter queues removal after pending native reads and contours for this name.
      if (ownsMap.current)
        viewer.removeObjects(name).catch(error => console.error('Unable to dispose card event map', name, error));
    },
    [viewer, name]
  );
  useLayoutEffect(() => {
    if (!request.enabled && !ownsMap.current) return undefined;
    const controller = new AbortController();
    report(id, { request, pending: true });
    if (request.enabled) ownsMap.current = true;
    const operation = request.enabled
      ? viewer.loadObject({
          target: {
            name,
            OBJECT_TYPE: 'DENSITY',
            render_event: true,
            event_url: url,
            isolevel_DENSITY: NGL_VIEW_DEFAULT_VALUES.isolevel_DENSITY,
            boxSize_DENSITY: NGL_VIEW_DEFAULT_VALUES.boxSize_DENSITY,
            opacity_DENSITY: NGL_VIEW_DEFAULT_VALUES.opacity_DENSITY,
            contour_DENSITY: wireframe,
            color_DENSITY: colour
          },
          center: false,
          fetchOptions: { signal: controller.signal }
        })
      : viewer.removeObjects(name);
    operation.then(
      () => {
        if (controller.signal.aborted) return;
        ownsMap.current = request.enabled;
        report(id, { request });
      },
      error => {
        if (!controller.signal.aborted) report(id, { request, error: error.message || String(error) });
      }
    );
    return () => {
      controller.abort();
      report(id, null);
    };
  }, [viewer, id, name, url, colour, wireframe, request, report]);
  return null;
}

export function CardEventMaps({ viewer, inspirations = [] }) {
  const { mapRequests, reportMap } = useCardView();
  const mode = useSelector(state => getCurrentTarget(state)?.settings?.electron_density_rendering_mode);
  if (!Object.keys(mapRequests).length) return null;
  return inspirations.map(member => {
    const request = mapRequests[member.id];
    const url = request && eventUrl(member);
    return url ? (
      <CardEventMap
        key={member.id}
        viewer={viewer}
        id={member.id}
        url={url}
        colour={getRandomColor(member.observation)}
        wireframe={(mode || MAP_RENDERING_MODES.WIREFRAME) === MAP_RENDERING_MODES.WIREFRAME}
        request={request}
        report={reportMap}
      />
    ) : null;
  });
}
